import { OrchestratorError } from "@/errors";
import { commitStory } from "@/git/auto-commit";
import { log } from "@/logger";
import { acquireLock, releaseLock } from "@/progress/lock-manager";
import {
	clearProgress,
	loadProgress,
	saveProgress,
} from "@/progress/progress-manager";
import { promptResume } from "@/progress/prompt";
import type { ProgressState } from "@/progress/types";
import { findResumeStartIndex } from "@/sprint/resume-helper";
import {
	checkEpicCompletion,
	readSprintStatus,
	updateStoryStatus,
} from "@/sprint/status-manager";
import {
	getAllBacklogStories,
	getEpicMetadata,
	parseStoryKey,
	validateStoryKeyInEpic,
} from "@/sprint/story-selector";
import type { SprintStatus, Story } from "@/sprint/types";
import { executeCodeReview } from "./code-review";
import type { PipelineController } from "./control";
import { executeCreateStory } from "./create-story";
import { executeDevStory } from "./dev-story";
import { emit } from "./events";
import type { PipelineEventHandler } from "./events";
import { createPipelineMetricsAccumulator } from "./metrics-accumulator";
import type { PipelineMetricsAccumulator } from "./metrics-accumulator";
import type {
	Phase,
	PhaseMetrics,
	PhaseOptions,
	PhaseResult,
	PipelineOptions,
	PipelineResult,
	StoryError,
} from "./types";

/**
 * Checks if a value is a valid Phase
 */
function isValidPhase(value: unknown): value is Phase {
	return (
		typeof value === "string" &&
		(value === "create-story" ||
			value === "dev-story" ||
			value === "code-review")
	);
}

/**
 * All phases in execution order
 */
const PHASES: Phase[] = ["create-story", "dev-story", "code-review"];

/**
 * Maps story status to the phase it should start from
 * Returns null if story should be skipped (already done)
 *
 * Status → Phase mapping:
 * - backlog → create-story (needs story file created)
 * - ready-for-dev → dev-story (story file exists, ready for implementation)
 * - in-progress → dev-story (implementation in progress, continue)
 * - review → code-review (implementation done, needs review)
 * - done → null (skip entirely)
 */
function getStartingPhaseForStatus(status: string): Phase | null {
	switch (status) {
		case "backlog":
			return "create-story";
		case "ready-for-dev":
		case "in-progress":
			return "dev-story";
		case "review":
			return "code-review";
		case "done":
			return null;
		default:
			// Unknown status - treat as backlog to be safe
			return "create-story";
	}
}

/**
 * Maximum retry attempts for a phase
 */
const MAX_RETRIES = 3;

/**
 * Base delay for retry backoff (milliseconds)
 */
const BASE_RETRY_MS = 1000;

/**
 * Delays execution for the specified milliseconds
 */
function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calculates retry backoff delay: baseMs * 3^attempt
 */
function getBackoffMs(attempt: number): number {
	return BASE_RETRY_MS * 3 ** attempt;
}

/**
 * Interval for checking pause state (milliseconds)
 */
const PAUSE_CHECK_INTERVAL_MS = 100;

/**
 * Waits while the pipeline is paused.
 * Checks isPaused() every 100ms until resumed.
 *
 * @param controller - Optional pipeline controller for pause/resume
 * @returns Promise that resolves when not paused
 */
async function waitWhilePaused(
	controller: PipelineController | undefined,
): Promise<void> {
	if (!controller) return;

	while (controller.isPaused()) {
		await sleep(PAUSE_CHECK_INTERVAL_MS);
	}
}

/**
 * Gets all stories for an epic from sprint status
 */
function getStoriesForEpic(status: SprintStatus, epicNumber: number): Story[] {
	const stories: Story[] = [];

	for (const [key, storyStatus] of Object.entries(status.development_status)) {
		const parsed = parseStoryKey(key);
		if (!parsed || parsed.epicNumber !== epicNumber) continue;

		stories.push({
			key,
			epicNumber: parsed.epicNumber,
			storyNumber: parsed.storyNumber,
			title: parsed.title,
			status: storyStatus,
		});
	}

	// Sort by story number
	stories.sort((a, b) => a.storyNumber - b.storyNumber);
	return stories;
}

