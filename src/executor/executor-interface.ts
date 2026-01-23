/**
 * Unified Executor Interface
 *
 * Provides a common interface for CLI and SDK executors,
 * allowing seamless switching between execution modes.
 */

import type { ExecutionMetrics } from "@/sdk/types";

/**
 * Message types supported by both CLI and SDK executors
 */
export type ExecutorMessageType =
	| "text"
	| "tool_use"
	| "tool_result"
	| "system"
	| "error";

/**
 * Unified message type for executor output
 *
 * Abstracts CLI stdout and SDK messages into a common format
 * that consumers can process uniformly.
 */
export interface ExecutorMessage {
	/** Type of message */
	type: ExecutorMessageType;
	/** Message content */
	content: string;
	/** Optional metadata for additional context */
	metadata?: {
		/** Tool name (for tool_use/tool_result) */
		toolName?: string;
		/** Tool call ID */
		toolId?: string;
		/** Session ID from SDK */
		sessionId?: string;
		/** Timestamp of the message */
		timestamp?: Date;
	};
}

/**
 * Options for executor execution
 *
 * Common options that apply to both CLI and SDK modes.
 */
export interface ExecutorOptions {
	/** Working directory */
	cwd?: string;
	/** Enable verbose logging */
	verbose?: boolean;
	/** Timeout in milliseconds (CLI only, SDK has its own timeout handling) */
	timeout?: number;
	/**
	 * Previous session ID for context continuation (SDK only).
	 *
	 * NOTE: The Claude Agent SDK does not currently support explicit session
	 * continuation between separate query() calls. This field is provided for
	 * future compatibility when SDK adds this capability. Currently, each
	 * phase execution creates a new session.
	 */
	previousSessionId?: string;
}

/**
 * Result of executor execution
 *
 * Contains the outcome of an execution including messages,
 * success status, and optional metrics.
 */
export interface ExecutorResult {
	/** Whether execution completed successfully */
	success: boolean;
	/** All messages from execution */
	messages: ExecutorMessage[];
	/** Execution metrics (SDK only, optional for CLI) */
	metrics?: ExecutionMetrics;
	/** Exit code (CLI) or error indicator (SDK) */
	exitCode?: number;
	/** Whether the execution timed out */
	timedOut?: boolean;
}

/**
 * Unified executor interface for CLI and SDK modes
 *
 * Both CLI and SDK executors implement this interface,
 * allowing consumers to switch between modes without
 * changing their code.
 *
 * @example
 * ```typescript
 * const executor = createExecutor() // Uses BMAD_USE_SDK env var
 *
 * for await (const message of executor.execute('Hello')) {
 *   console.log(message.content)
 * }
 * ```
 */
export interface Executor {
	/**
	 * Execute a prompt and yield messages as they arrive
	 *
	 * @param prompt - The prompt to execute
	 * @param options - Execution options
	 * @returns AsyncGenerator yielding messages, returns final result
	 */
	execute(
		prompt: string,
		options?: ExecutorOptions,
	): AsyncGenerator<ExecutorMessage, ExecutorResult>;
}
