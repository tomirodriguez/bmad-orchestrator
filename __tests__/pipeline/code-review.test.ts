import {
	afterEach,
	beforeEach,
	describe,
	expect,
	spyOn,
	test,
} from "bun:test";
import { OrchestratorError } from "@/errors";
import type {
	Executor,
	ExecutorMessage,
	ExecutorResult,
} from "@/executor/executor-interface";
import * as factory from "@/executor/factory";
import { log } from "@/logger";
import { executeCodeReview } from "@/pipeline/code-review";
import type { ExecutionMetrics } from "@/sdk/types";

/**
 * Creates a mock executor for testing
 * Returns an executor that yields provided messages and returns the result
 */
function createMockExecutor(config: {
	success: boolean;
	messages?: ExecutorMessage[];
	metrics?: ExecutionMetrics;
	exitCode?: number;
	timedOut?: boolean;
}): Executor {
	const {
		success,
		messages = [],
		metrics,
		exitCode,
		timedOut = false,
	} = config;

	return {
		execute: async function* (
			_prompt: string,
			_options?: { cwd?: string; verbose?: boolean },
		): AsyncGenerator<ExecutorMessage, ExecutorResult> {
			// Yield all messages
			for (const message of messages) {
				yield message;
			}

			// Return final result
			return {
				success,
				messages,
				metrics,
				exitCode,
				timedOut,
			};
		},
	};
}

/** Fixed dates for deterministic tests */
const FIXED_START_DATE = new Date("2026-01-23T10:00:00Z");
const FIXED_END_DATE = new Date("2026-01-23T10:00:01Z");

function createMockMetrics(): ExecutionMetrics {
	return {
		sessionId: "test-session-123",
		startTime: FIXED_START_DATE,
		endTime: FIXED_END_DATE,
		durationMs: 1000,
		toolCalls: [],
		errors: [],
		totalCostUsd: 0.0042,
		tokenUsage: {
			input: 100,
			output: 50,
		},
	};
}