/**
 * Gets the human-readable label for a phase
 */
function getPhaseLabel(phase: Phase): string {
	switch (phase) {
		case "create-story":
			return "Create Story";
		case "dev-story":
			return "Dev Story";
		case "code-review":
			return "Code Review";
		default:
			return phase;
	}
}

/**
 * Executes a phase based on its type and returns the result
 */
async function executePhase(
	phase: Phase,
	storyKey: string,
	options: PhaseOptions,
): Promise<PhaseResult> {
	switch (phase) {
		case "create-story":
			return executeCreateStory(storyKey, options);
		case "dev-story":
			return executeDevStory(storyKey, options);
		case "code-review":
			return executeCodeReview(storyKey, options);
	}
}

/**
 * Executes a phase with retry logic
 */
async function executePhaseWithRetry(
	phaseFn: () => Promise<PhaseResult>,
	storyKey: string,
	phase: Phase,
	verbose: boolean,
): Promise<PhaseResult> {
	let lastError: Error | null = null;

	for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
		try {
			return await phaseFn();
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));

			if (attempt < MAX_RETRIES - 1) {
				const backoffMs = getBackoffMs(attempt);
				log.warn(
					`Story ${storyKey}: ${phase} failed, retry ${attempt + 1}/${MAX_RETRIES} in ${backoffMs}ms...`,
				);
				log.debug(`Retry backoff: ${backoffMs}ms`, verbose);
				await sleep(backoffMs);
			}
		}
	}

	// All retries exhausted - throw the last error
	throw lastError ?? new Error(`Phase ${phase} failed after ${MAX_RETRIES} retries`);
}

/**
 * Converts SDK ExecutionMetrics to pipeline PhaseMetrics format
 */
function convertToPhaseMetrics(
	phase: Phase,
	metrics: PhaseResult["metrics"],
	durationMs: number,
): PhaseMetrics | undefined {
	if (!metrics) return undefined;

	return {
		phase,
		sessionId: metrics.sessionId,
		costUsd: metrics.totalCostUsd,
		tokensInput: metrics.tokenUsage.input,
		tokensOutput: metrics.tokenUsage.output,
		toolCalls: metrics.toolCalls.length,
		durationMs,
	};
}

/**
 * Processes a single story through phases
 *
 * @param storyKey - Story key to process
 * @param epicNumber - Epic number for progress tracking (story's actual epic)
 * @param options - Phase execution options
 * @param startFromPhase - Phase to start from (for resume)
 * @param currentStoriesCompleted - Count of stories completed so far
 * @param useRetry - Whether to use retry logic
 * @param metricsAccumulator - Accumulator for collecting phase metrics
 * @param eventHandler - Optional event handler for TUI observation
 */
