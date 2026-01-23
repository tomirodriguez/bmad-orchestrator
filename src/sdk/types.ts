/**
 * SDK-specific types for bmad-orchestrator
 *
 * These types wrap and extend the Claude Agent SDK types
 * for use in the BMAD orchestration pipeline.
 */

/**
 * Options for SDK query execution
 * Extends SDK options with BMAD-specific configuration
 */
export interface SDKQueryOptions {
  /** Prompt to send to the SDK */
  prompt: string
  /** Tools the agent is allowed to use */
  allowedTools?: string[]
  /** Permission mode for tool execution */
  permissionMode?: 'acceptEdits' | 'bypassPermissions' | 'default' | 'plan'
  /** Whether to include partial messages in stream */
  includePartialMessages?: boolean
  /** Maximum turns before stopping */
  maxTurns?: number
  /** Working directory for the agent */
  cwd?: string
  /** Settings sources to load (user, project, local) */
  settingSources?: Array<'user' | 'project' | 'local'>
  /** Custom system prompt */
  systemPrompt?: string
  /** Enable verbose logging */
  verbose?: boolean
}

/**
 * Union type for all SDK message types we handle
 *
 * Based on SDK documentation:
 * - AssistantMessage: Claude's reasoning and tool calls
 * - ResultMessage: Final result with metrics
 * - SystemMessage: Session initialization
 */
export type SDKMessage =
  | SDKAssistantMessage
  | SDKUserMessage
  | SDKResultMessage
  | SDKSystemMessage

export interface SDKAssistantMessage {
  type: 'assistant'
  message: {
    content: SDKContentBlock[]
  }
}

export interface SDKUserMessage {
  type: 'user'
  message: {
    role: 'user'
    content: string
  }
}

export interface SDKResultMessage {
  type: 'result'
  subtype: string
  is_error: boolean
  total_cost_usd: number
  usage: {
    input_tokens: number
    output_tokens: number
  }
  errors?: string[]
  duration_ms?: number
}

export interface SDKSystemMessage {
  type: 'system'
  subtype: 'init'
  session_id: string
}

export interface SDKContentBlock {
  type: 'text' | 'tool_use'
  text?: string
  name?: string
  input?: Record<string, unknown>
}

/**
 * Metrics collected during SDK execution
 * For observability and cost tracking
 */
export interface ExecutionMetrics {
  /** Session ID from SDK */
  sessionId: string
  /** Execution start time */
  startTime: Date
  /** Execution end time */
  endTime?: Date
  /** Total duration in milliseconds */
  durationMs?: number
  /** Tool calls made during execution */
  toolCalls: ToolCallMetric[]
  /** Errors encountered */
  errors: string[]
  /** Total cost in USD */
  totalCostUsd: number
  /** Token usage */
  tokenUsage: {
    input: number
    output: number
  }
}

export interface ToolCallMetric {
  /** Tool name */
  tool: string
  /** Tool input */
  input: unknown
  /** Tool result (if captured) */
  result?: unknown
  /** Whether the call succeeded */
  success: boolean
  /** Duration of the call in ms */
  latencyMs?: number
  /** Timestamp of the call */
  timestamp: Date
}

/**
 * Configuration for BMAD-specific SDK usage
 */
export interface BmadSDKConfig {
  /** Enable BMAD skills via settingSources */
  enableSkills: boolean
  /** Working directory (defaults to cwd) */
  workingDirectory?: string
  /** Enable verbose logging */
  verbose?: boolean
  /** Cost alert threshold in USD */
  costAlertThreshold?: number
}

/**
 * Type guard to check if a message is an assistant message
 */
export function isAssistantMessage(message: SDKMessage): message is SDKAssistantMessage {
  return message.type === 'assistant'
}

/**
 * Type guard to check if a message is a result message
 */
export function isResultMessage(message: SDKMessage): message is SDKResultMessage {
  return message.type === 'result'
}

/**
 * Type guard to check if a message is a system message
 */
export function isSystemMessage(message: SDKMessage): message is SDKSystemMessage {
  return message.type === 'system'
}

/**
 * Type guard to check if a message is a user message
 */
export function isUserMessage(message: SDKMessage): message is SDKUserMessage {
  return message.type === 'user'
}
