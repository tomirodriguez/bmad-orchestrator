import { describe, test, expect, beforeEach } from "bun:test";
import {
	createPipelineController,
	type PipelineController,
	type PipelineControllerOptions,
} from "@/pipeline/control";
import type { PipelineEventHandler, PipelineEvent } from "@/pipeline/events";

describe("PipelineController", () => {
	describe("initial state", () => {
		test("isPaused returns false initially", () => {
			const controller = createPipelineController();
			expect(controller.isPaused()).toBe(false);
		});
	});

	describe("pause()", () => {
		test("sets isPaused to true", () => {
			const controller = createPipelineController();
			controller.pause();
			expect(controller.isPaused()).toBe(true);
		});

		test("emits pipeline:paused event when pausing", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({ eventHandler: handler });

			controller.pause();

			expect(events).toHaveLength(1);
			expect(events[0]).toEqual({ type: "pipeline:paused" });
		});

		test("is idempotent - second pause does not change state", () => {
			const controller = createPipelineController();
			controller.pause();
			controller.pause();
			expect(controller.isPaused()).toBe(true);
		});

		test("is idempotent - second pause does not emit second event", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({ eventHandler: handler });

			controller.pause();
			controller.pause();

			expect(events).toHaveLength(1);
		});

		test("does not emit event when no handler provided", () => {
			// Should not throw
			const controller = createPipelineController();
			expect(() => controller.pause()).not.toThrow();
			expect(controller.isPaused()).toBe(true);
		});
	});

	describe("resume()", () => {
		test("sets isPaused to false", () => {
			const controller = createPipelineController();
			controller.pause();
			controller.resume();
			expect(controller.isPaused()).toBe(false);
		});

		test("emits pipeline:resumed event when resuming", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({ eventHandler: handler });

			controller.pause();
			events.length = 0; // Clear paused event
			controller.resume();

			expect(events).toHaveLength(1);
			expect(events[0]).toEqual({ type: "pipeline:resumed" });
		});

		test("is no-op when already not paused (initial state)", () => {
			const controller = createPipelineController();
			controller.resume();
			expect(controller.isPaused()).toBe(false);
		});

		test("is no-op when already not paused - does not emit event", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({ eventHandler: handler });

			// Call resume when not paused - should not emit
			controller.resume();

			expect(events).toHaveLength(0);
		});

		test("is idempotent - second resume after unpausing does not emit", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({ eventHandler: handler });

			controller.pause();
			controller.resume();
			events.length = 0; // Clear previous events
			controller.resume();

			expect(events).toHaveLength(0);
		});

		test("does not emit event when no handler provided", () => {
			const controller = createPipelineController();
			controller.pause();
			expect(() => controller.resume()).not.toThrow();
			expect(controller.isPaused()).toBe(false);
		});
	});

	describe("state transitions", () => {
		test("pause → resume → pause cycle works correctly", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({ eventHandler: handler });

			// Initial: not paused
			expect(controller.isPaused()).toBe(false);

			// Pause
			controller.pause();
			expect(controller.isPaused()).toBe(true);

			// Resume
			controller.resume();
			expect(controller.isPaused()).toBe(false);

			// Pause again
			controller.pause();
			expect(controller.isPaused()).toBe(true);

			// Verify events
			expect(events).toHaveLength(3);
			expect(events[0]).toEqual({ type: "pipeline:paused" });
			expect(events[1]).toEqual({ type: "pipeline:resumed" });
			expect(events[2]).toEqual({ type: "pipeline:paused" });
		});

		test("multiple controllers have independent state", () => {
			const controller1 = createPipelineController();
			const controller2 = createPipelineController();

			controller1.pause();

			expect(controller1.isPaused()).toBe(true);
			expect(controller2.isPaused()).toBe(false);
		});
	});

	describe("verbose mode", () => {
		test("verbose option can be passed without affecting behavior", () => {
			const events: PipelineEvent[] = [];
			const handler: PipelineEventHandler = {
				onEvent: (event) => events.push(event),
			};
			const controller = createPipelineController({
				eventHandler: handler,
				verbose: true,
			});

			controller.pause();
			controller.resume();

			expect(events).toHaveLength(2);
			expect(events[0]).toEqual({ type: "pipeline:paused" });
			expect(events[1]).toEqual({ type: "pipeline:resumed" });
		});
	});

	describe("error handling", () => {
		test("continues working if event handler throws", () => {
			const handler: PipelineEventHandler = {
				onEvent: () => {
					throw new Error("Handler error");
				},
			};
			const controller = createPipelineController({ eventHandler: handler });

			// Should not throw
			expect(() => controller.pause()).not.toThrow();
			expect(controller.isPaused()).toBe(true);

			expect(() => controller.resume()).not.toThrow();
			expect(controller.isPaused()).toBe(false);
		});
	});
});
