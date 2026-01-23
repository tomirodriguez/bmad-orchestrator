import { describe, expect, test } from "bun:test";
import type { ExecutorResult } from "@/executor/executor-interface";
import { extractSDKErrorContext } from "@/pipeline/error-context";
import type { ExecutionMetrics } from "@/sdk/types";

describe("extractSDKErrorContext", () => {
	test("extracts basic context without SDK metrics", () => {
		const result: ExecutorResult = {
			success: false,
			messages: [],
			exitCode: 1,
			timedOut: false,
		};

		const context = extractSDKErrorContext("1-1-test", "create-story", result);

		expect(context.storyKey).toBe("1-1-test");
		expect(context.phase).toBe("create-story");
		expect(context.exitCode).toBe(1);
		expect(context.timedOut).toBe(false);
		expect(context.sessionId).toBeUndefined();
		expect(context.lastToolCall).toBeUndefined();
		expect(context.sdkErrors).toBeUndefined();
	});

	test("includes session ID from SDK metrics", () => {
		const metrics: ExecutionMetrics = {
			sessionId: "test-session-123",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [],
			errors: [],
		};

		const result: ExecutorResult = {
			success: false,
			messages: [],
			metrics,
		};

		const context = extractSDKErrorContext("1-2-feature", "dev-story", result);

		expect(context.sessionId).toBe("test-session-123");
	});

	test("includes last tool call when available", () => {
		const metrics: ExecutionMetrics = {
			sessionId: "session-1",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [
				{ tool: "Read", input: {}, success: true, timestamp: new Date() },
				{ tool: "Write", input: {}, success: true, timestamp: new Date() },
				{ tool: "Bash", input: {}, success: false, timestamp: new Date() },
			],
			errors: [],
		};

		const result: ExecutorResult = {
			success: false,
			messages: [],
			metrics,
		};

		const context = extractSDKErrorContext("1-3-tests", "code-review", result);

		expect(context.lastToolCall).toBe("Bash (failed)");
	});

	test("marks successful last tool call without failed suffix", () => {
		const metrics: ExecutionMetrics = {
			sessionId: "session-1",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [
				{ tool: "Read", input: {}, success: true, timestamp: new Date() },
			],
			errors: [],
		};

		const result: ExecutorResult = {
			success: false,
			messages: [],
			metrics,
		};

		const context = extractSDKErrorContext("1-1-test", "create-story", result);

		expect(context.lastToolCall).toBe("Read");
	});

	test("includes SDK errors when present", () => {
		const metrics: ExecutionMetrics = {
			sessionId: "session-1",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [],
			errors: ["API rate limit exceeded", "Context window full"],
		};

		const result: ExecutorResult = {
			success: false,
			messages: [],
			metrics,
		};

		const context = extractSDKErrorContext("1-1-test", "create-story", result);

		expect(context.sdkErrors).toEqual([
			"API rate limit exceeded",
			"Context window full",
		]);
	});

	test("does not include empty sdkErrors array", () => {
		const metrics: ExecutionMetrics = {
			sessionId: "session-1",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [],
			errors: [], // Empty array
		};

		const result: ExecutorResult = {
			success: false,
			messages: [],
			metrics,
		};

		const context = extractSDKErrorContext("1-1-test", "create-story", result);

		expect(context.sdkErrors).toBeUndefined();
	});

	test("includes all context fields together", () => {
		const metrics: ExecutionMetrics = {
			sessionId: "full-context-session",
			startTime: new Date(),
			totalCostUsd: 0.10,
			tokenUsage: { input: 2000, output: 1000 },
			toolCalls: [
				{ tool: "Read", input: {}, success: true, timestamp: new Date() },
				{ tool: "Write", input: {}, success: false, timestamp: new Date() },
			],
			errors: ["Permission denied"],
		};

		const result: ExecutorResult = {
			success: false,
			messages: [],
			exitCode: 127,
			timedOut: true,
			metrics,
		};

		const context = extractSDKErrorContext("2-1-auth", "dev-story", result);

		expect(context).toEqual({
			storyKey: "2-1-auth",
			phase: "dev-story",
			exitCode: 127,
			timedOut: true,
			sessionId: "full-context-session",
			lastToolCall: "Write (failed)",
			sdkErrors: ["Permission denied"],
		});
	});
});
