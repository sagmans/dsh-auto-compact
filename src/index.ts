/**
 * Absolute-budget compaction engine for the DeepSeek Harness.
 *
 * The shipped engine triggers on a fraction of the routed model's window. This
 * backend keeps that policy and adds an absolute token budget, so a deployment
 * can condense at a fixed price on large-window models while every smaller
 * window keeps its ratio trigger.
 * @module @sagmans/dsh-auto-compact
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { CompactionResult, CompactionTrigger } from '@deepseek-ai/dsh-compaction'
import { BasicCompactionEngine } from '@deepseek-ai/dsh-compaction-basic'
// Type-only: make the injected services this engine reads visible on Context.
import type {} from '@deepseek-ai/dsh-llm'
import type { EpochHeader } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-token-meter'
import type { AutoCompactConfig, CapPolicy } from './config.ts'
import { Config, resolveCapPolicy, routeKey, toEngineConfig } from './config.ts'
import { decidePressurePolicy, routePolicyTerms, shippedThresholdTokens } from './policy.ts'
import {
  derivedConfig,
  findOverride,
  resolveModelCapacity,
  targetOfHeader,
  withDerivedPolicy,
} from './view.ts'

export type { AbsoluteRoutePolicy, AutoCompactConfig, CapPolicy } from './config.ts'
export {
  Config,
  DEFAULT_RETAIN_SHARE,
  resolveCapPolicy,
  routeKey,
  toEngineConfig,
} from './config.ts'
export type {
  DerivedPressurePolicy,
  PolicyTermsOverride,
  PolicyTermsSource,
  PressureDecisionInput,
  RoutePolicyTerms,
} from './policy.ts'
export { decidePressurePolicy, routePolicyTerms } from './policy.ts'

/** Shipped 0.3+ pressure compaction entry shared by step-pressure and model-switch paths. */
type StockCompactPressure = (
  this: BasicCompactionEngine,
  agent: Agent,
  header: EpochHeader,
  signal: AbortSignal,
  requireBelowThreshold: boolean,
) => Promise<CompactionResult | null>

/** Read the 0.3+ prototype helper when present; absent on verified 0.2.x hosts. */
function stockCompactPressure(): StockCompactPressure | undefined {
  const method: unknown = Reflect.get(BasicCompactionEngine.prototype, 'compactPressure')
  return typeof method === 'function' ? (method as StockCompactPressure) : undefined
}

/** Shipped 0.3+ `compactPressure` entry resolved once at module load, or `undefined` on 0.2.x. */
const STOCK_COMPACT_PRESSURE = stockCompactPressure()

/**
 * Shipped compaction backend plus an absolute token budget.
 *
 * Every shipped setting keeps its meaning; `thresholdTokens` adds a cap on the
 * trigger, and `retainShare` bounds the retained tail whenever that cap is what
 * triggers compaction.
 */
export class AutoCompactEngine extends BasicCompactionEngine {
  static Config = Config

  static inject = [...BasicCompactionEngine.inject]

  /** Absolute-budget policy resolved at load. */
  private readonly capPolicy: CapPolicy

  /**
   * @param ctx - context owning the LLM, token meter, and session services.
   * @param config - plugin configuration; the shipped subset is forwarded as-is.
   */
  constructor(ctx: Context, config: AutoCompactConfig = {}) {
    super(ctx, toEngineConfig(config))
    this.capPolicy = resolveCapPolicy(config)
  }

