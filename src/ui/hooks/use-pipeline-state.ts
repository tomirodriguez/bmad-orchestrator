import { useReducer, useCallback, useEffect } from "react";
import type {
	PipelineEvent,
	PipelineEventHandler,
	EpicMetadata,
} from "@/pipeline/events";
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
 * Represents progress for a single epic in all-epics view
 */
export interface EpicState {
	/** Epic number (1-based) */
	epicNumber: number;
	/** Epic title derived from first story or "Epic {n}" */
	title: string;
	/** Total stories in this epic */
	storiesTotal: number;
	/** Completed stories in this epic */
	storiesCompleted: number;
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
	/** Total duration in milliseconds (accumulated from phase metrics) */
	durationMs: number;
	/** Epic progress data for all-epics mode */
	epics: EpicState[];
	/** Pipeline start timestamp for real-time duration tracking (null when not running) */
	startedAt: number | null;
	/** Whether the pipeline has completed */
	isComplete: boolean;
	/** Current elapsed time in milliseconds (for real-time display) */
	elapsedMs: number;
}

/**
 * Actions that can be dispatched to update pipeline state
 */
export type PipelineStateAction =
	| {
			type: "PIPELINE_START";
			epicNumber: number | null;
			totalStories: number;
			storiesCompleted?: number;
			epics?: EpicMetadata[];
	  }
	| { type: "STORY_START"; storyKey: string; phase: Phase }
	| { type: "STORY_PHASE_START"; storyKey: string; phase: Phase }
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
	| { type: "PIPELINE_RESUMED" }
	| { type: "TICK"; now: number };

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
		epics: [],
		startedAt: null,
		isComplete: false,
		elapsedMs: 0,
	};
}

/**
 * Derives epic progress data from the current stories list.
 * Groups stories by epic number and calculates completion stats.
 *
 * Note: This is intentionally similar to getEpicMetadata in story-selector.ts
 * but works with TUI StoryState[] instead of SprintStatus YAML data.
 * The TUI needs to derive epic progress from its local state representation.
 */
function deriveEpicsFromStories(stories: StoryState[]): EpicState[] {
	const epicMap = new Map<
		number,
		{ total: number; completed: number; title: string }
	>();

	for (const story of stories) {
		const firstPart = story.key.split("-")[0] ?? "";
		const epicNum = Number.parseInt(firstPart, 10);
		if (Number.isNaN(epicNum)) continue;

		const existing = epicMap.get(epicNum) ?? {
			total: 0,
			completed: 0,
			title: `Epic ${epicNum}`,
		};
		existing.total += 1;
		if (story.status === "done") existing.completed += 1;
		epicMap.set(epicNum, existing);
	}

	return Array.from(epicMap.entries())
		.sort(([a], [b]) => a - b)
		.map(([epicNumber, data]) => ({
			epicNumber,
			title: data.title,
			storiesTotal: data.total,
			storiesCompleted: data.completed,
		}));
}

/**
 * Pure reducer function for pipeline state updates
 */
export function pipelineReducer(
	state: PipelineState,
	action: PipelineStateAction,
): PipelineState {
	switch (action.type) {
		case "PIPELINE_START": {
			// Use provided epics if available, otherwise keep existing
			const epics: EpicState[] = action.epics
				? action.epics.map((e) => ({
						epicNumber: e.epicNumber,
						title: e.title,
						storiesTotal: e.storiesTotal,
						storiesCompleted: e.storiesCompleted,
					}))
				: state.epics;

			return {
				...state,
				epicNumber: action.epicNumber,
				totalStories: action.totalStories,
				storiesCompleted: action.storiesCompleted ?? 0,
				epics,
				startedAt: Date.now(),
				isComplete: false,
				elapsedMs: 0,
			};
		}

		case "TICK": {
			// Only tick if pipeline is running and not complete
			if (state.startedAt === null || state.isComplete) {
				return state;
			}
			return {
				...state,
				elapsedMs: action.now - state.startedAt,
			};
		}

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
					epics: deriveEpicsFromStories(updatedStories),
				};
			}

			// Add new story
			const newStory: StoryState = {
				key: action.storyKey,
				title: action.storyKey, // Use key as title if not provided
				status: "in-progress",
				currentPhase: action.phase,
			};

			const updatedStories = [...state.stories, newStory];
			return {
				...state,
				stories: updatedStories,
				currentStoryKey: action.storyKey,
				currentPhase: action.phase,
				epics: deriveEpicsFromStories(updatedStories),
			};
		}

		case "STORY_PHASE_START": {
			// Update current phase when a new phase starts
			const updatedStories = state.stories.map((story) =>
				story.key === action.storyKey
					? { ...story, currentPhase: action.phase }
					: story,
			);

			return {
				...state,
				stories: updatedStories,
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
				epics: deriveEpicsFromStories(updatedStories),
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
				epics: deriveEpicsFromStories(updatedStories),
			};
		}

		case "PIPELINE_PAUSED":
			return { ...state, isPaused: true };

		case "PIPELINE_RESUMED":
			return { ...state, isPaused: false };

		case "PIPELINE_COMPLETE": {
			// Preserve final state and mark as complete, capture final elapsed time
			const finalElapsed =
				state.startedAt !== null ? Date.now() - state.startedAt : state.elapsedMs;
			return {
				...state,
				isComplete: true,
				elapsedMs: finalElapsed,
			};
		}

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
				storiesCompleted: event.storiesCompleted,
				epics: event.epics,
			};

		case "story:start":
			return {
				type: "STORY_START",
				storyKey: event.storyKey,
				phase: event.phase,
			};

		case "story:phase-start":
			return {
				type: "STORY_PHASE_START",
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
/**
 * Interval for duration timer updates (milliseconds)
 */
const TICK_INTERVAL_MS = 1000;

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

	// Timer effect for real-time duration updates
	useEffect(() => {
		// Only run timer when pipeline is active (started and not complete)
		if (state.startedAt === null || state.isComplete) {
			return;
		}

		const intervalId = setInterval(() => {
			dispatch({ type: "TICK", now: Date.now() });
		}, TICK_INTERVAL_MS);

		return () => {
			clearInterval(intervalId);
		};
	}, [state.startedAt, state.isComplete]);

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
