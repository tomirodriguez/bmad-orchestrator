import { log } from "@/logger";
import type { Phase, PhaseMetrics, PipelineResult } from "./types";

/**
 * Epic metadata for TUI display in all-epics mode
 */
export interface EpicMetadata {
	/** Epic number (1-based) */
	epicNumber: number;
	/** Epic title */
	title: string;
	/** Total stories in this epic */
	storiesTotal: number;
	/** Completed stories in this epic */
	storiesCompleted: number;
}

/**
 * Events emitted by the pipeline orchestrator for TUI observation.
 * These events enable the TUI to track pipeline state without
 * modifying core orchestration logic.
 */
export type PipelineEvent =
	| {
			type: "pipeline:start";
			epicNumber: number | null;
			totalStories: number;
			/** Stories already completed before pipeline started */
			storiesCompleted?: number;
			/** Optional epic metadata for all-epics mode */
			epics?: EpicMetadata[];
	  }
	| { type: "story:start"; storyKey: string; phase: Phase }
	| { type: "story:phase-start"; storyKey: string; phase: Phase }
	| {
			type: "story:phase-complete";
			storyKey: string;
			phase: Phase;
			metrics?: PhaseMetrics;
	  }
	| { type: "story:complete"; storyKey: string }
	| { type: "story:error"; storyKey: string; error: string }
	| { type: "pipeline:complete"; result: PipelineResult }
	| { type: "pipeline:paused" }
	| { type: "pipeline:resumed" };

/**
 * Handler interface for receiving pipeline events.
 * Implement this interface to observe pipeline state changes.
 */
export interface PipelineEventHandler {
	onEvent: (event: PipelineEvent) => void;
}

/**
 * Safely emits an event to the handler if provided.
 * - No-op if handler is undefined (classic mode compatibility)
 * - Catches and logs any handler errors to prevent pipeline disruption
 *
 * @param handler - Optional event handler to receive the event
 * @param event - The pipeline event to emit
 * @param verbose - Enable verbose logging for debugging
 */
export function emit(
	handler: PipelineEventHandler | undefined,
	event: PipelineEvent,
	verbose: boolean = false,
): void {
	if (!handler) return;

	try {
		handler.onEvent(event);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		log.warn(`Event handler error for ${event.type}: ${message}`);
		if (verbose) {
			log.debug(`Event handler error details: ${JSON.stringify(event)}`, verbose);
		}
	}
}
