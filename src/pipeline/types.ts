import type { ExecutionMetrics } from "@/sdk/types";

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
}
