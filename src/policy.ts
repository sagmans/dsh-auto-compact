/**
 * Pure decision logic for the absolute compaction budget: no cordis, no I/O.
 * @module @sagmans/dsh-auto-compact/policy
 */

/**
 * Half-token bias added to the derived budget before it is expressed as a
 * fraction. The shipped engine re-derives its trigger with
 * `Math.floor(window * ratio)`, and a budget that binary floating point cannot
 * represent exactly scales back to one token less, which then rejects the
 * retained tail as reaching the trigger. Half a token clears that rounding
 * error while staying below the next whole token.
 */
const SCALE_EPSILON = 0.5

/** Ratio and retention the shipped engine resolves for one exact route. */
export interface RoutePolicyTerms {
  /** Pressure fraction of the model window. */
  readonly thresholdRatio: number
  /** Retained-tail budget in tokens for this route. */
  readonly retainTokens: number
  /**
   * Remaining pressure budget after completion reservation and compaction
   * headroom on harness 0.3+, omitted on 0.2.x hosts that carry no headroom.
   */
  readonly pressureBudgetTokens?: number
}

/** Shipped policy fields a route merge reads, with retention unresolved. */
export interface PolicyTermsSource {
  readonly thresholdRatio: number
  readonly retainRatio?: number
  readonly retainTokens?: number
  readonly headroomTokens?: number
}

/** Route override fields, with retention unresolved. */
export interface PolicyTermsOverride {
  readonly thresholdRatio?: number
  readonly retainRatio?: number
  readonly retainTokens?: number
  readonly headroomTokens?: number
}

/**
 * Resolve the shipped per-route ratio, retained tail, and (on 0.3+) pressure
 * budget in tokens.
 *
 * This transcribes the shipped merge — an exact override wins field by field,
 * retention resolves to exactly one form, and on 0.3+ hosts (where
 * `headroomTokens` is present) ratio retention scales the message budget after
 * completion reservation while `pressureBudgetTokens` deducts headroom too — so
 * pricing stays identical when no absolute budget applies.
 *
 * @param base - the shipped engine's resolved deployment policy.
 * @param override - the exact route override, when one matches.
 * @param contextWindow - adapter-owned capacity for the routed model.
 * @param reservedCompletionTokens - completion tokens reserved by the request or adapter default.
 * @returns the shipped terms for this route.
 */
export function routePolicyTerms(
  base: PolicyTermsSource,
  override: PolicyTermsOverride | undefined,
  contextWindow: number,
  reservedCompletionTokens = 0,
): RoutePolicyTerms {
  const thresholdRatio = override?.thresholdRatio ?? base.thresholdRatio
  const headroomTokens = override?.headroomTokens ?? base.headroomTokens
  const messageBudgetTokens =
    headroomTokens === undefined ? contextWindow : contextWindow - reservedCompletionTokens
  const retentionBase = Math.max(0, messageBudgetTokens)
  let retainTokens: number
  if (override?.retainTokens !== undefined) {
    retainTokens = override.retainTokens
  } else if (override?.retainRatio !== undefined) {
    retainTokens = Math.floor(retentionBase * override.retainRatio)
  } else if (base.retainTokens !== undefined) {
    retainTokens = base.retainTokens
  } else if (base.retainRatio !== undefined) {
    retainTokens = Math.floor(retentionBase * base.retainRatio)
  } else {
    throw new Error('auto-compact: resolved policy carries no retention form')
  }
  if (headroomTokens === undefined) return { thresholdRatio, retainTokens }
  return {
    thresholdRatio,
    retainTokens,
    pressureBudgetTokens: messageBudgetTokens - headroomTokens,
  }
}

/** One routed model's derived absolute-budget policy. */
export interface DerivedPressurePolicy {
  /** Concrete trigger budget in tokens. */
  readonly thresholdTokens: number
  /** The same budget expressed as the fraction the shipped engine scales. */
  readonly thresholdRatio: number
  /** Retained-tail budget in tokens, always below the trigger. */
  readonly retainTokens: number
}

/** Inputs of one pressure decision. */
export interface PressureDecisionInput {
  /** Measured request-and-response pressure for the session. */
  readonly totalTokens: number
  /** Adapter-owned capacity for the routed model, when the adapter reports one. */
  readonly contextWindow: number | undefined
  /** Absolute budget configured for the routed model, when any. */
  readonly thresholdTokens: number | undefined
  /** Shipped ratio trigger for the routed model. */
  readonly thresholdRatio: number
  /** Shipped retained-tail budget in tokens for the routed model. */
  readonly retainTokens: number
  /** Tail share of the derived threshold. */
  readonly retainShare: number
  /**
   * Remaining pressure budget after completion reservation and compaction
   * headroom on harness 0.3+. Omitted on 0.2.x hosts.
   */
  readonly pressureBudgetTokens?: number
}

/**
 * Effective shipped pressure trigger in tokens before the absolute cap applies.
 * On 0.3+ hosts (`pressureBudgetTokens` present), the shipped engine caps the
 * ratio trigger by the remaining message budget after completion reservation
 * and compaction headroom.
 */
export function shippedThresholdTokens(
  contextWindow: number,
  thresholdRatio: number,
  pressureBudgetTokens?: number,
): number {
  const ratioCeiling =
    pressureBudgetTokens === undefined
      ? contextWindow * thresholdRatio
      : Math.min(contextWindow * thresholdRatio, pressureBudgetTokens)
  return Math.floor(ratioCeiling)
}

/**
 * Decide whether the absolute budget, rather than the shipped policy, is what
 * should trigger compaction for this request.
 *
 * @param input - measured pressure plus the routed model's resolved budgets.
 * @returns the derived policy, or `undefined` when the shipped path must decide
 * alone (no budget configured, no reported capacity, exhausted headroom budget,
 * or a shipped trigger that is already at least as tight).
 */
export function decidePressurePolicy(
  input: PressureDecisionInput,
): DerivedPressurePolicy | undefined {
  const cap = input.thresholdTokens
  // The derived trigger can never exceed the absolute budget, so below the
  // budget there is nothing to decide and no capacity is needed.
  if (cap === undefined || input.totalTokens < cap) return undefined
  const window = input.contextWindow
  if (window === undefined || !Number.isInteger(window) || window <= 0) return undefined
  const pressureBudget = input.pressureBudgetTokens
  if (pressureBudget !== undefined && (!Number.isFinite(pressureBudget) || pressureBudget <= 0)) {
    return undefined
  }
  const shippedThreshold = shippedThresholdTokens(window, input.thresholdRatio, pressureBudget)
  if (cap >= shippedThreshold) return undefined
  // A model-free prune can land before summarization; the tail is bounded by
  // the derived trigger so a later step always has history left to condense.
  const boundedTail = Math.min(
    input.retainTokens,
    Math.floor(cap * input.retainShare),
    // The shipped capacity scaling rejects a tail that reaches the trigger.
    cap - 1,
  )
  return {
    thresholdTokens: cap,
    thresholdRatio: (cap + SCALE_EPSILON) / window,
    retainTokens: Math.max(0, boundedTail),
  }
}
