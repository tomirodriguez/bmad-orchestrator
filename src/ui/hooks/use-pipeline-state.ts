import { useReducer, useCallback } from "react";
import type { PipelineEvent, PipelineEventHandler } from "@/pipeline/events";
import type { Phase, PhaseMetrics } from "@/pipeline/types";

/**
 * Represents the display state of a single story in the TUI
 */
export interface StoryState {
	/** Story key (e.g., "2-1-setup-auth") */
	key: string;
	/** Story title for display */
	title: string;
	/** Current status for color/symbol mapping */
	status: string;
	/** Current phase if story is active */
	currentPhase?: Phase;
}

/**
 * Complete pipeline state for TUI rendering
 */
export interface PipelineState {
	/** Current epic number (null for all-epics mode) */
	epicNumber: number | null;
	/** List of stories being tracked */
	stories: StoryState[];
	/** Number of stories completed */
	storiesCompleted: number;
	/** Total number of stories to process */
	totalStories: number;
	/** Currently active story key */
	currentStoryKey: string | null;
	/** Current phase being executed */
	currentPhase: Phase | null;
	/** Whether pipeline is paused */
	isPaused: boolean;
	/** Total cost in USD across all phases */
	totalCostUsd: number;
	/** Total duration in milliseconds */
	durationMs: number;
}

/**
 * Actions that can be dispatched to update pipeline state
 */
export type PipelineStateAction =
	| { type: "PIPELINE_START"; epicNumber: number | null; totalStories: number }
	| { type: "STORY_START"; storyKey: string; phase: Phase }
	| {
			type: "STORY_PHASE_COMPLETE";
			storyKey: string;
			phase: Phase;
			metrics?: PhaseMetrics;
	  }
	| { type: "STORY_COMPLETE"; storyKey: string }
	| { type: "STORY_ERROR"; storyKey: string; error: string }
	| { type: "PIPELINE_COMPLETE" }
	| { type: "PIPELINE_PAUSED" }
	| { type: "PIPELINE_RESUMED" };

/**
 * Creates the initial state for the pipeline
 */
export function createInitialState(): PipelineState {
	return {
		epicNumber: null,
		stories: [],
		storiesCompleted: 0,
		totalStories: 0,
		currentStoryKey: null,
		currentPhase: null,
		isPaused: false,
		totalCostUsd: 0,
		durationMs: 0,
	};
}

/**
 * Pure reducer function for pipeline state updates
 */
export function pipelineReducer(
	state: PipelineState,
	action: PipelineStateAction,
): PipelineState {
	switch (action.type) {
		case "PIPELINE_START":
			return {
				...state,
				epicNumber: action.epicNumber,
				totalStories: action.totalStories,
			};

		case "STORY_START": {
			const existingIndex = state.stories.findIndex(
				(s) => s.key === action.storyKey,
			);

			if (existingIndex >= 0) {
				// Update existing story
				const updatedStories = state.stories.map((story, index) =>
					index === existingIndex
						? {
								...story,
								status: "in-progress",
								currentPhase: action.phase,
							}
						: story,
				);
				return {
					...state,
					stories: updatedStories,
					currentStoryKey: action.storyKey,
					currentPhase: action.phase,
				};
			}

			// Add new story
			const newStory: StoryState = {
				key: action.storyKey,
				title: action.storyKey, // Use key as title if not provided
				status: "in-progress",
				currentPhase: action.phase,
			};

			return {
				...state,
				stories: [...state.stories, newStory],
				currentStoryKey: action.storyKey,
				currentPhase: action.phase,
			};
		}

		case "STORY_PHASE_COMPLETE": {
			const updatedStories = state.stories.map((story) =>
				story.key === action.storyKey
					? { ...story, currentPhase: action.phase }
					: story,
			);

			// Accumulate metrics if provided
			const newCost = state.totalCostUsd + (action.metrics?.costUsd ?? 0);
			const newDuration = state.durationMs + (action.metrics?.durationMs ?? 0);

			return {
				...state,
				stories: updatedStories,
				totalCostUsd: newCost,
				durationMs: newDuration,
			};
		}

		case "STORY_COMPLETE": {
			const updatedStories = state.stories.map((story) =>
				story.key === action.storyKey
					? { ...story, status: "done", currentPhase: undefined }
					: story,
			);

			return {
				...state,
				stories: updatedStories,
				storiesCompleted: state.storiesCompleted + 1,
				currentStoryKey: null,
				currentPhase: null,
			};
		}

		case "STORY_ERROR": {
			const updatedStories = state.stories.map((story) =>
				story.key === action.storyKey
					? { ...story, status: "error", currentPhase: undefined }
					: story,
			);

			return {
				...state,
				stories: updatedStories,
				currentStoryKey: null,
				currentPhase: null,
			};
		}

		case "PIPELINE_PAUSED":
			return { ...state, isPaused: true };

		case "PIPELINE_RESUMED":
			return { ...state, isPaused: false };

		case "PIPELINE_COMPLETE":
			// Preserve final state on completion
			return state;

		default:
			return state;
	}
}

/**
 * Maps a pipeline event to a state action
 */
export function mapEventToAction(event: PipelineEvent): PipelineStateAction {
	switch (event.type) {
		case "pipeline:start":
			return {
				type: "PIPELINE_START",
				epicNumber: event.epicNumber,
				totalStories: event.totalStories,
			};

		case "story:start":
			return {
				type: "STORY_START",
				storyKey: event.storyKey,
				phase: event.phase,
			};

		case "story:phase-complete":
			return {
				type: "STORY_PHASE_COMPLETE",
				storyKey: event.storyKey,
				phase: event.phase,
				metrics: event.metrics,
			};

		case "story:complete":
			return {
				type: "STORY_COMPLETE",
				storyKey: event.storyKey,
			};

		case "story:error":
			return {
				type: "STORY_ERROR",
				storyKey: event.storyKey,
				error: event.error,
			};

		case "pipeline:complete":
			return { type: "PIPELINE_COMPLETE" };

		case "pipeline:paused":
			return { type: "PIPELINE_PAUSED" };

		case "pipeline:resumed":
			return { type: "PIPELINE_RESUMED" };
	}
}

/**
 * Hook for managing pipeline state in TUI components.
 *
 * Returns the current state and an event handler that can be passed
 * to the pipeline orchestrator to receive updates.
 *
 * @example
 * ```tsx
 * function TUIApp() {
 *   const { state, eventHandler } = usePipelineState();
 *
 *   // Pass eventHandler to orchestrator
 *   // Use state to render dashboard
 *   return <Dashboard state={state} />;
 * }
 * ```
 */
export function usePipelineState(): {
	state: PipelineState;
	eventHandler: PipelineEventHandler;
} {
	const [state, dispatch] = useReducer(pipelineReducer, createInitialState());

	const eventHandler: PipelineEventHandler = {
		onEvent: useCallback((event: PipelineEvent) => {
			const action = mapEventToAction(event);
			dispatch(action);
		}, []),
	};

	return { state, eventHandler };
}

/**
 * Factory function for creating an event handler that dispatches to a reducer.
 * Useful for testing or for non-hook contexts.
 *
 * @param dispatch - Dispatch function from useReducer
 * @returns PipelineEventHandler that dispatches actions
 */
export function createEventHandler(
	dispatch: React.Dispatch<PipelineStateAction>,
): PipelineEventHandler {
	return {
		onEvent: (event: PipelineEvent) => {
			const action = mapEventToAction(event);
			dispatch(action);
		},
	};
}
