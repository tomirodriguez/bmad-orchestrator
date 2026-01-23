import { OrchestratorError } from "@/errors";
import type {
	Executor,
	ExecutorMessage,
	ExecutorResult,
} from "@/executor/executor-interface";
import { createExecutor } from "@/executor/factory";
import { log } from "@/logger";
import { extractSDKErrorContext } from "./error-context";
import type { PhaseOptions, PhaseResult } from "./types";

/**
 * Executes the Code Review phase using BMAD workflow
 *
 * Uses the executor factory to select CLI or SDK mode based on
 * BMAD_USE_SDK environment variable.
 *
 * @param storyKey - Story key (e.g., "2-3-story-selector")
 * @param options - Phase execution options
 * @returns Promise resolving to phase result with optional metrics
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCodeReview(
	storyKey: string,
	options: PhaseOptions = {},
): Promise<PhaseResult> {
	const { verbose = false, cwd, storyFilePath, forceSDKMode, useSDK, timeout } = options;
	const phase = "code-review" as const;

	log.info(`Story ${storyKey}: Starting ${phase} phase`);
	const startTime = Date.now();

	// Build the prompt for BMAD workflow
	// Pass story file path explicitly and instruct to auto-fix issues
	const storyPath =
		storyFilePath ?? `_bmad-output/implementation-artifacts/${storyKey}.md`;
	const prompt = `/bmad:bmm:workflows:code-review ${storyPath} - Fix without asking - Commit when done`;

	// Create executor based on config or BMAD_USE_SDK env var (forceSDKMode for testing)
	const executor: Executor = createExecutor({
		verbose,
		forceSDKMode,
		useSDKFromConfig: useSDK,
	});

	// Collect all messages and get final result
	const messages: ExecutorMessage[] = [];
	let executorResult: ExecutorResult;

	try {
		const generator = executor.execute(prompt, {
			cwd,
			verbose,
			timeout,
			previousSessionId: options.previousSessionId,
		});
		let iterResult = await generator.next();

		while (!iterResult.done) {
			const message = iterResult.value;
			messages.push(message);

			// Log streaming messages in verbose mode
			if (verbose) {
				if (message.type === "tool_use" && message.metadata?.toolName) {
					log.debug(`Tool: ${message.metadata.toolName}`, verbose);
				} else if (message.type === "text" && message.content) {
					// Log truncated text content
					const truncated = message.content.slice(0, 200);
					const suffix = message.content.length > 200 ? "..." : "";
					log.debug(`Message: ${truncated}${suffix}`, verbose);
				}
			}

			iterResult = await generator.next();
		}

		executorResult = iterResult.value;
	} catch (error) {
		if (error instanceof OrchestratorError) {
			throw error;
		}
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		throw new OrchestratorError(
			"PHASE_TIMEOUT",
			`Phase ${phase} failed for story ${storyKey}: ${errorMessage}`,
			{ storyKey, phase },
		);
	}

	const durationMs = Date.now() - startTime;

	if (!executorResult.success) {
		log.error(
			`Story ${storyKey}: ${phase} phase failed${executorResult.exitCode !== undefined ? ` (exit: ${executorResult.exitCode})` : ""}`,
		);
		// Extract SDK error context for enhanced debugging
		const errorContext = extractSDKErrorContext(storyKey, phase, executorResult);
		throw new OrchestratorError(
			"PHASE_TIMEOUT",
			`Phase ${phase} failed for story ${storyKey}`,
			errorContext,
		);
	}

	// Log metrics summary if available (SDK mode)
	if (executorResult.metrics && verbose) {
		log.debug(
			`Metrics: ${executorResult.metrics.tokenUsage.input} input, ` +
				`${executorResult.metrics.tokenUsage.output} output tokens, ` +
				`$${executorResult.metrics.totalCostUsd.toFixed(4)} cost`,
			verbose,
		);
	}

	log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`);

	// Build output from all text messages
	const output = messages
		.filter((m) => m.type === "text")
		.map((m) => m.content)
		.join("\n");

	return {
		phase,
		success: true,
		output,
		durationMs,
		metrics: executorResult.metrics,
	};
}