async function processStory(
	storyKey: string,
	epicNumber: number | null,
	options: PhaseOptions,
	startFromPhase: Phase | null,
	currentStoriesCompleted: number,
	useRetry: boolean,
	metricsAccumulator: PipelineMetricsAccumulator,
	eventHandler?: PipelineEventHandler,
): Promise<void> {
	const { verbose = false } = options;

	const startIndex = startFromPhase ? PHASES.indexOf(startFromPhase) : 0;

	if (startIndex > 0) {
		const skippedPhases = PHASES.slice(0, startIndex);
		log.debug(
			`Skipping completed phases: ${skippedPhases.join(", ")}`,
			verbose,
		);
	}

	// Track session ID across phases within same story for observability
	// Note: SDK does not currently support session continuation between query() calls
	let lastSessionId: string | undefined;

	for (let i = startIndex; i < PHASES.length; i++) {
		const phase = PHASES[i];
		if (!phase) continue;

		// Emit story:phase-start event for each phase (enables TUI phase tracking)
		emit(
			eventHandler,
			{ type: "story:phase-start", storyKey, phase },
			verbose,
		);

		// Save progress BEFORE starting phase (so we can resume from here)
		const progressState: ProgressState = {
			epicNumber,
			lastCompletedStoryKey: storyKey,
			currentPhase: phase,
			timestamp: new Date().toISOString(),
			storiesCompleted: currentStoriesCompleted,
		};
		await saveProgress(progressState, verbose);

		log.info(`Story ${storyKey}: ${getPhaseLabel(phase)} phase`);

		// Log phase transition in verbose mode
		if (verbose && lastSessionId) {
			log.debug(
				`Phase transition: previous session ${lastSessionId}`,
				verbose,
			);
		}

		// Pass previous session ID for future SDK session continuation support
		const phaseOptions: PhaseOptions = {
			...options,
			previousSessionId: lastSessionId,
		};

		let phaseResult: PhaseResult;
		if (useRetry) {
			phaseResult = await executePhaseWithRetry(
				() => executePhase(phase, storyKey, phaseOptions),
				storyKey,
				phase,
				verbose,
			);
		} else {
			phaseResult = await executePhase(phase, storyKey, phaseOptions);
		}

		// Record metrics for SDK summary
		metricsAccumulator.recordPhase(phaseResult);

		// Emit story:phase-complete event
		emit(
			eventHandler,
			{
				type: "story:phase-complete",
				storyKey,
				phase,
				metrics: convertToPhaseMetrics(
					phase,
					phaseResult.metrics,
					phaseResult.durationMs ?? 0,
				),
			},
			verbose,
		);

		// Log SDK message counts per phase in verbose mode
		if (verbose && phaseResult.metrics) {
			const m = phaseResult.metrics;
			log.debug(
				`Phase ${phase} SDK metrics: ` +
					`session=${m.sessionId ?? "none"}, ` +
					`cost=$${m.totalCostUsd.toFixed(4)}, ` +
					`tokens=${m.tokenUsage.input}/${m.tokenUsage.output}, ` +
					`tools=${m.toolCalls.length}`,
				verbose,
			);
		}

		// Capture session ID for next phase (observability and future use)
		if (phaseResult.metrics?.sessionId) {
			lastSessionId = phaseResult.metrics.sessionId;
		}
	}

	log.info(`Story ${storyKey}: ✓ Complete`);
}

/**
 * Runs the orchestration pipeline for the specified epic
 *
 * @param epicNumber - Epic number to process, or null to process all epics
 * @param options - Pipeline execution options
 * @returns Promise resolving to pipeline result
 */
