import { describe, expect, mock, test, beforeEach, afterEach, spyOn } from "bun:test";
import { emit, type PipelineEvent, type PipelineEventHandler } from "@/pipeline/events";
import { log } from "@/logger";

describe("PipelineEvent types", () => {
	test("pipeline:start event has required fields", () => {
		const event: PipelineEvent = {
			type: "pipeline:start",
			epicNumber: 1,
			totalStories: 5,
		};

		expect(event.type).toBe("pipeline:start");
		expect(event.epicNumber).toBe(1);
		expect(event.totalStories).toBe(5);
	});

	test("pipeline:start event allows null epicNumber", () => {
		const event: PipelineEvent = {
			type: "pipeline:start",
			epicNumber: null,
			totalStories: 10,
		};

		expect(event.epicNumber).toBeNull();
	});

	test("story:start event has required fields", () => {
		const event: PipelineEvent = {
			type: "story:start",
			storyKey: "1-2-user-auth",
			phase: "create-story",
		};

		expect(event.type).toBe("story:start");
		expect(event.storyKey).toBe("1-2-user-auth");
		expect(event.phase).toBe("create-story");
	});

	test("story:phase-complete event has required fields", () => {
		const event: PipelineEvent = {
			type: "story:phase-complete",
			storyKey: "1-2-user-auth",
			phase: "dev-story",
		};

		expect(event.type).toBe("story:phase-complete");
		expect(event.storyKey).toBe("1-2-user-auth");
		expect(event.phase).toBe("dev-story");
	});

	test("story:phase-complete event allows optional metrics", () => {
		const event: PipelineEvent = {
			type: "story:phase-complete",
			storyKey: "1-2-user-auth",
			phase: "dev-story",
			metrics: {
				phase: "dev-story",
				sessionId: "session-123",
				costUsd: 0.05,
				tokensInput: 1000,
				tokensOutput: 500,
				toolCalls: 10,
				durationMs: 5000,
			},
		};

		expect(event.metrics?.costUsd).toBe(0.05);
		expect(event.metrics?.tokensInput).toBe(1000);
	});

	test("story:complete event has required fields", () => {
		const event: PipelineEvent = {
			type: "story:complete",
			storyKey: "1-2-user-auth",
		};

		expect(event.type).toBe("story:complete");
		expect(event.storyKey).toBe("1-2-user-auth");
	});

	test("story:error event has required fields", () => {
		const event: PipelineEvent = {
			type: "story:error",
			storyKey: "1-2-user-auth",
			error: "Phase timeout",
		};

		expect(event.type).toBe("story:error");
		expect(event.storyKey).toBe("1-2-user-auth");
		expect(event.error).toBe("Phase timeout");
	});

	test("pipeline:complete event has required fields", () => {
		const event: PipelineEvent = {
			type: "pipeline:complete",
			result: {
				storiesProcessed: 5,
				success: true,
				errors: [],
				durationMs: 60000,
				epicComplete: true,
			},
		};

		expect(event.type).toBe("pipeline:complete");
		expect(event.result.storiesProcessed).toBe(5);
		expect(event.result.success).toBe(true);
	});

	test("pipeline:paused event exists", () => {
		const event: PipelineEvent = { type: "pipeline:paused" };
		expect(event.type).toBe("pipeline:paused");
	});

	test("pipeline:resumed event exists", () => {
		const event: PipelineEvent = { type: "pipeline:resumed" };
		expect(event.type).toBe("pipeline:resumed");
	});
});

describe("PipelineEventHandler interface", () => {
	test("handler with onEvent method satisfies interface", () => {
		const events: PipelineEvent[] = [];
		const handler: PipelineEventHandler = {
			onEvent: (event: PipelineEvent) => {
				events.push(event);
			},
		};

		handler.onEvent({ type: "pipeline:start", epicNumber: 1, totalStories: 3 });

		expect(events.length).toBe(1);
		expect(events[0]?.type).toBe("pipeline:start");
	});
});

describe("emit helper", () => {
	let warnSpy: ReturnType<typeof spyOn>;

	beforeEach(() => {
		warnSpy = spyOn(log, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		warnSpy.mockRestore();
	});

	test("no-op when handler is undefined", () => {
		// Should not throw
		emit(undefined, { type: "pipeline:start", epicNumber: 1, totalStories: 5 });
	});

	test("calls handler.onEvent with correct event", () => {
		const mockFn = mock(() => {});
		const handler: PipelineEventHandler = { onEvent: mockFn };
		const event: PipelineEvent = {
			type: "pipeline:start",
			epicNumber: 1,
			totalStories: 5,
		};

		emit(handler, event);

		expect(mockFn).toHaveBeenCalledWith(event);
		expect(mockFn).toHaveBeenCalledTimes(1);
	});

	test("catches handler errors and logs warning", () => {
		const handler: PipelineEventHandler = {
			onEvent: () => {
				throw new Error("Handler error");
			},
		};

		// Should not throw
		emit(handler, { type: "pipeline:start", epicNumber: 1, totalStories: 5 });

		// Should have logged a warning
		expect(warnSpy).toHaveBeenCalled();
		const warnCall = warnSpy.mock.calls[0]?.[0];
		expect(warnCall).toContain("Event handler error");
		expect(warnCall).toContain("pipeline:start");
	});

	test("catches non-Error throws and logs warning", () => {
		const handler: PipelineEventHandler = {
			onEvent: () => {
				throw "string error";
			},
		};

		// Should not throw
		emit(handler, { type: "pipeline:paused" });

		// Should have logged a warning
		expect(warnSpy).toHaveBeenCalled();
	});

	test("logs debug details when verbose is true and handler errors", () => {
		const debugSpy = spyOn(log, "debug").mockImplementation(() => {});
		const handler: PipelineEventHandler = {
			onEvent: () => {
				throw new Error("Handler error");
			},
		};

		emit(handler, { type: "pipeline:start", epicNumber: 1, totalStories: 5 }, true);

		// Should have logged debug details
		expect(debugSpy).toHaveBeenCalledWith(
			expect.stringContaining("Event handler error details"),
			true,
		);
		debugSpy.mockRestore();
	});

	test("emits all event types without error", () => {
		const events: PipelineEvent[] = [];
		const handler: PipelineEventHandler = {
			onEvent: (event) => events.push(event),
		};

		emit(handler, { type: "pipeline:start", epicNumber: 1, totalStories: 3 });
		emit(handler, { type: "story:start", storyKey: "1-1-test", phase: "create-story" });
		emit(handler, { type: "story:phase-complete", storyKey: "1-1-test", phase: "create-story" });
		emit(handler, { type: "story:complete", storyKey: "1-1-test" });
		emit(handler, { type: "story:error", storyKey: "1-2-fail", error: "Failed" });
		emit(handler, { type: "pipeline:complete", result: { storiesProcessed: 1, success: true, errors: [], durationMs: 1000 } });
		emit(handler, { type: "pipeline:paused" });
		emit(handler, { type: "pipeline:resumed" });

		expect(events.length).toBe(8);
	});

	test("story:phase-complete event works without metrics (CLI mode)", () => {
		const events: PipelineEvent[] = [];
		const handler: PipelineEventHandler = {
			onEvent: (event) => events.push(event),
		};

		// CLI mode has no metrics
		emit(handler, {
			type: "story:phase-complete",
			storyKey: "1-1-test",
			phase: "dev-story",
		});

		expect(events.length).toBe(1);
		const event = events[0];
		if (event?.type === "story:phase-complete") {
			expect(event.metrics).toBeUndefined();
		}
	});
});
