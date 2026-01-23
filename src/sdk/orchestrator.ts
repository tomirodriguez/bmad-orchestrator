/**
 * SDK Orchestrator Module
 *
 * Central module for SDK-based orchestration providing
 * consistent interface for all SDK operations.
 */

import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeQuery, type QueryResult } from '@/sdk/query'
import {
  createObservabilityHooks,
  type ObservabilityMetricsCollector,
} from '@/sdk/hooks'
import { getSkillsOptions } from '@/sdk/skills'
import type { SDKQueryOptions, SDKMessage, ExecutionMetrics } from '@/sdk/types'

/** Maximum length for prompt snippets in logs */
const PROMPT_SNIPPET_LENGTH = 100

/** Maximum length for prompt snippets in session history */
const SESSION_PROMPT_LENGTH = 200

/**
 * Configuration for the SDK Orchestrator
 */
export interface OrchestratorConfig {
  /** Enable verbose debug logging */
  verbose?: boolean
  /** Enable observability hooks (default: true) */
  enableHooks?: boolean
  /** Default options merged into every query */
  defaultOptions?: Partial<SDKQueryOptions>
  /** Working directory override */
  cwd?: string
  /** Cost alert threshold in USD */
  costAlertThreshold?: number
}

/**
 * Result of an orchestrated execution
 */
export interface OrchestratorResult {
  /** All messages from execution */
  messages: SDKMessage[]
  /** Session ID */
  sessionId: string
  /** Execution metrics including hook data */
  metrics: ExecutionMetrics
}

/**
 * Session history entry for tracking
 */
export interface SessionEntry {
  sessionId: string
  prompt: string
  startTime: Date
  endTime?: Date
  success: boolean
}

/**
 * Orchestrator interface
 */
export interface Orchestrator {
  /**
   * Execute a prompt using the SDK with streaming
   */
  execute(
    prompt: string,
    options?: Partial<SDKQueryOptions>
  ): AsyncGenerator<SDKMessage, OrchestratorResult>

  /**
   * Execute a prompt with a specific BMAD agent
   */
  executeWithAgent(
    agentName: string,
    prompt: string,
    options?: Partial<SDKQueryOptions>
  ): AsyncGenerator<SDKMessage, OrchestratorResult>

  /**
   * Execute a prompt and return full result (non-streaming)
   */
  executeFull(
    prompt: string,
    options?: Partial<SDKQueryOptions>
  ): Promise<OrchestratorResult>

  /**
   * Get session history
   */
  getSessionHistory(): SessionEntry[]

  /**
   * Get the most recent session ID
   */
  getLastSessionId(): string | undefined
}

/**
 * Session tracker for storing session history
 */
class SessionTracker {
  private sessions: SessionEntry[] = []

  record(entry: SessionEntry): void {
    this.sessions.push(entry)
  }

  getHistory(): SessionEntry[] {
    return [...this.sessions]
  }

  getLastId(): string | undefined {
    const last = this.sessions[this.sessions.length - 1]
    return last?.sessionId
  }

  updateLastSession(sessionId: string, endTime: Date, success: boolean): void {
    const last = this.sessions[this.sessions.length - 1]
    if (last) {
      last.sessionId = sessionId
      last.endTime = endTime
      last.success = success
    }
  }
}

/**
 * Create an SDK orchestrator for BMAD operations
 *
 * @param config - Orchestrator configuration
 * @returns Orchestrator instance
 *
 * @example
 * ```typescript
 * const orchestrator = createOrchestrator({ verbose: true })
 *
 * // Streaming execution
 * for await (const message of orchestrator.execute('Hello')) {
 *   console.log(message.type)
 * }
 *
 * // Agent execution
 * const result = await orchestrator.executeFull('/bmad:bmm:agents:analyst Research this')
 * ```
 */