describe("pipeline/code-review", () => {
	let infoSpy: ReturnType<typeof spyOn>;
	let errorSpy: ReturnType<typeof spyOn>;
	let debugSpy: ReturnType<typeof spyOn>;
	let createExecutorSpy: ReturnType<typeof spyOn>;

	beforeEach(() => {
		infoSpy = spyOn(log, "info");
		errorSpy = spyOn(log, "error");
		debugSpy = spyOn(log, "debug");
	});

	afterEach(() => {
		infoSpy.mockRestore();
		errorSpy.mockRestore();
		debugSpy.mockRestore();
		createExecutorSpy?.mockRestore();
	});

	describe("exports", () => {
		test("executeCodeReview is exported", () => {
			expect(typeof executeCodeReview).toBe("function");
		});
	});

	describe("executor factory integration", () => {
		test("calls createExecutor with forceSDKMode=false for CLI mode", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output" }],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("2-3-story-selector", { forceSDKMode: false });

			expect(createExecutorSpy).toHaveBeenCalledWith(
				expect.objectContaining({ forceSDKMode: false }),
			);
		});

		test("calls createExecutor with forceSDKMode=true for SDK mode", async () => {
			const mockMetrics = createMockMetrics();
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output" }],
				metrics: mockMetrics,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const result = await executeCodeReview("2-3-story-selector", {
				forceSDKMode: true,
			});

			expect(createExecutorSpy).toHaveBeenCalledWith(
				expect.objectContaining({ forceSDKMode: true }),
			);
			expect(result.metrics).toBeDefined();
		});

		test("passes verbose option to createExecutor", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output" }],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", { verbose: true });

			expect(createExecutorSpy).toHaveBeenCalledWith(
				expect.objectContaining({ verbose: true }),
			);
		});
	});

	describe("executeCodeReview", () => {
		test("returns PhaseResult on success", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output content" }],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const result = await executeCodeReview("2-3-story-selector");

			expect(result).toMatchObject({
				phase: "code-review",
				success: true,
				output: "output content",
			});
			expect(result.durationMs).toBeGreaterThanOrEqual(0);
		});

		test("concatenates multiple text messages in output", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [
					{ type: "text", content: "first message" },
					{ type: "tool_use", content: "tool content" },
					{ type: "text", content: "second message" },
				],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const result = await executeCodeReview("test-story");

			expect(result.output).toBe("first message\nsecond message");
		});

		test("logs phase start", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("2-3-story-selector");

			expect(infoSpy).toHaveBeenCalledWith(
				"Story 2-3-story-selector: Starting code-review phase",
			);
		});

		test("logs phase complete on success", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("2-3-story-selector");

			expect(infoSpy).toHaveBeenCalledWith(
				expect.stringMatching(
					/Story 2-3-story-selector: code-review phase complete \(\d+ms\)/,
				),
			);
		});

		test("throws PHASE_TIMEOUT on failure", async () => {
			const mockExecutor = createMockExecutor({
				success: false,
				messages: [],
				exitCode: 1,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const error = await executeCodeReview("2-3-story-selector").catch(
				(e: unknown) => e,
			);

			expect(error).toBeInstanceOf(OrchestratorError);
			if (error instanceof OrchestratorError) {
				expect(error.code).toBe("PHASE_TIMEOUT");
				expect(error.message).toContain("code-review");
				expect(error.message).toContain("2-3-story-selector");
			}
		});

		test("logs error on failure with exit code", async () => {
			const mockExecutor = createMockExecutor({
				success: false,
				messages: [],
				exitCode: 1,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("2-3-story-selector").catch(() => {});

			expect(errorSpy).toHaveBeenCalledWith(
				"Story 2-3-story-selector: code-review phase failed (exit: 1)",
			);
		});

		test("logs error on failure without exit code (SDK mode)", async () => {
			const mockExecutor = createMockExecutor({
				success: false,
				messages: [],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("2-3-story-selector").catch(() => {});

			expect(errorSpy).toHaveBeenCalledWith(
				"Story 2-3-story-selector: code-review phase failed",
			);
		});

		test("includes context in error", async () => {
			const mockExecutor = createMockExecutor({
				success: false,
				messages: [],
				exitCode: 42,
				timedOut: true,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const error = await executeCodeReview("test-story").catch(
				(e: unknown) => e,
			);

			expect(error).toBeInstanceOf(OrchestratorError);
			if (error instanceof OrchestratorError) {
				expect(error.context).toMatchObject({
					storyKey: "test-story",
					phase: "code-review",
					exitCode: 42,
					timedOut: true,
				});
			}
		});

		test("uses storyFilePath option when provided", async () => {
			let capturedPrompt = "";
			const mockExecutor: Executor = {
				execute: async function* (
					prompt: string,
				): AsyncGenerator<ExecutorMessage, ExecutorResult> {
					capturedPrompt = prompt;
					return {
						success: true,
						messages: [],
					};
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", {
				storyFilePath: "/custom/path/story.md",
			});

			expect(capturedPrompt).toContain("/custom/path/story.md");
			expect(capturedPrompt).toContain("Fix without asking - Commit when done");
		});

		test("uses default storyFilePath when not provided", async () => {
			let capturedPrompt = "";
			const mockExecutor: Executor = {
				execute: async function* (
					prompt: string,
				): AsyncGenerator<ExecutorMessage, ExecutorResult> {
					capturedPrompt = prompt;
					return {
						success: true,
						messages: [],
					};
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("2-3-story-selector");

			expect(capturedPrompt).toContain(
				"_bmad-output/implementation-artifacts/2-3-story-selector.md",
			);
			expect(capturedPrompt).toContain("Fix without asking - Commit when done");
		});
	});

	describe("prompt construction", () => {
		test("prompt includes /bmad:bmm:workflows:code-review command", async () => {
			let capturedPrompt = "";
			const mockExecutor: Executor = {
				execute: async function* (
					prompt: string,
				): AsyncGenerator<ExecutorMessage, ExecutorResult> {
					capturedPrompt = prompt;
					return {
						success: true,
						messages: [],
					};
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story");

			expect(capturedPrompt).toContain("/bmad:bmm:workflows:code-review");
		});

		test("prompt includes 'Fix without asking - Commit when done' instruction", async () => {
			let capturedPrompt = "";
			const mockExecutor: Executor = {
				execute: async function* (
					prompt: string,
				): AsyncGenerator<ExecutorMessage, ExecutorResult> {
					capturedPrompt = prompt;
					return {
						success: true,
						messages: [],
					};
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story");

			expect(capturedPrompt).toContain("Fix without asking - Commit when done");
		});
	});

	describe("streaming messages", () => {
		test("logs text messages in verbose mode", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "Hello world" }],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", { verbose: true });

			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringContaining("Message: Hello world"),
				true,
			);
		});

		test("logs tool_use messages with tool name in verbose mode", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [
					{
						type: "tool_use",
						content: "",
						metadata: { toolName: "Write" },
					},
				],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", { verbose: true });

			expect(debugSpy).toHaveBeenCalledWith("Tool: Write", true);
		});

		test("logs Edit, Bash tool usage for review visibility", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [
					{
						type: "tool_use",
						content: "",
						metadata: { toolName: "Edit" },
					},
					{
						type: "tool_use",
						content: "",
						metadata: { toolName: "Bash" },
					},
				],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", { verbose: true });

			expect(debugSpy).toHaveBeenCalledWith("Tool: Edit", true);
			expect(debugSpy).toHaveBeenCalledWith("Tool: Bash", true);
		});

		test("truncates long text messages", async () => {
			const longMessage = "x".repeat(300);
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: longMessage }],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", { verbose: true });

			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringMatching(/^Message: x{200}\.\.\.$/),
				true,
			);
		});

		test("does not log messages when not in verbose mode", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [
					{ type: "text", content: "Hello world" },
					{ type: "tool_use", content: "", metadata: { toolName: "Read" } },
				],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", { verbose: false });

			// Should not have debug calls for messages
			const debugCalls = debugSpy.mock.calls.filter(
				(call: unknown[]) =>
					typeof call[0] === "string" &&
					(call[0].includes("Message:") || call[0].includes("Tool:")),
			);
			expect(debugCalls.length).toBe(0);
		});
	});

	describe("metrics handling", () => {
		test("includes metrics in PhaseResult when available (SDK mode)", async () => {
			const mockMetrics = createMockMetrics();
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output" }],
				metrics: mockMetrics,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const result = await executeCodeReview("test-story", {
				forceSDKMode: true,
			});

			expect(result.metrics).toBeDefined();
			expect(result.metrics?.sessionId).toBe("test-session-123");
			expect(result.metrics?.tokenUsage.input).toBe(100);
			expect(result.metrics?.tokenUsage.output).toBe(50);
			expect(result.metrics?.totalCostUsd).toBe(0.0042);
		});

		test("metrics is undefined when not available (CLI mode)", async () => {
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output" }],
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			const result = await executeCodeReview("test-story", {
				forceSDKMode: false,
			});

			expect(result.metrics).toBeUndefined();
		});

		test("logs metrics summary in verbose mode when available", async () => {
			const mockMetrics = createMockMetrics();
			const mockExecutor = createMockExecutor({
				success: true,
				messages: [{ type: "text", content: "output" }],
				metrics: mockMetrics,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				mockExecutor,
			);

			await executeCodeReview("test-story", {
				verbose: true,
				forceSDKMode: true,
			});

			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringMatching(
					/Metrics: 100 input, 50 output tokens, \$0\.0042 cost/,
				),
				true,
			);
		});
	});

	describe("error handling", () => {
		test("re-throws OrchestratorError from executor", async () => {
			const originalError = new OrchestratorError(
				"SDK_QUERY_FAILED",
				"SDK failed",
				{ reason: "test" },
			);

			const failingExecutor: Executor = {
				execute: async function* (): AsyncGenerator<
					ExecutorMessage,
					ExecutorResult
				> {
					throw originalError;
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				failingExecutor,
			);

			const error = await executeCodeReview("test-story").catch(
				(e: unknown) => e,
			);

			expect(error).toBe(originalError);
		});

		test("wraps unknown errors in OrchestratorError", async () => {
			const failingExecutor: Executor = {
				execute: async function* (): AsyncGenerator<
					ExecutorMessage,
					ExecutorResult
				> {
					throw new Error("Unexpected error");
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				failingExecutor,
			);

			const error = await executeCodeReview("test-story").catch(
				(e: unknown) => e,
			);

			expect(error).toBeInstanceOf(OrchestratorError);
			if (error instanceof OrchestratorError) {
				expect(error.code).toBe("PHASE_TIMEOUT");
				expect(error.message).toContain("Unexpected error");
			}
		});

		test("wraps non-Error thrown values in OrchestratorError", async () => {
			const failingExecutor: Executor = {
				execute: async function* (): AsyncGenerator<
					ExecutorMessage,
					ExecutorResult
				> {
					// eslint-disable-next-line @typescript-eslint/only-throw-error
					throw "string error";
				},
			};
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				failingExecutor,
			);

			const error = await executeCodeReview("test-story").catch(
				(e: unknown) => e,
			);

			expect(error).toBeInstanceOf(OrchestratorError);
			if (error instanceof OrchestratorError) {
				expect(error.code).toBe("PHASE_TIMEOUT");
				expect(error.message).toContain("Unknown error");
			}
		});
	});

	describe("output format consistency", () => {
		test("output format is identical between CLI and SDK modes", async () => {
			const messages: ExecutorMessage[] = [
				{ type: "text", content: "line 1" },
				{ type: "tool_use", content: "ignored" },
				{ type: "text", content: "line 2" },
			];

			// CLI mode
			const cliExecutor = createMockExecutor({
				success: true,
				messages,
			});
			createExecutorSpy = spyOn(factory, "createExecutor").mockReturnValue(
				cliExecutor,
			);
			const cliResult = await executeCodeReview("test-story", {
				forceSDKMode: false,
			});

			// SDK mode
			const sdkExecutor = createMockExecutor({
				success: true,
				messages,
				metrics: createMockMetrics(),
			});
			createExecutorSpy.mockReturnValue(sdkExecutor);
			const sdkResult = await executeCodeReview("test-story", {
				forceSDKMode: true,
			});

			// Output should be identical
			expect(cliResult.output).toBe(sdkResult.output);
			expect(cliResult.output).toBe("line 1\nline 2");

			// Both should have same structure (except metrics)
			expect(cliResult.phase).toBe(sdkResult.phase);
			expect(cliResult.success).toBe(sdkResult.success);
		});
	});
});
