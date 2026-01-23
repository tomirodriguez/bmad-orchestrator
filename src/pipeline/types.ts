import type { ExecutionMetrics } from "@/sdk/types";
import type { PipelineController } from "./control";
import type { PipelineEventHandler } from "./events";

/**
 * Pipeline phases in execution order
 */
export type Phase = "create-story" | "dev-story" | "code-review";

/**
 * Error handling modes for pipeline execution
 */
export type ErrorMode = "abort" | "retry" | "skip";

/**
 * Result from executing a pipeline phase
 */
export interface PhaseResult {
	/** The phase that was executed */
	phase: Phase;
	/** Whether the phase completed successfully */
	success: boolean;
	/** Output from Claude Code (stdout) */
	output: string;
	/** Duration in milliseconds (optional) */
	durationMs?: number;
	/** Execution metrics (SDK mode only) */
	metrics?: ExecutionMetrics;
}

/**
 * Options for executing a pipeline phase
 */
export interface PhaseOptions {
	/** Enable verbose output */
	verbose?: boolean;
	/** Working directory for Claude Code */
	cwd?: string;
	/** Path to the story file (for dev-story and code-review) */
	storyFilePath?: string;
	/** Override SDK mode detection (for testing) */
	forceSDKMode?: boolean;
	/** Use SDK mode from config file (SDK has API costs) */
	useSDK?: boolean;
	/** Timeout for Claude execution in milliseconds */
	timeout?: number;
	/**
	 * Previous session ID for potential context continuation.
	 *
	 * NOTE: The Claude Agent SDK does not currently support explicit session
	 * continuation between separate query() calls. This field is tracked for
	 * observability and future compatibility when SDK adds this capability.
	 */
	previousSessionId?: string;
}

/**
 * Options for pipeline execution
 */
export interface PipelineOptions {
	/** Enable verbose output */
	verbose?: boolean;
	/** Error handling mode */
	onError?: ErrorMode;
	/** Working directory for Claude Code */
	cwd?: string;
	/** Auto-resume from previous progress without prompting */
	resume?: boolean;
	/** Disable auto-commit after story completion */
	noCommit?: boolean;
	/** Start from specific story key (e.g., "1-3" or "1-3-setup") */
	fromStory?: string;
	/** Use SDK mode instead of CLI spawn (SDK has API costs) */
	useSDK?: boolean;
	/** Timeout for Claude execution in milliseconds */
	timeout?: number;
	/** Optional event handler for TUI observation */
	eventHandler?: PipelineEventHandler;
	/** Optional controller for pause/resume functionality (TUI mode) */
	controller?: PipelineController;
}

/**
 * Information about a failed story
 */
export interface StoryError {
	/** Story key that failed */
	storyKey: string;
	/** Phase that failed */
	phase: Phase;
	/** Error message */
	message: string;
}

/**
 * Metrics for a single phase execution
 */
export interface PhaseMetrics {
	/** The phase that was executed */
	phase: Phase;
	/** Session ID from SDK (if SDK mode) */
	sessionId?: string;
	/** Cost in USD */
	costUsd: number;
	/** Input tokens used */
	tokensInput: number;
	/** Output tokens used */
	tokensOutput: number;
	/** Number of tool calls made */
	toolCalls: number;
	/** Duration in milliseconds */
	durationMs: number;
}

/**
 * Cumulative metrics for entire pipeline execution
 */
export interface PipelineMetrics {
	/** Total cost in USD across all phases */
	totalCostUsd: number;
	/** Total input tokens across all phases */
	totalTokensInput: number;
	/** Total output tokens across all phases */
	totalTokensOutput: number;
	/** Total tool calls across all phases */
	totalToolCalls: number;
	/** Metrics for each phase */
	phaseMetrics: PhaseMetrics[];
}

/**
 * Result from pipeline execution
 */
export interface PipelineResult {
	/** Number of stories successfully processed */
	storiesProcessed: number;
	/** Whether pipeline completed without critical errors */
	success: boolean;
	/** List of errors encountered */
	errors: StoryError[];
	/** Total duration in milliseconds */
	durationMs: number;
	/** Whether the epic is complete (all stories done) */
	epicComplete?: boolean;
	/** Pipeline metrics (SDK mode only) */
	metrics?: PipelineMetrics;
}
