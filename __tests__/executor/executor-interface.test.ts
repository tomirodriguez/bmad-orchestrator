/**
 * Tests for unified executor interface types
 *
 * Verifies all types are properly exported and can be used
 * for type-checking executor implementations.
 */

import { describe, expect, test } from "bun:test";
import type {
	Executor,
	ExecutorMessage,
	ExecutorOptions,
	ExecutorResult,
} from "@/executor/executor-interface";
import type { ExecutionMetrics } from "@/sdk/types";

describe("executor-interface", () => {
	describe("ExecutorMessage type", () => {
		test("text message has required fields", () => {
			const message: ExecutorMessage = {
				type: "text",
				content: "Hello, world!",
			};

			expect(message.type).toBe("text");
			expect(message.content).toBe("Hello, world!");
		});

		test("message with metadata has optional fields", () => {
			const message: ExecutorMessage = {
				type: "tool_use",
				content: "Running tool",
				metadata: {
					toolName: "Read",
					toolId: "tool-123",
					sessionId: "session-456",
					timestamp: new Date(),
				},
			};

			expect(message.type).toBe("tool_use");
			expect(message.metadata?.toolName).toBe("Read");
		});

		test("error message type is valid", () => {
			const message: ExecutorMessage = {
				type: "error",
				content: "Something went wrong",
			};

			expect(message.type).toBe("error");
		});

		test("system message type is valid", () => {
			const message: ExecutorMessage = {
				type: "system",
				content: "System notification",
			};

			expect(message.type).toBe("system");
		});

		test("tool_result message type is valid", () => {
			const message: ExecutorMessage = {
				type: "tool_result",
				content: "Tool completed",
			};

			expect(message.type).toBe("tool_result");
		});
	});

	describe("ExecutorOptions type", () => {
		test("all options are optional", () => {
			const options: ExecutorOptions = {};

			expect(options.cwd).toBeUndefined();
			expect(options.verbose).toBeUndefined();
			expect(options.timeout).toBeUndefined();
		});

		test("options can be fully specified", () => {
			const options: ExecutorOptions = {
				cwd: "/tmp",
				verbose: true,
				timeout: 60000,
			};

			expect(options.cwd).toBe("/tmp");
			expect(options.verbose).toBe(true);
			expect(options.timeout).toBe(60000);
		});
	});

	describe("ExecutorResult type", () => {
		test("minimal result has required fields", () => {
			const result: ExecutorResult = {
				success: true,
				messages: [],
			};

			expect(result.success).toBe(true);
			expect(result.messages).toEqual([]);
		});

		test("result with metrics includes execution data", () => {
			const metrics: ExecutionMetrics = {
				sessionId: "session-123",
				startTime: new Date(),
				toolCalls: [],
				errors: [],
				totalCostUsd: 0.01,
				tokenUsage: { input: 100, output: 50 },
			};

			const result: ExecutorResult = {
				success: true,
				messages: [{ type: "text", content: "Done" }],
				metrics,
				exitCode: 0,
			};

			expect(result.metrics?.totalCostUsd).toBe(0.01);
			expect(result.exitCode).toBe(0);
		});

		test("failed result includes timedOut flag", () => {
			const result: ExecutorResult = {
				success: false,
				messages: [],
				exitCode: -1,
				timedOut: true,
			};

			expect(result.success).toBe(false);
			expect(result.timedOut).toBe(true);
		});
	});

	describe("Executor interface", () => {
		test("executor has execute method returning AsyncGenerator", async () => {
			// Create a mock executor implementation to verify interface
			const mockExecutor: Executor = {
				async *execute(
					prompt: string,
					_options?: ExecutorOptions,
				): AsyncGenerator<ExecutorMessage, ExecutorResult> {
					yield { type: "text", content: `Received: ${prompt}` };

					return {
						success: true,
						messages: [{ type: "text", content: `Received: ${prompt}` }],
					};
				},
			};

			const generator = mockExecutor.execute("Hello", { verbose: true });
			const firstResult = await generator.next();

			expect(firstResult.done).toBe(false);
			// Type guard for yielded message
			if (!firstResult.done) {
				expect(firstResult.value.type).toBe("text");
				expect(firstResult.value.content).toBe("Received: Hello");
			}

			const finalResult = await generator.next();
			expect(finalResult.done).toBe(true);
			// Type guard for final result
			if (finalResult.done) {
				expect(finalResult.value.success).toBe(true);
			}
		});

		test("executor can yield multiple messages before returning", async () => {
			const mockExecutor: Executor = {
				async *execute(): AsyncGenerator<ExecutorMessage, ExecutorResult> {
					yield { type: "system", content: "Starting" };
					yield { type: "text", content: "Processing" };
					yield { type: "text", content: "Done" };

					return {
						success: true,
						messages: [
							{ type: "system", content: "Starting" },
							{ type: "text", content: "Processing" },
							{ type: "text", content: "Done" },
						],
					};
				},
			};

			const messages: ExecutorMessage[] = [];
			const generator = mockExecutor.execute("test");

			let result = await generator.next();
			while (!result.done) {
				messages.push(result.value);
				result = await generator.next();
			}

			expect(messages).toHaveLength(3);
			expect(result.value.success).toBe(true);
		});
	});
});
