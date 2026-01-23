import { describe, test, expect, mock } from "bun:test";
import {
	createInitialState,
	pipelineReducer,
	mapEventToAction,
	createEventHandler,
	type PipelineState,
	type PipelineStateAction,
} from "@/ui/hooks/use-pipeline-state";
import type { PipelineEvent } from "@/pipeline/events";

describe("use-pipeline-state", () => {
	describe("createInitialState", () => {
		test("returns correct initial state", () => {
			const state = createInitialState();

			expect(state.epicNumber).toBeNull();
			expect(state.stories).toEqual([]);
			expect(state.storiesCompleted).toBe(0);
			expect(state.totalStories).toBe(0);
			expect(state.currentStoryKey).toBeNull();
			expect(state.currentPhase).toBeNull();
			expect(state.isPaused).toBe(false);
			expect(state.totalCostUsd).toBe(0);
			expect(state.durationMs).toBe(0);
			expect(state.epics).toEqual([]);
		});
	});

	describe("pipelineReducer", () => {
		const initialState = createInitialState();

		test("PIPELINE_START updates epicNumber and totalStories", () => {
			const action: PipelineStateAction = {
				type: "PIPELINE_START",
				epicNumber: 2,
				totalStories: 5,
			};

			const newState = pipelineReducer(initialState, action);

			expect(newState.epicNumber).toBe(2);
			expect(newState.totalStories).toBe(5);
			expect(newState.stories).toEqual([]);
		});

		test("PIPELINE_START handles null epicNumber (all-epics mode)", () => {
			const action: PipelineStateAction = {
				type: "PIPELINE_START",
				epicNumber: null,
				totalStories: 10,
			};

			const newState = pipelineReducer(initialState, action);

			expect(newState.epicNumber).toBeNull();
			expect(newState.totalStories).toBe(10);
		});

		test("STORY_START updates currentStoryKey, currentPhase, and adds story", () => {
			const action: PipelineStateAction = {
				type: "STORY_START",
				storyKey: "2-1-setup-auth",
				phase: "create-story",
			};

			const newState = pipelineReducer(initialState, action);

			expect(newState.currentStoryKey).toBe("2-1-setup-auth");
			expect(newState.currentPhase).toBe("create-story");
			expect(newState.stories).toHaveLength(1);
			expect(newState.stories[0]).toEqual({
				key: "2-1-setup-auth",
				title: "2-1-setup-auth",
				status: "in-progress",
				currentPhase: "create-story",
			});
		});

		test("STORY_START updates existing story status", () => {
			const stateWithStory: PipelineState = {
				...initialState,
				stories: [
					{ key: "2-1-setup-auth", title: "Setup Auth", status: "ready-for-dev" },
				],
			};

			const action: PipelineStateAction = {
				type: "STORY_START",
				storyKey: "2-1-setup-auth",
				phase: "dev-story",
			};

			const newState = pipelineReducer(stateWithStory, action);

			expect(newState.stories).toHaveLength(1);
			expect(newState.stories[0]?.status).toBe("in-progress");
			expect(newState.stories[0]?.currentPhase).toBe("dev-story");
		});

		test("STORY_PHASE_COMPLETE updates phase and accumulates metrics", () => {
			const stateInProgress: PipelineState = {
				...initialState,
				currentStoryKey: "2-1-setup-auth",
				currentPhase: "dev-story",
				stories: [
					{
						key: "2-1-setup-auth",
						title: "Setup Auth",
						status: "in-progress",
						currentPhase: "dev-story",
					},
				],
			};

			const action: PipelineStateAction = {
				type: "STORY_PHASE_COMPLETE",
				storyKey: "2-1-setup-auth",
				phase: "dev-story",
				metrics: {
					phase: "dev-story",
					costUsd: 0.0123,
					tokensInput: 1000,
					tokensOutput: 500,
					toolCalls: 10,
					durationMs: 30000,
				},
			};

			const newState = pipelineReducer(stateInProgress, action);

			expect(newState.totalCostUsd).toBe(0.0123);
			expect(newState.durationMs).toBe(30000);
		});

		test("STORY_COMPLETE increments storiesCompleted and updates story status", () => {
			const stateWithStory: PipelineState = {
				...initialState,
				stories: [
					{
						key: "2-1-setup-auth",
						title: "Setup Auth",
						status: "in-progress",
						currentPhase: "code-review",
					},
				],
				currentStoryKey: "2-1-setup-auth",
				storiesCompleted: 0,
			};

			const action: PipelineStateAction = {
				type: "STORY_COMPLETE",
				storyKey: "2-1-setup-auth",
			};

			const newState = pipelineReducer(stateWithStory, action);

			expect(newState.storiesCompleted).toBe(1);
			expect(newState.stories[0]?.status).toBe("done");
			expect(newState.currentStoryKey).toBeNull();
			expect(newState.currentPhase).toBeNull();
		});

		test("STORY_ERROR updates story status to error", () => {
			const stateWithStory: PipelineState = {
				...initialState,
				stories: [
					{
						key: "2-1-setup-auth",
						title: "Setup Auth",
						status: "in-progress",
					},
				],
				currentStoryKey: "2-1-setup-auth",
			};

			const action: PipelineStateAction = {
				type: "STORY_ERROR",
				storyKey: "2-1-setup-auth",
				error: "Phase timeout",
			};

			const newState = pipelineReducer(stateWithStory, action);

			expect(newState.stories[0]?.status).toBe("error");
			expect(newState.currentStoryKey).toBeNull();
			expect(newState.currentPhase).toBeNull();
		});

		test("PIPELINE_PAUSED sets isPaused to true", () => {
			const action: PipelineStateAction = { type: "PIPELINE_PAUSED" };

			const newState = pipelineReducer(initialState, action);

			expect(newState.isPaused).toBe(true);
		});

		test("PIPELINE_RESUMED sets isPaused to false", () => {
			const pausedState: PipelineState = { ...initialState, isPaused: true };
			const action: PipelineStateAction = { type: "PIPELINE_RESUMED" };

			const newState = pipelineReducer(pausedState, action);

			expect(newState.isPaused).toBe(false);
		});

		test("PIPELINE_COMPLETE preserves final state", () => {
			const stateWithData: PipelineState = {
				...initialState,
				storiesCompleted: 3,
				totalStories: 3,
				totalCostUsd: 0.15,
				durationMs: 120000,
			};

			const action: PipelineStateAction = { type: "PIPELINE_COMPLETE" };

			const newState = pipelineReducer(stateWithData, action);

			// State should be preserved on completion
			expect(newState.storiesCompleted).toBe(3);
			expect(newState.totalCostUsd).toBe(0.15);
		});

		test("PIPELINE_START with epics sets epics array", () => {
			const action: PipelineStateAction = {
				type: "PIPELINE_START",
				epicNumber: null,
				totalStories: 10,
				epics: [
					{ epicNumber: 1, title: "Epic 1", storiesTotal: 4, storiesCompleted: 4 },
					{ epicNumber: 2, title: "Epic 2", storiesTotal: 6, storiesCompleted: 2 },
				],
			};

			const newState = pipelineReducer(initialState, action);

			expect(newState.epics).toHaveLength(2);
			expect(newState.epics[0]).toEqual({
				epicNumber: 1,
				title: "Epic 1",
				storiesTotal: 4,
				storiesCompleted: 4,
			});
		});

		test("STORY_START derives epics from stories", () => {
			const action: PipelineStateAction = {
				type: "STORY_START",
				storyKey: "2-1-auth",
				phase: "dev-story",
			};

			const newState = pipelineReducer(initialState, action);

			expect(newState.epics).toHaveLength(1);
			expect(newState.epics[0]?.epicNumber).toBe(2);
		});

		test("STORY_COMPLETE updates epic completion count", () => {
			const stateWithStories: PipelineState = {
				...initialState,
				stories: [
					{ key: "2-1-auth", title: "Auth", status: "in-progress", currentPhase: "code-review" },
					{ key: "2-2-login", title: "Login", status: "done" },
				],
				currentStoryKey: "2-1-auth",
				epics: [{ epicNumber: 2, title: "Epic 2", storiesTotal: 2, storiesCompleted: 1 }],
			};

			const action: PipelineStateAction = {
				type: "STORY_COMPLETE",
				storyKey: "2-1-auth",
			};

			const newState = pipelineReducer(stateWithStories, action);

			expect(newState.epics[0]?.storiesCompleted).toBe(2);
		});

		test("epics are derived from multiple stories across epics", () => {
			let state = initialState;

			// Add stories from epic 1
			state = pipelineReducer(state, { type: "STORY_START", storyKey: "1-1-setup", phase: "dev-story" });
			state = pipelineReducer(state, { type: "STORY_COMPLETE", storyKey: "1-1-setup" });

			// Add stories from epic 2
			state = pipelineReducer(state, { type: "STORY_START", storyKey: "2-1-auth", phase: "dev-story" });

			expect(state.epics).toHaveLength(2);

			// Explicitly verify each epic exists before checking properties
			const epic1 = state.epics.find(e => e.epicNumber === 1);
			const epic2 = state.epics.find(e => e.epicNumber === 2);

			expect(epic1).toBeDefined();
			expect(epic2).toBeDefined();
			expect(epic1?.storiesCompleted).toBe(1);
			expect(epic2?.storiesCompleted).toBe(0);
		});

		test("handles invalid story key format gracefully", () => {
			const action: PipelineStateAction = {
				type: "STORY_START",
				storyKey: "invalid-format",
				phase: "dev-story",
			};

			const newState = pipelineReducer(initialState, action);

			// Story should be added but no epic derived (since key doesn't match pattern)
			expect(newState.stories).toHaveLength(1);
			expect(newState.epics).toHaveLength(0);
		});
	});

	describe("mapEventToAction", () => {
		test("maps pipeline:start event to PIPELINE_START action", () => {
			const event: PipelineEvent = {
				type: "pipeline:start",
				epicNumber: 3,
				totalStories: 4,
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({
				type: "PIPELINE_START",
				epicNumber: 3,
				totalStories: 4,
				epics: undefined,
			});
		});

		test("maps pipeline:start event with epics", () => {
			const event: PipelineEvent = {
				type: "pipeline:start",
				epicNumber: null,
				totalStories: 10,
				epics: [
					{ epicNumber: 1, title: "Setup", storiesTotal: 4, storiesCompleted: 4 },
					{ epicNumber: 2, title: "Auth", storiesTotal: 6, storiesCompleted: 2 },
				],
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({
				type: "PIPELINE_START",
				epicNumber: null,
				totalStories: 10,
				epics: event.epics,
			});
		});

		test("maps story:start event to STORY_START action", () => {
			const event: PipelineEvent = {
				type: "story:start",
				storyKey: "3-1-feature",
				phase: "create-story",
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({
				type: "STORY_START",
				storyKey: "3-1-feature",
				phase: "create-story",
			});
		});

		test("maps story:phase-complete event to STORY_PHASE_COMPLETE action", () => {
			const event: PipelineEvent = {
				type: "story:phase-complete",
				storyKey: "3-1-feature",
				phase: "dev-story",
				metrics: {
					phase: "dev-story",
					costUsd: 0.05,
					tokensInput: 2000,
					tokensOutput: 1000,
					toolCalls: 15,
					durationMs: 45000,
				},
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({
				type: "STORY_PHASE_COMPLETE",
				storyKey: "3-1-feature",
				phase: "dev-story",
				metrics: event.metrics,
			});
		});

		test("maps story:complete event to STORY_COMPLETE action", () => {
			const event: PipelineEvent = {
				type: "story:complete",
				storyKey: "3-1-feature",
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({
				type: "STORY_COMPLETE",
				storyKey: "3-1-feature",
			});
		});

		test("maps story:error event to STORY_ERROR action", () => {
			const event: PipelineEvent = {
				type: "story:error",
				storyKey: "3-1-feature",
				error: "Timeout exceeded",
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({
				type: "STORY_ERROR",
				storyKey: "3-1-feature",
				error: "Timeout exceeded",
			});
		});

		test("maps pipeline:complete event to PIPELINE_COMPLETE action", () => {
			const event: PipelineEvent = {
				type: "pipeline:complete",
				result: {
					storiesProcessed: 3,
					success: true,
					errors: [],
					durationMs: 120000,
				},
			};

			const action = mapEventToAction(event);

			expect(action).toEqual({ type: "PIPELINE_COMPLETE" });
		});

		test("maps pipeline:paused event to PIPELINE_PAUSED action", () => {
			const event: PipelineEvent = { type: "pipeline:paused" };

			const action = mapEventToAction(event);

			expect(action).toEqual({ type: "PIPELINE_PAUSED" });
		});

		test("maps pipeline:resumed event to PIPELINE_RESUMED action", () => {
			const event: PipelineEvent = { type: "pipeline:resumed" };

			const action = mapEventToAction(event);

			expect(action).toEqual({ type: "PIPELINE_RESUMED" });
		});
	});

	describe("createEventHandler", () => {
		test("creates event handler that dispatches actions", () => {
			const mockDispatch = mock(() => {});

			const handler = createEventHandler(mockDispatch);

			const event: PipelineEvent = {
				type: "pipeline:start",
				epicNumber: 1,
				totalStories: 3,
			};

			handler.onEvent(event);

			expect(mockDispatch).toHaveBeenCalledTimes(1);
			expect(mockDispatch).toHaveBeenCalledWith({
				type: "PIPELINE_START",
				epicNumber: 1,
				totalStories: 3,
				epics: undefined,
			});
		});

		test("handler dispatches correct action for each event type", () => {
			const mockDispatch = mock(() => {});
			const handler = createEventHandler(mockDispatch);

			// Test multiple event types
			handler.onEvent({ type: "pipeline:paused" });
			handler.onEvent({ type: "pipeline:resumed" });

			expect(mockDispatch).toHaveBeenCalledTimes(2);
			expect(mockDispatch).toHaveBeenNthCalledWith(1, { type: "PIPELINE_PAUSED" });
			expect(mockDispatch).toHaveBeenNthCalledWith(2, { type: "PIPELINE_RESUMED" });
		});

		test("handler returns PipelineEventHandler interface", () => {
			const mockDispatch = mock(() => {});
			const handler = createEventHandler(mockDispatch);

			expect(typeof handler.onEvent).toBe("function");
		});
	});
});
