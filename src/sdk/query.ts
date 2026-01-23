/**
 * SDK Query Execution with Streaming
 *
 * Provides streaming query execution using the Claude Agent SDK.
 * Yields messages as they arrive and captures session/metrics.
 */

import { query } from '@anthropic-ai/claude-agent-sdk'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import {
  type SDKQueryOptions,
  type SDKMessage,
  type ExecutionMetrics,
  isSystemMessage,
  isResultMessage,
} from '@/sdk/types'

/** Maximum length for prompt snippets in logs and error context */
const PROMPT_SNIPPET_LENGTH = 100

/**
 * Result of a query execution
 */
export interface QueryResult {
  /** Messages yielded during execution */
  messages: SDKMessage[]
  /** Session ID from init message */
  sessionId: string
  /** Execution metrics from result message */
  metrics: ExecutionMetrics
}

/**
 * Default options for SDK queries
 */
const DEFAULT_OPTIONS: Partial<SDKQueryOptions> = {
  includePartialMessages: true,
  settingSources: ['project'],
  cwd: process.cwd(),
}

/**
 * Execute a query using the Claude Agent SDK with streaming
 *
 * @param prompt - The prompt to send to Claude
 * @param options - Query options (merged with defaults)
 * @yields SDKMessage - Each message as it arrives from the stream
 * @returns QueryResult with session info and metrics
 *
 * @example
 * ```typescript
 * const generator = executeQuery('Hello, Claude!', { verbose: true })
 * for await (const message of generator) {
 *   console.log(message.type)
 * }
 * ```
 */
export async function* executeQuery(
  prompt: string,
  options?: Partial<SDKQueryOptions>
): AsyncGenerator<SDKMessage, QueryResult> {
  const mergedOptions = { ...DEFAULT_OPTIONS, ...options }
  const verbose = mergedOptions.verbose ?? false

  log.debug(`SDK query starting with prompt: ${prompt.slice(0, PROMPT_SNIPPET_LENGTH)}...`, verbose)

  let sessionId = ''
  const messages: SDKMessage[] = []
  let metrics: ExecutionMetrics = {
    sessionId: '',
    startTime: new Date(),
    toolCalls: [],
    errors: [],
    totalCostUsd: 0,
    tokenUsage: { input: 0, output: 0 },
  }

  try {
    const result = query({
      prompt,
      options: {
        allowedTools: mergedOptions.allowedTools,
        permissionMode: mergedOptions.permissionMode,
        maxTurns: mergedOptions.maxTurns,
        cwd: mergedOptions.cwd,
        settingSources: mergedOptions.settingSources,
        systemPrompt: mergedOptions.systemPrompt,
        includePartialMessages: mergedOptions.includePartialMessages,
      },
    })

    for await (const message of result) {
      // Validate message structure before processing
      if (typeof message !== 'object' || message === null || !('type' in message)) {
        continue
      }

      // Type boundary: SDK returns its own SDKMessage type, we use our wrapper type
      // The cast is safe after validation - structurally compatible but different type definitions
      const sdkMessage = message as SDKMessage

      log.debug(`Message received: ${sdkMessage.type}`, verbose)
      messages.push(sdkMessage)

      // Capture session_id from init message
      if (isSystemMessage(sdkMessage)) {
        sessionId = sdkMessage.session_id
        metrics.sessionId = sessionId
        log.debug(`Session ID captured: ${sessionId}`, verbose)
      }

      // Capture metrics from result message
      if (isResultMessage(sdkMessage)) {
        metrics = {
          ...metrics,
          endTime: new Date(),
          durationMs: sdkMessage.duration_ms,
          totalCostUsd: sdkMessage.total_cost_usd,
          tokenUsage: {
            input: sdkMessage.usage.input_tokens,
            output: sdkMessage.usage.output_tokens,
          },
          errors: sdkMessage.errors ?? [],
        }

        log.debug(
          `Query complete: ${sdkMessage.usage.input_tokens} in / ${sdkMessage.usage.output_tokens} out, $${sdkMessage.total_cost_usd.toFixed(4)}`,
          verbose
        )

        // Check for errors in result
        if (sdkMessage.is_error) {
          throw new OrchestratorError('SDK_QUERY_FAILED', 'Query completed with errors', {
            errors: sdkMessage.errors,
            subtype: sdkMessage.subtype,
          })
        }
      }

      yield sdkMessage
    }
  } catch (error) {
    if (error instanceof OrchestratorError) {
      throw error
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    throw new OrchestratorError('SDK_QUERY_FAILED', `SDK query failed: ${errorMessage}`, {
      prompt: prompt.slice(0, PROMPT_SNIPPET_LENGTH),
    })
  }

  return {
    messages,
    sessionId,
    metrics,
  }
}

/**
 * Execute a query and collect all messages (non-streaming)
 *
 * Convenience function that consumes the entire stream and returns
 * the complete result.
 *
 * @param prompt - The prompt to send to Claude
 * @param options - Query options
 * @returns QueryResult with all messages and metrics
 */
export async function executeQueryFull(
  prompt: string,
  options?: Partial<SDKQueryOptions>
): Promise<QueryResult> {
  const generator = executeQuery(prompt, options)
  let result: IteratorResult<SDKMessage, QueryResult>

  // Consume the generator until done
  do {
    result = await generator.next()
  } while (!result.done)

  return result.value
}
