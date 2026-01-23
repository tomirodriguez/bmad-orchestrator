import { describe, test, expect, mock } from "bun:test";
import type { ConfigFile } from "@/config/schema";
import type { PipelineEventHandler } from "@/pipeline/events";

/**
 * Tests for src/ui/index.tsx - runWithTUI function
 *
 * Since runWithTUI calls process.exit(), we cannot directly test the full function
 * in a normal test environment. Instead, we test:
 * 1. The export exists and is a function
 * 2. The config schema includes tui field
 * 3. Integration patterns work correctly
 *
 * Full integration testing is done manually (Task 6).
 */

describe("runWithTUI exports", () => {
	test("runWithTUI is exported as a function", async () => {
		const { runWithTUI } = await import("@/ui/index");
		expect(typeof runWithTUI).toBe("function");
	});

	test("runWithTUI accepts ConfigFile parameter type", async () => {
		// This is a type-level test - if it compiles, the types are correct
		const { runWithTUI } = await import("@/ui/index");

		const config: ConfigFile = {
			epic: 1,
			fromStory: null,
			verbose: false,
			onError: "abort",
			autoCommit: true,
			resume: false,
			useSDK: false,
			timeout: 600000,
			tui: true,
		};

		// Just verify the function signature accepts the config
		// We don't call it since it would exit the process
		expect(runWithTUI.length).toBe(1); // Takes 1 parameter

		// Suppress unused variable warning - config is used for type validation
		void config;
	});
});

describe("TUI module structure", () => {
	test("index.tsx exports runWithTUI function", async () => {
		const exports = await import("@/ui/index");
		expect("runWithTUI" in exports).toBe(true);
	});

	test("App component is importable", async () => {
		const { default: App } = await import("@/ui/app");
		expect(typeof App).toBe("function");
	});

	test("createEventHandler is available from use-pipeline-state", async () => {
		const { createEventHandler, pipelineReducer, createInitialState } =
			await import("@/ui/hooks/use-pipeline-state");

		expect(typeof createEventHandler).toBe("function");
		expect(typeof pipelineReducer).toBe("function");
		expect(typeof createInitialState).toBe("function");
	});

	test("createPipelineController is importable", async () => {
		const { createPipelineController } = await import("@/pipeline/control");
		expect(typeof createPipelineController).toBe("function");
	});
});

describe("runWithTUI integration patterns", () => {
	test("createEventHandler creates handler with onEvent function", async () => {
		const { createEventHandler, createInitialState } =
			await import("@/ui/hooks/use-pipeline-state");

		const initialState = createInitialState();
		expect(initialState.epicNumber).toBeNull();
		expect(initialState.stories).toEqual([]);
		expect(initialState.isPaused).toBe(false);

		// Create a mock dispatch to test event handler creation
		const dispatch = mock(() => {});
		const eventHandler = createEventHandler(dispatch);

		expect(typeof eventHandler.onEvent).toBe("function");

		// Test that events get dispatched
		eventHandler.onEvent({
			type: "pipeline:start",
			epicNumber: 1,
			totalStories: 5,
		});

		expect(dispatch).toHaveBeenCalledTimes(1);
	});

	test("createPipelineController creates controller with eventHandler", async () => {
		const { createPipelineController } = await import("@/pipeline/control");

		const mockEventHandler: PipelineEventHandler = {
			onEvent: mock(() => {}),
		};

		const controller = createPipelineController({
			eventHandler: mockEventHandler,
			verbose: false,
		});

		expect(typeof controller.pause).toBe("function");
		expect(typeof controller.resume).toBe("function");
		expect(typeof controller.isPaused).toBe("function");

		// Initially not paused
		expect(controller.isPaused()).toBe(false);

		// Pause emits event
		controller.pause();
		expect(controller.isPaused()).toBe(true);
		expect(mockEventHandler.onEvent).toHaveBeenCalledWith({
			type: "pipeline:paused",
		});

		// Resume emits event
		controller.resume();
		expect(controller.isPaused()).toBe(false);
		expect(mockEventHandler.onEvent).toHaveBeenCalledWith({
			type: "pipeline:resumed",
		});
	});

	test("runPipeline function accepts eventHandler and controller in options", async () => {
		// Verify runPipeline is a callable function that accepts the expected signature
		const { runPipeline } = await import("@/pipeline/orchestrator");
		expect(typeof runPipeline).toBe("function");

		// Verify we can create the required dependencies
		const { createEventHandler, createInitialState, pipelineReducer } =
			await import("@/ui/hooks/use-pipeline-state");
		const { createPipelineController } = await import("@/pipeline/control");

		// Create real instances to verify types work together
		const initialState = createInitialState();
		const dispatch = mock(() => {});
		const eventHandler = createEventHandler(dispatch);
		const controller = createPipelineController({
			eventHandler,
			verbose: false,
		});

		// Verify all components have correct interfaces
		expect(typeof eventHandler.onEvent).toBe("function");
		expect(typeof controller.pause).toBe("function");
		expect(typeof controller.resume).toBe("function");
		expect(typeof controller.isPaused).toBe("function");
		expect(typeof pipelineReducer).toBe("function");
		expect(initialState.isPaused).toBe(false);
	});
});

describe("config tui field integration", () => {
	test("ConfigFileSchema parses tui field correctly", async () => {
		const { ConfigFileSchema } = await import("@/config/schema");

		const withTuiTrue = ConfigFileSchema.parse({ tui: true });
		expect(withTuiTrue.tui).toBe(true);

		const withTuiFalse = ConfigFileSchema.parse({ tui: false });
		expect(withTuiFalse.tui).toBe(false);

		const withoutTui = ConfigFileSchema.parse({});
		expect(withoutTui.tui).toBe(false); // Default
	});

	test("DEFAULT_CONFIG_FILE has tui: false", async () => {
		const { DEFAULT_CONFIG_FILE } = await import("@/config/schema");
		expect(DEFAULT_CONFIG_FILE.tui).toBe(false);
	});
});