export async function runPipeline(
	epicNumber: number | null,
	options: PipelineOptions = {},
): Promise<PipelineResult> {
	const {
		verbose = false,
		onError = "abort",
		cwd,
		resume = false,
		noCommit = false,
		fromStory,
		useSDK,
		timeout,
		eventHandler,
		controller,
	} = options;
	const startTime = Date.now();
	const errors: StoryError[] = [];
	let storiesProcessed = 0;
	let startFromPhase: Phase | null = null;
	let skipCompletedStories = false;
	let lastCompletedKey: string | null = null;

	// Acquire lock before any processing
	await acquireLock(verbose);

	try {
		// Check for existing progress (only if not using --from-story)
		// --from-story takes precedence over resume
		if (!fromStory) {
			const existingProgress = await loadProgress(verbose);

			if (existingProgress) {
				// Validate epic matches
				if (existingProgress.epicNumber !== epicNumber) {
					log.warn(
						`Progress file is for Epic ${existingProgress.epicNumber}, but running Epic ${epicNumber}`,
					);
					log.warn("Clearing progress and starting fresh");
					await clearProgress(verbose);
				} else {
					// Determine whether to resume
					let shouldResume = resume;

					if (!shouldResume) {
						shouldResume = await promptResume(existingProgress);
					}

					if (shouldResume) {
						const phaseInfo = existingProgress.currentPhase
							? `, phase: ${existingProgress.currentPhase}`
							: "";
						log.info(
							`Resuming from Story ${existingProgress.lastCompletedStoryKey}${phaseInfo}`,
						);

						// Track completed stories to skip
						storiesProcessed = existingProgress.storiesCompleted;
						lastCompletedKey = existingProgress.lastCompletedStoryKey;
						skipCompletedStories = true;

						// If we have a currentPhase, we were interrupted mid-story
						if (existingProgress.currentPhase) {
							startFromPhase = existingProgress.currentPhase;
						}
					} else {
						log.info("User declined resume, starting fresh");
						await clearProgress(verbose);
					}
				}
			}
		}

		// Log mode-specific message (AC4, AC5 from Story 9.5)
		if (epicNumber === null) {
			log.info("Processing all epics");
		} else {
			log.info(`Epic ${epicNumber}: Starting...`);
		}

		// Read sprint status
		const status = await readSprintStatus(undefined, verbose);

		// Phase options to pass to handlers
		const phaseOptions: PhaseOptions = { verbose, cwd, useSDK, timeout };

		// Get stories based on mode (AC2, AC3 from Story 9.5)
		const allStories =
			epicNumber === null
				? getAllBacklogStories(status, verbose)
				: getStoriesForEpic(status, epicNumber);

		// Derive epic metadata for TUI display in all-epics mode
		const epics =
			epicNumber === null ? getEpicMetadata(status, verbose) : undefined;

		// Count stories already completed (for accurate progress display)
		const alreadyCompletedCount = allStories.filter(
			(s) => s.status === "done",
		).length;

		// Emit pipeline:start event with total stories and pre-completed count
		emit(
			eventHandler,
			{
				type: "pipeline:start",
				epicNumber,
				totalStories: allStories.length,
				storiesCompleted: alreadyCompletedCount,
				epics,
			},
			verbose,
		);

		// Determine starting index
		let startIndex = 0;

		// Handle --from-story flag (takes precedence over resume)
		// Note: fromStory only works with single-epic mode
		if (fromStory && epicNumber === null) {
			log.warn("fromStory option is ignored in all-epics mode");
		}
		if (fromStory && epicNumber !== null) {
			const targetStory = validateStoryKeyInEpic(
				status,
				epicNumber,
				fromStory,
				verbose,
			);
			const targetIndex = allStories.findIndex(
				(s) => s.key === targetStory.key,
			);

			if (targetIndex === -1) {
				// This shouldn't happen since validateStoryKeyInEpic validates, but be defensive
				throw new OrchestratorError(
					"STORY_NOT_FOUND",
					`Story "${fromStory}" not found in stories list`,
					{ fromStory, epicNumber },
				);
			}

			startIndex = targetIndex;
			log.info(`Starting from story: ${targetStory.key}`);

			// Skip stories before the target
			if (startIndex > 0) {
				const skippedStories = allStories
					.slice(0, startIndex)
					.map((s) => s.key);
				log.debug(
					`Skipping ${startIndex} stories: ${skippedStories.join(", ")}`,
					verbose,
				);
			}
		} else if (skipCompletedStories && lastCompletedKey) {
			// Existing resume logic (only if --from-story not provided)
			startIndex = findResumeStartIndex(allStories, lastCompletedKey);
			log.debug(`Resume: Starting from story index ${startIndex}`, verbose);

			// If we're resuming mid-story, we need to process that story first
			if (startFromPhase) {
				// Find the story we were interrupted in
				const interruptedStoryIndex = allStories.findIndex(
					(s) => s.key === lastCompletedKey,
				);
				if (interruptedStoryIndex !== -1) {
					startIndex = interruptedStoryIndex;
					log.debug(
						`Resume: Starting mid-story at index ${startIndex}, phase: ${startFromPhase}`,
						verbose,
					);
				}
			}
		}

		// Initialize metrics accumulator for SDK summary
		const metricsAccumulator = createPipelineMetricsAccumulator();

		// Main processing loop
		for (let i = startIndex; i < allStories.length; i++) {
			// Check for pause before processing each story (AC #3 from Story 10.3)
			await waitWhilePaused(controller);

			const story = allStories[i];
			if (!story) continue;

			// Determine starting phase based on story status
			const statusBasedPhase = getStartingPhaseForStatus(story.status);

			// Skip completed stories
			if (statusBasedPhase === null) {
				log.debug(`Skipping ${story.key} (status: ${story.status})`, verbose);
				continue;
			}

			const storyKey = story.key;

			// Determine which phase to start from:
			// 1. If resuming this specific story mid-phase, use the resume phase
			// 2. Otherwise, use the phase determined by story status
			const isResumingThisStory =
				skipCompletedStories &&
				startFromPhase &&
				story.key === lastCompletedKey;
			const phaseToStartFrom = isResumingThisStory
				? startFromPhase
				: statusBasedPhase;

			// Use story's actual epic for progress tracking (AC 9.5 Task 5.1)
			// When epicNumber is null (all-epics mode), we store the story's epic
			const storyEpicNumber = story.epicNumber;

			try {
				// Update story status to in-progress before processing (non-critical)
				try {
					await updateStoryStatus(storyKey, "in-progress", verbose);
				} catch (statusError) {
					const statusMessage =
						statusError instanceof Error
							? statusError.message
							: String(statusError);
					log.warn(
						`Failed to update story status to in-progress: ${statusMessage}`,
					);
				}

				// Emit story:start event before processing
				emit(
					eventHandler,
					{
						type: "story:start",
						storyKey,
						phase: phaseToStartFrom ?? "create-story",
					},
					verbose,
				);

				await processStory(
					storyKey,
					storyEpicNumber,
					phaseOptions,
					phaseToStartFrom,
					storiesProcessed,
					onError === "retry",
					metricsAccumulator,
					eventHandler,
				);

				// Emit story:complete event after successful processing
				emit(eventHandler, { type: "story:complete", storyKey }, verbose);

				// Update story status to done after successful completion (non-critical)
				try {
					await updateStoryStatus(storyKey, "done", verbose);
				} catch (statusError) {
					const statusMessage =
						statusError instanceof Error
							? statusError.message
							: String(statusError);
					log.warn(`Failed to update story status to done: ${statusMessage}`);
				}

				// Auto-commit after successful story completion (non-critical)
				if (!noCommit) {
					try {
						await commitStory(storyKey, story.title, verbose);
					} catch (commitError) {
						const commitMessage =
							commitError instanceof Error
								? commitError.message
								: String(commitError);
						log.warn(`Auto-commit failed: ${commitMessage}`);
					}
				}

				storiesProcessed++;

				// Save progress after story completes (between stories)
				// Use story's actual epic for progress tracking
				const progressState: ProgressState = {
					epicNumber: storyEpicNumber,
					lastCompletedStoryKey: storyKey,
					currentPhase: null, // Between stories
					timestamp: new Date().toISOString(),
					storiesCompleted: storiesProcessed,
				};
				await saveProgress(progressState, verbose);

				// Clear the startFromPhase after first story is processed
				startFromPhase = null;

				// Re-read sprint status for next iteration
				// (story status may have been updated by the workflow)
				// Note: We don't need to update status here since we re-check
				// story.status !== 'backlog' on each iteration anyway
				await readSprintStatus(undefined, verbose);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				const contextPhase =
					error instanceof OrchestratorError ? error.context?.phase : undefined;
				const errorPhase: Phase = isValidPhase(contextPhase)
					? contextPhase
					: "create-story";

				// Emit story:error event
				emit(
					eventHandler,
					{ type: "story:error", storyKey, error: message },
					verbose,
				);

				errors.push({
					storyKey,
					phase: errorPhase,
					message,
				});

				if (onError === "abort") {
					log.error(`Story ${storyKey}: Pipeline aborted due to error`);
					break;
				}

				if (onError === "skip") {
					log.warn(
						`Story ${storyKey}: Phase failed, skipping to next story...`,
					);
					// Continue to next iteration
				}
			}
		}

		// Re-read sprint status to get latest state for epic completion check
		const finalStatus = await readSprintStatus(undefined, verbose);

		// Check if epic(s) complete (all stories done)
		// For all-epics mode (epicNumber === null), check if ANY backlog stories remain
		// For single-epic mode, use existing checkEpicCompletion
		let epicComplete: boolean;
		if (epicNumber === null) {
			// All-epics mode: complete when no backlog stories remain anywhere
			const remainingBacklog = getAllBacklogStories(finalStatus, verbose);
			epicComplete = remainingBacklog.length === 0;
		} else {
			epicComplete = checkEpicCompletion(finalStatus, epicNumber, verbose);
		}

		if (epicComplete) {
			const completionMessage =
				epicNumber === null
					? `All epics complete: ${storiesProcessed} stories processed`
					: `Epic ${epicNumber} complete: ${storiesProcessed} stories processed`;
			log.info(completionMessage);

			// Clear progress file on successful epic completion (non-critical)
			try {
				await clearProgress(verbose);
				const clearLogMsg =
					epicNumber === null
						? "All epics: Progress file cleared (clean state)"
						: `Epic ${epicNumber}: Progress file cleared (clean state)`;
				log.debug(clearLogMsg, verbose);
			} catch (clearError) {
				const clearMessage =
					clearError instanceof Error ? clearError.message : String(clearError);
				log.warn(`Failed to clear progress file: ${clearMessage}`);
			}
		}

		const durationMs = Date.now() - startTime;
		const success =
			errors.length === 0 || (onError === "skip" && storiesProcessed > 0);

		// Get pipeline metrics summary
		const pipelineMetrics = metricsAccumulator.getSummary();

		// Only include metrics if we have SDK data (cost or tool calls)
		const hasSDKMetrics =
			pipelineMetrics.totalCostUsd > 0 || pipelineMetrics.totalToolCalls > 0;

		const pipelineCompleteMsg =
			epicNumber === null
				? `All epics: Pipeline complete (${storiesProcessed} stories, ${durationMs}ms)`
				: `Epic ${epicNumber}: Pipeline complete (${storiesProcessed} stories, ${durationMs}ms)`;
		log.info(pipelineCompleteMsg);

		// Log SDK summary when metrics are available
		if (hasSDKMetrics) {
			const sdkPrefix = epicNumber === null ? "All epics" : `Epic ${epicNumber}`;
			log.info(
				`${sdkPrefix}: SDK Summary - ` +
					`$${pipelineMetrics.totalCostUsd.toFixed(4)} total cost, ` +
					`${pipelineMetrics.totalTokensInput} input tokens, ` +
					`${pipelineMetrics.totalTokensOutput} output tokens, ` +
					`${pipelineMetrics.totalToolCalls} tool calls`,
			);

			// Log per-phase cost in verbose mode
			if (verbose) {
				log.debug(
					`Per-phase costs: ${pipelineMetrics.phaseMetrics.map((pm) => `${pm.phase}=$${pm.costUsd.toFixed(4)}`).join(", ")}`,
					verbose,
				);
			}
		}

		const result: PipelineResult = {
			storiesProcessed,
			success,
			errors,
			durationMs,
			epicComplete,
			metrics: hasSDKMetrics ? pipelineMetrics : undefined,
		};

		// Emit pipeline:complete event
		emit(eventHandler, { type: "pipeline:complete", result }, verbose);

		return result;
	} finally {
		// Always release lock, even on error
		await releaseLock(verbose);
	}
}
