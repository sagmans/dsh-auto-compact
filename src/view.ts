/**
 * Route resolution and the derived-policy receiver used to re-enter the shipped
 * compaction transaction.
 * @module @sagmans/dsh-auto-compact/view
 */

import type { Context } from '@deepseek-ai/cordis'
import type {
  BasicCompactionEngine,
  ModelCompactPolicyConfig,
  ResolvedConfig,
} from '@deepseek-ai/dsh-compaction-basic'
import type { LlmCallConfig } from '@deepseek-ai/dsh-llm'
import type { EpochHeader } from '@deepseek-ai/dsh-session'
import type { DerivedPressurePolicy } from './policy.ts'

/** Exact provider/model route of a routed request envelope. */
export type RouteTarget = Pick<LlmCallConfig, 'provider' | 'model'>

/** Adapter-reported capacity and completion reservation for one routed model. */
export interface ModelCapacity {
  readonly contextWindow: number
  readonly defaultMaxTokens: number
}

/**
 * Read the route from one request header, matching what the shipped engine prices.
 * @param header - durable or proposed model-switch request header.
 * @returns the routed target, or `undefined` when no complete route is present.
 */
export function targetOfHeader(header: EpochHeader): RouteTarget | undefined {
  const config = header.config
  if (config.provider.length === 0 || config.model.length === 0) return undefined
  return { provider: config.provider, model: config.model }
}

/**
 * Find the exact provider/model override the shipped merge would apply.
 * @param policies - the shipped engine's resolved override table.
 * @param target - routed target to match exactly.
 * @returns the matching override, or `undefined`.
 */
export function findOverride(
  policies: readonly Readonly<ModelCompactPolicyConfig>[],
  target: RouteTarget,
): Readonly<ModelCompactPolicyConfig> | undefined {
  return policies.find(
    (policy) => policy.provider === target.provider && policy.model === target.model,
  )
}

/**
 * Read the routed model's adapter-owned window and default completion reservation.
 * @param ctx - context owning the LLM runtime.
 * @param target - routed provider/model pair.
 * @param signal - cancellation signal forwarded to the adapter.
 * @returns the reported capacity, or `undefined` when the adapter declares no window.
 */
export async function resolveModelCapacity(
  ctx: Context,
  target: RouteTarget,
  signal: AbortSignal,
): Promise<ModelCapacity | undefined> {
  const info = await ctx.llm.resolveModelInfo(target.provider, target.model, signal)
  const contextWindow = info.context?.contextWindow
  if (contextWindow === undefined) return undefined
  const defaultMaxTokens = info.defaultMaxTokens ?? 0
  return { contextWindow, defaultMaxTokens }
}

/**
 * Build the policy snapshot the shipped transaction must run under.
 *
 * Keep top-level defaults and every other route's `modelPolicies` entry intact
 * while replacing only `target`'s entry: on 0.3+ model-switch compaction the
 * shipped transaction prices the destination route `target` via `compactPressure`
 * and then summarizes on the last-answered route via `summarize()`, so wiping
 * `modelPolicies` or flattening `target`'s overrides onto `base` would corrupt
 * the answered route's summarization policy.
 *
 * @param base - the shipped engine's resolved deployment policy.
 * @param target - exact route whose pressure policy is being capped.
 * @param derived - the derived absolute-budget policy.
 * @returns a detached policy with only `target`'s pressure override replaced.
 */
export function derivedConfig(
  base: ResolvedConfig,
  target: RouteTarget,
  derived: DerivedPressurePolicy,
): ResolvedConfig {
  const override = findOverride(base.modelPolicies, target)
  const { retainRatio: _retainRatio, ...overrideFields } = override ?? {}
  const derivedEntry: ModelCompactPolicyConfig = {
    ...overrideFields,
    provider: target.provider,
    model: target.model,
    thresholdRatio: derived.thresholdRatio,
    retainTokens: derived.retainTokens,
  }
  return {
    ...base,
    modelPolicies: [
      ...base.modelPolicies.filter(
        (policy) => policy.provider !== target.provider || policy.model !== target.model,
      ),
      derivedEntry,
    ],
  }
}

/**
 * Run one shipped compaction transaction under a derived policy.
 *
 * WHY a receiver instead of a field: the shipped engine resolves its policy
 * from the instance field `config`, which is deep-frozen at load and therefore
 * cannot be replaced. Swapping the field for the duration of the call would let
 * two agents compacting concurrently on different routes observe each other's
 * policy, so the derived value lives on a per-call receiver that shares the
 * engine's context, overrides, and private state through the prototype chain.
 *
 * @param engine - the live engine instance.
 * @param policy - the derived policy for this one transaction.
 * @param run - the shipped method to invoke on the receiver.
 * @returns the shipped method's result.
 */
export function withDerivedPolicy<T>(
  engine: BasicCompactionEngine,
  policy: ResolvedConfig,
  run: (view: BasicCompactionEngine) => Promise<T>,
): Promise<T> {
  const view = Object.create(engine) as BasicCompactionEngine
  Object.defineProperty(view, 'config', {
    value: policy,
    enumerable: false,
    writable: false,
    configurable: false,
  })
  return run(view)
}