export function createOrchestrator(config?: OrchestratorConfig): Orchestrator {
  const verbose = config?.verbose ?? false
  const enableHooks = config?.enableHooks ?? true
  const cwd = config?.cwd ?? process.cwd()
  const costAlertThreshold = config?.costAlertThreshold

  const sessionTracker = new SessionTracker()

  log.info('SDK Orchestrator initialized')
  log.debug(`Config: verbose=${verbose}, enableHooks=${enableHooks}, cwd=${cwd}`, verbose)

  // Build base options
  const baseOptions = getSkillsOptions({
    ...config?.defaultOptions,
    cwd,
    verbose,
  })

  async function* execute(
    prompt: string,
    options?: Partial<SDKQueryOptions>
  ): AsyncGenerator<SDKMessage, OrchestratorResult> {
    log.debug(`Orchestrator execute: ${prompt.slice(0, PROMPT_SNIPPET_LENGTH)}...`, verbose)

    // Create hooks if enabled
    let collector: ObservabilityMetricsCollector | undefined
    const mergedOptions = { ...baseOptions, ...options }

    if (enableHooks) {
      const hooksResult = createObservabilityHooks({ verbose })
      collector = hooksResult.collector
      // NOTE: Hooks integration with query is pending -
      // executeQuery doesn't currently accept hooks parameter.
      // This will be wired up when query.ts is updated.
    }

    // Start session tracking
    const startTime = new Date()
    sessionTracker.record({
      sessionId: '', // Will be updated when received
      prompt: prompt.slice(0, SESSION_PROMPT_LENGTH),
      startTime,
      success: false,
    })

    const messages: SDKMessage[] = []
    let sessionId = ''
    let metrics: ExecutionMetrics = {
      sessionId: '',
      startTime,
      toolCalls: [],
      errors: [],
      totalCostUsd: 0,
      tokenUsage: { input: 0, output: 0 },
    }

    try {
      const generator = executeQuery(prompt, mergedOptions)
      let result: IteratorResult<SDKMessage, QueryResult>

      do {
        result = await generator.next()

        if (!result.done) {
          messages.push(result.value)
          yield result.value
        }
      } while (!result.done)

      // Extract from query result
      sessionId = result.value.sessionId
      metrics = result.value.metrics

      // Merge hook metrics if available
      if (collector) {
        const hookMetrics = collector.getMetrics()
        metrics = {
          ...metrics,
          toolCalls: [...metrics.toolCalls, ...hookMetrics.toolCalls],
          errors: [...metrics.errors, ...hookMetrics.errors],
        }
      }

      // Update session tracker
      sessionTracker.updateLastSession(sessionId, new Date(), true)

      // Check cost threshold
      if (costAlertThreshold !== undefined && metrics.totalCostUsd > costAlertThreshold) {
        log.warn(`Cost threshold exceeded: $${metrics.totalCostUsd.toFixed(4)} > $${costAlertThreshold}`)
      }

      return { messages, sessionId, metrics }
    } catch (error) {
      sessionTracker.updateLastSession(sessionId, new Date(), false)

      if (error instanceof OrchestratorError) {
        throw error
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      throw new OrchestratorError('SDK_QUERY_FAILED', `Orchestrator execution failed: ${errorMessage}`, {
        prompt: prompt.slice(0, PROMPT_SNIPPET_LENGTH),
      })
    }
  }

  async function* executeWithAgent(
    agentName: string,
    prompt: string,
    options?: Partial<SDKQueryOptions>
  ): AsyncGenerator<SDKMessage, OrchestratorResult> {
    // Build agent invocation prompt
    const agentPath = `/bmad:bmm:agents:${agentName}`
    const fullPrompt = `${agentPath} ${prompt}`

    log.info(`Invoking BMAD agent: ${agentName}`)
    log.debug(`Agent prompt: ${fullPrompt.slice(0, PROMPT_SNIPPET_LENGTH)}...`, verbose)

    // Delegate to execute using yield*
    const generator = execute(fullPrompt, options)
    let result: IteratorResult<SDKMessage, OrchestratorResult>

    do {
      result = await generator.next()

      if (!result.done) {
        yield result.value
      }
    } while (!result.done)

    return result.value
  }

  async function executeFull(
    prompt: string,
    options?: Partial<SDKQueryOptions>
  ): Promise<OrchestratorResult> {
    const generator = execute(prompt, options)
    let result: IteratorResult<SDKMessage, OrchestratorResult>

    do {
      result = await generator.next()
    } while (!result.done)

    return result.value
  }

  return {
    execute,
    executeWithAgent,
    executeFull,
    getSessionHistory: () => sessionTracker.getHistory(),
    getLastSessionId: () => sessionTracker.getLastId(),
  }
}
