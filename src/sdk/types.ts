/**
 * SDK-specific types for bmad-orchestrator
 *
 * These types wrap and extend the Claude Agent SDK types
 * for use in the BMAD orchestration pipeline.
 *
 * NOTE: These types are BMAD-specific wrappers for the orchestration pipeline.
 * For full SDK type compatibility, import directly from '@anthropic-ai/claude-agent-sdk'.
 */

/**
 * Permission mode values supported by the SDK
 *
 * - `default`: Standard permission flow, asks for confirmation on edits
 * - `acceptEdits`: Automatically accept file edits without confirmation
 * - `bypassPermissions`: Skip all permission checks (use with caution)
 * - `plan`: Enter planning mode, requires approval before execution
 * - `delegate`: Delegate decisions to the agent
 * - `dontAsk`: Don't prompt for any confirmations
 */
export type SDKPermissionMode =
	| "default"
	| "acceptEdits"
	| "bypassPermissions"
	| "plan"
	| "delegate"
	| "dontAsk";

/**
 * Options for SDK query execution
 * Extends SDK options with BMAD-specific configuration
 */
export interface SDKQueryOptions {
	/** Prompt to send to the SDK */
	prompt: string;
	/** Tools the agent is allowed to use */
	allowedTools?: string[];
	/** Permission mode for tool execution */
	permissionMode?: SDKPermissionMode;
	/** Whether to include partial messages in stream */
	includePartialMessages?: boolean;
	/** Maximum turns before stopping */
	maxTurns?: number;
	/** Working directory for the agent */
	cwd?: string;
	/** Settings sources to load (user, project, local) */
	settingSources?: Array<"user" | "project" | "local">;
	/** Custom system prompt */
	systemPrompt?: string;
	/** Enable verbose logging */
	verbose?: boolean;
	/** Maximum budget in USD */
	maxBudgetUsd?: number;
}

/**
 * Union type for SDK message types we handle in the orchestration pipeline.
 *
 * Note: The real SDK has many more message types. This union covers
 * the primary types needed for orchestration. Import from SDK directly
 * for the full union type.
 */
export type SDKMessage =
	| SDKAssistantMessage
	| SDKUserMessage
	| SDKResultMessage
	| SDKSystemMessage
	| SDKPartialMessage
	| SDKStatusMessage;

/**
 * Content block types in assistant messages
 */
export interface SDKContentBlock {
	type: "text" | "tool_use";
	text?: string;
	name?: string;
	input?: Record<string, unknown>;
	id?: string;
}

/**
 * BMAD wrapper for assistant messages.
 * Simplified version for orchestration - use SDK types directly for full compatibility.
 */
export interface SDKAssistantMessage {
	type: "assistant";
	message: {
		content: SDKContentBlock[];
	};
	parent_tool_use_id?: string | null;
	uuid?: string;
	session_id?: string;
}

/**
 * BMAD wrapper for user messages.
 * Simplified version for orchestration - use SDK types directly for full compatibility.
 */
export interface SDKUserMessage {
	type: "user";
	message: {
		role: "user";
		content: string;
	};
	parent_tool_use_id?: string | null;
	session_id?: string;
}

/**
 * Result message with execution metrics
 */
export interface SDKResultMessage {
	type: "result";
	subtype:
		| "success"
		| "error_during_execution"
		| "error_max_turns"
		| "error_max_budget_usd"
		| "error_max_structured_output_retries";
	is_error: boolean;
	total_cost_usd: number;
	usage: {
		input_tokens: number;
		output_tokens: number;
		cache_read_input_tokens?: number;
		cache_creation_input_tokens?: number;
	};
	num_turns: number;
	duration_ms: number;
	duration_api_ms?: number;
	errors?: string[];
	result?: string;
	uuid?: string;
	session_id?: string;
}

/**
 * System initialization message
 */
export interface SDKSystemMessage {
	type: "system";
	subtype: "init";
	session_id: string;
	cwd: string;
	model: string;
	permissionMode: SDKPermissionMode;
	tools: string[];
	claude_code_version?: string;
	apiKeySource?: string;
	mcp_servers?: Array<{ name: string; status: string }>;
	skills?: string[];
}

/**
 * Partial/streaming assistant message
 */
export interface SDKPartialMessage {
	type: "stream_event";
	event: unknown;
	parent_tool_use_id?: string | null;
	uuid?: string;
	session_id?: string;
}

/**
 * Status update message
 */
export interface SDKStatusMessage {
	type: "system";
	subtype: "status";
	status: "compacting" | null;
	uuid?: string;
	session_id?: string;
}

/**
 * Metrics collected during SDK execution
 * For observability and cost tracking
 */
export interface ExecutionMetrics {
	/** Session ID from SDK */
	sessionId: string;
	/** Execution start time */
	startTime: Date;
	/** Execution end time */
	endTime?: Date;
	/** Total duration in milliseconds */
	durationMs?: number;
	/** Tool calls made during execution */
	toolCalls: ToolCallMetric[];
	/** Errors encountered */
	errors: string[];
	/** Total cost in USD */
	totalCostUsd: number;
	/** Token usage */
	tokenUsage: {
		input: number;
		output: number;
	};
}

export interface ToolCallMetric {
	/** Tool name */
	tool: string;
	/** Tool input */
	input: unknown;
	/** Tool result (if captured) */
	result?: unknown;
	/** Whether the call succeeded */
	success: boolean;
	/** Duration of the call in ms */
	latencyMs?: number;
	/** Timestamp of the call */
	timestamp: Date;
}

/**
 * Configuration for BMAD-specific SDK usage
 */
export interface BmadSDKConfig {
	/** Enable BMAD skills via settingSources */
	enableSkills: boolean;
	/** Working directory (defaults to cwd) */
	workingDirectory?: string;
	/** Enable verbose logging */
	verbose?: boolean;
	/** Cost alert threshold in USD */
	costAlertThreshold?: number;
}

/**
 * Type guard to check if a message is an assistant message
 */
export function isAssistantMessage(
	message: SDKMessage,
): message is SDKAssistantMessage {
	return message.type === "assistant";
}

/**
 * Type guard to check if a message is a result message
 */
export function isResultMessage(
	message: SDKMessage,
): message is SDKResultMessage {
	return message.type === "result";
}

/**
 * Type guard to check if a message is a system init message
 */
export function isSystemMessage(
	message: SDKMessage,
): message is SDKSystemMessage {
	return (
		message.type === "system" &&
		"subtype" in message &&
		message.subtype === "init"
	);
}

/**
 * Type guard to check if a message is a user message
 */
export function isUserMessage(message: SDKMessage): message is SDKUserMessage {
	return message.type === "user";
}

/**
 * Type guard to check if a message is a partial/streaming message
 */
export function isPartialMessage(
	message: SDKMessage,
): message is SDKPartialMessage {
	return message.type === "stream_event";
}

/**
 * Type guard to check if a message is a status message
 */
export function isStatusMessage(
	message: SDKMessage,
): message is SDKStatusMessage {
	return (
		message.type === "system" &&
		"subtype" in message &&
		message.subtype === "status"
	);
}