  /**
   * Price one pressure or model-switch envelope against the absolute budget,
   * falling back to the shipped transaction whenever the cap does not bind.
   */
  private async runPressureWithCap(
    agent: Agent,
    header: EpochHeader,
    signal: AbortSignal,
    invoke: (view: BasicCompactionEngine) => Promise<CompactionResult | null>,
  ): Promise<CompactionResult | null> {
    const target = targetOfHeader(header)
    const cap =
      target === undefined
        ? undefined
        : (this.capPolicy.routeCaps.get(routeKey(target.provider, target.model)) ??
          this.capPolicy.defaultCap)
    if (target === undefined || cap === undefined) {
      return invoke(this)
    }

    const measured =
      STOCK_COMPACT_PRESSURE !== undefined
        ? this.ctx.tokenMeter.measure(agent.session, header).totalTokens
        : this.ctx.tokenMeter.measure(agent.session).totalTokens
    // The derived trigger never exceeds the budget, so below it there is nothing
    // to decide and no capacity lookup is worth making on every step.
    if (measured < cap) return invoke(this)

    // The shipped transaction resolves the same capacity again when it prices
    // the span. That second lookup is accepted: it runs only on steps that
    // already exceeded the budget, and the shipped signature exposes no seam to
    // hand a resolved window through.
    const capacity = await resolveModelCapacity(this.ctx, target, signal)
    if (capacity === undefined) return invoke(this)

    const reservedCompletionTokens = header.config.maxTokens ?? capacity.defaultMaxTokens
    if (!Number.isInteger(reservedCompletionTokens) || reservedCompletionTokens < 0) {
      return invoke(this)
    }

    const override = findOverride(this.config.modelPolicies, target)
    const terms = routePolicyTerms(
      this.config,
      override,
      capacity.contextWindow,
      reservedCompletionTokens,
    )
    const derived = decidePressurePolicy({
      totalTokens: measured,
      contextWindow: capacity.contextWindow,
      thresholdTokens: cap,
      thresholdRatio: terms.thresholdRatio,
      retainTokens: terms.retainTokens,
      retainShare: this.capPolicy.retainShare,
      ...(terms.pressureBudgetTokens === undefined
        ? {}
        : { pressureBudgetTokens: terms.pressureBudgetTokens }),
    })
    if (derived === undefined) return invoke(this)

    const shippedTrigger = shippedThresholdTokens(
      capacity.contextWindow,
      terms.thresholdRatio,
      terms.pressureBudgetTokens,
    )
    this.ctx.logger.debug(
      `auto-compact: ${target.provider}/${target.model} pressure ${measured}, ` +
        `shipped trigger ${shippedTrigger} on window ${capacity.contextWindow}, ` +
        `absolute budget ${cap} -> threshold ${derived.thresholdTokens}, tail ${derived.retainTokens}`,
    )

    const result = await withDerivedPolicy(
      this,
      derivedConfig(this.config, target, derived),
      invoke,
    )
    if (result !== null) {
      this.ctx.logger.info(
        `auto-compact: condensed at the absolute budget of ${derived.thresholdTokens} tokens ` +
          `(window ${capacity.contextWindow}, tail ${derived.retainTokens})`,
      )
    }
    return result
  }

  /**
   * Compact for step-boundary pressure or provider-confirmed overflow.
   *
   * On 0.3+ hosts, pressure routes through the instance's `compactPressure`
   * wrapper via `super.compactIfNeeded`; on 0.2.x hosts, pressure enters
   * `runPressureWithCap` here directly. Overflow always delegates unchanged.
   *
   * @param agent - agent whose latest durable routed request is measured.
   * @param trigger - pressure or context-overflow.
   * @param signal - live turn cancellation signal.
   * @returns the compaction result, or `null` when nothing was needed.
   */
  override async compactIfNeeded(
    agent: Agent,
    trigger: CompactionTrigger,
    signal: AbortSignal,
  ): Promise<CompactionResult | null> {
    if (trigger !== 'pressure' || STOCK_COMPACT_PRESSURE !== undefined) {
      return super.compactIfNeeded(agent, trigger, signal)
    }
    const header = agent.session.requestHeader()
    if (header === undefined) {
      return super.compactIfNeeded(agent, trigger, signal)
    }
    return this.runPressureWithCap(agent, header, signal, (view) =>
      BasicCompactionEngine.prototype.compactIfNeeded.call(view, agent, trigger, signal),
    )
  }

  static {
    // On harness 0.3+, both step-pressure compaction and pre-step model-switch
    // compaction route through `compactPressure(agent, header, signal, ...)`.
    // Installing the override on the prototype with standard ES method
    // attributes (`writable: true, configurable: true`) preserves Cordis
    // service proxy invariants when callers invoke `ctx.compaction.compactIfNeeded`
    // while avoiding a TypeScript override conflict with the base class's
    // private member declaration.
    if (STOCK_COMPACT_PRESSURE !== undefined) {
      Object.defineProperty(AutoCompactEngine.prototype, 'compactPressure', {
        value(
          this: AutoCompactEngine,
          agent: Agent,
          header: EpochHeader,
          signal: AbortSignal,
          requireBelowThreshold: boolean,
        ) {
          return this.runPressureWithCap(agent, header, signal, (view) =>
            STOCK_COMPACT_PRESSURE.call(view, agent, header, signal, requireBelowThreshold),
          )
        },
        enumerable: false,
        writable: true,
        configurable: true,
      })
    }
  }
}

export default AutoCompactEngine
