import type { ExecutorResult } from "@/executor/executor-interface";
import type { Phase } from "@/pipeline/types";

/**
 * Error context enriched with SDK details
 * Uses index signature for compatibility with OrchestratorError context
 */
export interface SDKErrorContext {
	storyKey: string;
	phase: Phase;
	exitCode?: number;
	timedOut?: boolean;
	sessionId?: string;
	lastToolCall?: string;
	sdkErrors?: string[];
	[key: string]: unknown;
}

/**
 * Extracts SDK error context from an executor result
 *
 * Captures additional debugging information when SDK mode
 * execution fails, including session ID, last tool call,
 * and any errors from the execution metrics.
 *
 * @param storyKey - Story being processed
 * @param phase - Phase that failed
 * @param result - Executor result with optional metrics
 * @returns Error context object with SDK details
 */
export function extractSDKErrorContext(
	storyKey: string,
	phase: Phase,
	result: ExecutorResult,
): SDKErrorContext {
	const context: SDKErrorContext = {
		storyKey,
		phase,
		exitCode: result.exitCode,
		timedOut: result.timedOut,
	};

	// Add SDK-specific context if metrics available
	const metrics = result.metrics;
	if (metrics) {
		context.sessionId = metrics.sessionId;

		// Capture last tool call if any exist
		const toolCalls = metrics.toolCalls;
		if (toolCalls.length > 0) {
			const lastCall = toolCalls[toolCalls.length - 1];
			if (lastCall) {
				context.lastToolCall = `${lastCall.tool}${lastCall.success ? "" : " (failed)"}`;
			}
		}

		// Include SDK errors if any
		if (metrics.errors.length > 0) {
			context.sdkErrors = metrics.errors;
		}
	}

	return context;
}
