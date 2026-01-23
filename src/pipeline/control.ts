import { emit } from "./events";
import type { PipelineEventHandler } from "./events";

/**
 * Controller interface for pausing/resuming pipeline execution.
 * Used by TUI to allow user interaction without losing progress.
 */
export interface PipelineController {
	/**
	 * Pauses pipeline execution.
	 * The pipeline will stop after the current phase completes.
	 * Safe to call multiple times - no-op if already paused.
	 */
	pause: () => void;

	/**
	 * Resumes pipeline execution.
	 * Safe to call multiple times - no-op if not paused.
	 */
	resume: () => void;

	/**
	 * Returns current pause state.
	 */
	isPaused: () => boolean;
}

/**
 * Options for creating a PipelineController
 */
export interface PipelineControllerOptions {
	/**
	 * Event handler to receive pause/resume events.
	 * Optional - classic mode works without events.
	 */
	eventHandler?: PipelineEventHandler;

	/**
	 * Enable verbose logging for debugging.
	 */
	verbose?: boolean;
}

/**
 * Creates a new PipelineController instance with pause/resume capabilities.
 *
 * Events emitted:
 * - pipeline:paused - when pause() is called (if not already paused)
 * - pipeline:resumed - when resume() is called (if was paused)
 *
 * @param options - Configuration options
 * @returns PipelineController instance
 *
 * @example
 * ```typescript
 * const controller = createPipelineController({
 *   eventHandler: { onEvent: (e) => console.log(e.type) }
 * });
 *
 * controller.pause();  // Emits pipeline:paused
 * controller.resume(); // Emits pipeline:resumed
 * ```
 */
export function createPipelineController(
	options: PipelineControllerOptions = {},
): PipelineController {
	const { eventHandler, verbose = false } = options;
	let paused = false;

	return {
		pause: () => {
			if (paused) return; // Already paused, no-op
			paused = true;
			emit(eventHandler, { type: "pipeline:paused" }, verbose);
		},

		resume: () => {
			if (!paused) return; // Not paused, no-op
			paused = false;
			emit(eventHandler, { type: "pipeline:resumed" }, verbose);
		},

		isPaused: () => paused,
	};
}
