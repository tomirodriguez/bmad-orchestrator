/**
 * Tests for SDK executor adapter
 *
 * Verifies SDK executor properly wraps the SDK orchestrator
 * and implements the unified Executor interface.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { OrchestratorResult } from "@/sdk/orchestrator";
import type { ExecutionMetrics, SDKMessage } from "@/sdk/types";
import type { ExecutorMessage } from "@/executor/executor-interface";

// Create mock metrics
const mockMetrics: ExecutionMetrics = {
	sessionId: "mock-session-123",
	startTime: new Date(),
	toolCalls: [],
	errors: [],
	totalCostUsd: 0.05,
	tokenUsage: { input: 500, output: 200 },
};

// Create mock orchestrator result
const mockOrchestratorResult: OrchestratorResult = {
	messages: [],
	sessionId: "mock-session-123",
	metrics: mockMetrics,
};

// Mock generator that yields SDK messages
async function* createMockGenerator(
	messages: SDKMessage[],
	result: OrchestratorResult,
): AsyncGenerator<SDKMessage, OrchestratorResult> {
	for (const msg of messages) {
		yield msg;
	}
	return result;
}

// Mock orchestrator factory
const mockOrchestrator = {
	execute: mock(() => createMockGenerator([], mockOrchestratorResult)),
	executeWithAgent: mock(
		() => createMockGenerator([], mockOrchestratorResult),
	),
	executeFull: mock(() => Promise.resolve(mockOrchestratorResult)),
	getSessionHistory: mock(() => []),
	getLastSessionId: mock(() => undefined),
};

const mockCreateOrchestrator = mock(() => mockOrchestrator);

// Mock the module before importing sdk-executor
mock.module("@/sdk/orchestrator", () => ({
	createOrchestrator: mockCreateOrchestrator,
}));

// Import after mocking
const { createSdkExecutor } = await import("@/executor/sdk-executor");

describe("sdk-executor", () => {
	beforeEach(() => {
		mockCreateOrchestrator.mockClear();
		mockOrchestrator.execute.mockClear();
		// Reset execute to return empty generator
		mockOrchestrator.execute.mockImplementation(() =>
			createMockGenerator([], mockOrchestratorResult),
		);
	});

	describe("createSdkExecutor", () => {
		test("returns an Executor interface", () => {
			const executor = createSdkExecutor();

			expect(executor).toBeDefined();
			expect(executor.execute).toBeInstanceOf(Function);
		});

		test("accepts config options", () => {
			const executor = createSdkExecutor({
				verbose: true,
				enableHooks: false,
			});

			expect(executor).toBeDefined();
			expect(mockCreateOrchestrator).toHaveBeenCalledWith(
				expect.objectContaining({
					verbose: true,
					enableHooks: false,
				}),
			);
		});

		test("creates orchestrator with default config", () => {
			createSdkExecutor();

			expect(mockCreateOrchestrator).toHaveBeenCalled();
		});
	});

	describe("execute", () => {
		test("yields messages from SDK orchestrator", async () => {
			const assistantMessage: SDKMessage = {
				type: "assistant",
				message: {
					content: [{ type: "text", text: "Hello from SDK" }],
				},
			};

			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([assistantMessage], mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test prompt");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.type).toBe("text");
				expect(result.value.content).toBe("Hello from SDK");
			}
		});

		test("maps assistant messages to text type", async () => {
			const assistantMessage: SDKMessage = {
				type: "assistant",
				message: {
					content: [
						{ type: "text", text: "First" },
						{ type: "text", text: "Second" },
					],
				},
				session_id: "session-abc",
			};

			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([assistantMessage], mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.type).toBe("text");
				expect(result.value.content).toContain("First");
				expect(result.value.content).toContain("Second");
				expect(result.value.metadata?.sessionId).toBe("session-abc");
			}
		});

		test("maps result messages to system or error type", async () => {
			const resultMessage: SDKMessage = {
				type: "result",
				subtype: "success",
				is_error: false,
				total_cost_usd: 0.01,
				usage: { input_tokens: 100, output_tokens: 50 },
				num_turns: 1,
				duration_ms: 1000,
				result: "Completed successfully",
				session_id: "session-xyz",
			};

			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([resultMessage], mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.type).toBe("system");
			}
		});

		test("maps error result messages to error type", async () => {
			const errorResultMessage: SDKMessage = {
				type: "result",
				subtype: "error_during_execution",
				is_error: true,
				total_cost_usd: 0.01,
				usage: { input_tokens: 100, output_tokens: 50 },
				num_turns: 1,
				duration_ms: 1000,
				result: "Error occurred",
				session_id: "session-xyz",
			};

			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([errorResultMessage], mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.type).toBe("error");
			}
		});

		test("returns ExecutorResult with metrics", async () => {
			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([], mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			// Consume all messages
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.success).toBe(true);
				expect(result.value.metrics).toBeDefined();
				expect(result.value.metrics?.totalCostUsd).toBe(0.05);
				expect(result.value.metrics?.tokenUsage.input).toBe(500);
			}
		});

		test("passes options to orchestrator execute", async () => {
			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([], mockOrchestratorResult),
			);

			const executor = createSdkExecutor({ verbose: false });
			const generator = executor.execute("test", {
				cwd: "/custom/path",
				verbose: true,
			});

			// Consume generator
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(mockOrchestrator.execute).toHaveBeenCalledWith(
				"test",
				expect.objectContaining({
					cwd: "/custom/path",
					verbose: true,
				}),
			);
		});

		test("collects all messages in result", async () => {
			const messages: SDKMessage[] = [
				{
					type: "assistant",
					message: { content: [{ type: "text", text: "Message 1" }] },
				},
				{
					type: "assistant",
					message: { content: [{ type: "text", text: "Message 2" }] },
				},
			];

			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator(messages, mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			// Consume all messages
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.messages).toHaveLength(2);
			}
		});

		test("adds timestamp metadata to messages", async () => {
			const assistantMessage: SDKMessage = {
				type: "assistant",
				message: { content: [{ type: "text", text: "output" }] },
			};

			mockOrchestrator.execute.mockImplementation(() =>
				createMockGenerator([assistantMessage], mockOrchestratorResult),
			);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.metadata?.timestamp).toBeInstanceOf(Date);
			}
		});
	});

	describe("error handling", () => {
		test("throws OrchestratorError when SDK throws OrchestratorError", async () => {
			const { OrchestratorError } = await import("@/errors");

			async function* failingGenerator(): AsyncGenerator<
				SDKMessage,
				OrchestratorResult
			> {
				throw new OrchestratorError("SDK_QUERY_FAILED", "SDK error");
			}

			mockOrchestrator.execute.mockImplementation(failingGenerator);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			await expect(generator.next()).rejects.toThrow(OrchestratorError);
		});

		test("wraps unknown errors in OrchestratorError with SDK_QUERY_FAILED", async () => {
			const { OrchestratorError } = await import("@/errors");

			async function* failingGenerator(): AsyncGenerator<
				SDKMessage,
				OrchestratorResult
			> {
				throw new Error("Unknown SDK error");
			}

			mockOrchestrator.execute.mockImplementation(failingGenerator);

			const executor = createSdkExecutor();
			const generator = executor.execute("test");

			try {
				await generator.next();
				expect.unreachable("Should have thrown");
			} catch (error) {
				expect(error).toBeInstanceOf(OrchestratorError);
				if (error instanceof OrchestratorError) {
					expect(error.code).toBe("SDK_QUERY_FAILED");
				}
			}
		});
	});
});
