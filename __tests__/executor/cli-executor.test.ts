/**
 * Tests for CLI executor adapter
 *
 * Verifies CLI executor properly wraps executeClaudeCode
 * and implements the unified Executor interface.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type {
	Executor,
	ExecutorMessage,
	ExecutorResult,
} from "@/executor/executor-interface";
import type { ClaudeExecuteResult } from "@/executor/types";

// Mock executeClaudeCode to avoid real process spawning
const mockExecuteClaudeCode = mock(
	async (): Promise<ClaudeExecuteResult> => ({
		success: true,
		stdout: "Mock output",
		stderr: "",
		exitCode: 0,
		timedOut: false,
	}),
);

// Mock the module before importing cli-executor
mock.module("@/executor/claude", () => ({
	executeClaudeCode: mockExecuteClaudeCode,
}));

// Import after mocking
const { createCliExecutor } = await import("@/executor/cli-executor");

describe("cli-executor", () => {
	beforeEach(() => {
		mockExecuteClaudeCode.mockClear();
	});

	describe("createCliExecutor", () => {
		test("returns an Executor interface", () => {
			const executor = createCliExecutor();

			expect(executor).toBeDefined();
			expect(executor.execute).toBeInstanceOf(Function);
		});

		test("accepts verbose config option", () => {
			const executor = createCliExecutor({ verbose: true });

			expect(executor).toBeDefined();
		});
	});

	describe("execute", () => {
		test("yields text message from CLI stdout", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "Hello from CLI",
				stderr: "",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test prompt");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.type).toBe("text");
				expect(result.value.content).toBe("Hello from CLI");
			}
		});

		test("yields error message when stderr is present", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "output",
				stderr: "warning message",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const messages: ExecutorMessage[] = [];
			const generator = executor.execute("test prompt");

			let result = await generator.next();
			while (!result.done) {
				messages.push(result.value);
				result = await generator.next();
			}

			expect(messages.some((m) => m.type === "error")).toBe(true);
			const errorMsg = messages.find((m) => m.type === "error");
			expect(errorMsg?.content).toBe("warning message");
		});

		test("returns ExecutorResult with success true on exit code 0", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "done",
				stderr: "",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			// Consume all messages
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.success).toBe(true);
				expect(result.value.exitCode).toBe(0);
				expect(result.value.timedOut).toBe(false);
			}
		});

		test("returns ExecutorResult with success false on non-zero exit", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: false,
				stdout: "",
				stderr: "error occurred",
				exitCode: 1,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			// Consume all messages
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.success).toBe(false);
				expect(result.value.exitCode).toBe(1);
			}
		});

		test("returns ExecutorResult with timedOut true when process times out", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: false,
				stdout: "",
				stderr: "",
				exitCode: -1,
				timedOut: true,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			// Consume all messages
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.success).toBe(false);
				expect(result.value.timedOut).toBe(true);
			}
		});

		test("passes options to executeClaudeCode", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "done",
				stderr: "",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor({ verbose: false });
			const generator = executor.execute("test", {
				cwd: "/custom/path",
				verbose: true,
				timeout: 30000,
			});

			// Consume generator
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(mockExecuteClaudeCode).toHaveBeenCalledWith("test", {
				cwd: "/custom/path",
				verbose: true,
				timeout: 30000,
			});
		});

		test("collects all messages in result", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "main output",
				stderr: "some warning",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			// Consume all messages
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.messages.length).toBeGreaterThan(0);
				expect(result.value.messages.some((m) => m.type === "text")).toBe(true);
			}
		});

		test("handles empty stdout gracefully", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "",
				stderr: "",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			// Should not throw
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(result.done).toBe(true);
			if (result.done) {
				expect(result.value.success).toBe(true);
			}
		});

		test("adds timestamp metadata to messages", async () => {
			mockExecuteClaudeCode.mockResolvedValueOnce({
				success: true,
				stdout: "output",
				stderr: "",
				exitCode: 0,
				timedOut: false,
			});

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			const result = await generator.next();

			expect(result.done).toBe(false);
			if (!result.done) {
				expect(result.value.metadata?.timestamp).toBeInstanceOf(Date);
			}
		});
	});

	describe("error handling", () => {
		test("throws OrchestratorError when executeClaudeCode throws", async () => {
			const { OrchestratorError } = await import("@/errors");

			mockExecuteClaudeCode.mockRejectedValueOnce(
				new OrchestratorError(
					"CLAUDE_SPAWN_FAILED",
					"Failed to spawn process",
				),
			);

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			await expect(generator.next()).rejects.toThrow(OrchestratorError);
		});

		test("wraps unknown errors in OrchestratorError", async () => {
			const { OrchestratorError } = await import("@/errors");

			mockExecuteClaudeCode.mockRejectedValueOnce(new Error("Unknown error"));

			const executor = createCliExecutor();
			const generator = executor.execute("test");

			await expect(generator.next()).rejects.toThrow(OrchestratorError);
		});
	});
});
