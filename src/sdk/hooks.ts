/**
 * Observability Hooks for SDK Tool Tracking
 *
 * Provides hooks that track tool usage, capture results,
 * and populate ExecutionMetrics for observability.
 */

import { log } from '@/logger'
import type { ExecutionMetrics, ToolCallMetric } from '@/sdk/types'

/**
 * Options for creating observability hooks
 */
export interface HookOptions {
  /** Enable verbose debug logging */
  verbose?: boolean
  /** Optional external metrics collector to populate */
  metricsCollector?: ObservabilityMetricsCollector
}

/**
 * Context provided to PreToolUse hook
 */
export interface PreToolUseContext {
  tool: string
  input: unknown
  toolUseId: string
  sessionId: string
}

/**
 * Context provided to PostToolUse hook
 */
export interface PostToolUseContext extends PreToolUseContext {
  result: unknown
}

/**
 * Context provided to PostToolUseFailure hook
 */
export interface PostToolUseFailureContext extends PreToolUseContext {
  error: Error
}

/**
 * Hook configuration object returned by createObservabilityHooks
 */
export interface ObservabilityHooks {
  preToolUse: (context: PreToolUseContext) => void
  postToolUse: (context: PostToolUseContext) => void
  postToolUseFailure: (context: PostToolUseFailureContext) => void
}

/**
 * Collects metrics from hook executions
 */
export class ObservabilityMetricsCollector {
  private toolCalls: ToolCallMetric[] = []
  private errors: string[] = []
  private pendingCalls: Map<string, Date> = new Map()

  /**
   * Record a tool call starting
   */
  recordToolStart(toolUseId: string): void {
    this.pendingCalls.set(toolUseId, new Date())
  }

  /**
   * Record a successful tool completion
   */
  recordToolSuccess(
    toolUseId: string,
    tool: string,
    input: unknown,
    result: unknown
  ): void {
    const startTime = this.pendingCalls.get(toolUseId) ?? new Date()
    const endTime = new Date()
    const latencyMs = endTime.getTime() - startTime.getTime()

    this.toolCalls.push({
      tool,
      input,
      result,
      success: true,
      latencyMs,
      timestamp: startTime,
    })

    this.pendingCalls.delete(toolUseId)
  }

  /**
   * Record a failed tool execution
   */
  recordToolFailure(
    toolUseId: string,
    tool: string,
    input: unknown,
    errorMessage: string
  ): void {
    const startTime = this.pendingCalls.get(toolUseId) ?? new Date()
    const endTime = new Date()
    const latencyMs = endTime.getTime() - startTime.getTime()

    this.toolCalls.push({
      tool,
      input,
      success: false,
      latencyMs,
      timestamp: startTime,
    })

    this.errors.push(errorMessage)
    this.pendingCalls.delete(toolUseId)
  }

  /**
   * Get current metrics state
   */
  getMetrics(): Pick<ExecutionMetrics, 'toolCalls' | 'errors'> {
    return {
      toolCalls: [...this.toolCalls],
      errors: [...this.errors],
    }
  }

  /**
   * Reset the collector for a new session
   */
  reset(): void {
    this.toolCalls = []
    this.errors = []
    this.pendingCalls.clear()
  }
}

/**
 * Create observability hooks for SDK tool tracking
 *
 * @param options - Configuration options
 * @returns Hook configuration object for SDK
 *
 * @example
 * ```typescript
 * const collector = new ObservabilityMetricsCollector()
 * const hooks = createObservabilityHooks({ verbose: true, metricsCollector: collector })
 *
 * // Use hooks with SDK query
 * const result = query({ prompt, hooks })
 *
 * // Get collected metrics
 * const metrics = collector.getMetrics()
 * ```
 */
export function createObservabilityHooks(options?: HookOptions): ObservabilityHooks {
  const verbose = options?.verbose ?? false
  const collector = options?.metricsCollector ?? new ObservabilityMetricsCollector()

  return {
    preToolUse: (context: PreToolUseContext): void => {
      log.debug(`PreToolUse: ${context.tool} (${context.toolUseId})`, verbose)
      collector.recordToolStart(context.toolUseId)
    },

    postToolUse: (context: PostToolUseContext): void => {
      log.debug(`PostToolUse: ${context.tool} (${context.toolUseId})`, verbose)
      collector.recordToolSuccess(
        context.toolUseId,
        context.tool,
        context.input,
        context.result
      )
    },

    postToolUseFailure: (context: PostToolUseFailureContext): void => {
      const errorMessage = context.error?.message ?? 'Unknown error'
      log.error(`PostToolUseFailure: ${context.tool} - ${errorMessage}`)
      log.debug(`PostToolUseFailure details: ${context.toolUseId}`, verbose)
      collector.recordToolFailure(
        context.toolUseId,
        context.tool,
        context.input,
        errorMessage
      )
    },
  }
}

/**
 * Default hook options
 */
export const DEFAULT_HOOK_OPTIONS: HookOptions = {
  verbose: false,
}
