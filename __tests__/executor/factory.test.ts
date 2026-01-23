/**
 * Tests for executor factory
 *
 * Verifies factory correctly creates CLI or SDK executor
 * based on BMAD_USE_SDK environment variable.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { ClaudeExecuteResult } from "@/executor/types";
import type { OrchestratorResult } from "@/sdk/orchestrator";
import type { ExecutionMetrics, SDKMessage } from "@/sdk/types";

// Store original env value
const originalEnv = process.env.BMAD_USE_SDK;

// Mock executeClaudeCode
const mockExecuteClaudeCode = mock(
	async (): Promise<ClaudeExecuteResult> => ({
		success: true,
		stdout: "CLI output",
		stderr: "",
		exitCode: 0,
		timedOut: false,
	}),
);

// Mock orchestrator
const mockMetrics: ExecutionMetrics = {
	sessionId: "mock-session",
	startTime: new Date(),
	toolCalls: [],
	errors: [],
	totalCostUsd: 0.01,
	tokenUsage: { input: 100, output: 50 },
};

const mockOrchestratorResult: OrchestratorResult = {
	messages: [],
	sessionId: "mock-session",
	metrics: mockMetrics,
};

async function* mockOrchestratorExecute(): AsyncGenerator<
	SDKMessage,
	OrchestratorResult
> {
	return mockOrchestratorResult;
}

const mockOrchestrator = {
	execute: mock(mockOrchestratorExecute),
	executeWithAgent: mock(mockOrchestratorExecute),
	executeFull: mock(() => Promise.resolve(mockOrchestratorResult)),
	getSessionHistory: mock(() => []),
	getLastSessionId: mock(() => undefined),
};

const mockCreateOrchestrator = mock(() => mockOrchestrator);

// Mock modules before importing factory
mock.module("@/executor/claude", () => ({
	executeClaudeCode: mockExecuteClaudeCode,
}));

mock.module("@/sdk/orchestrator", () => ({
	createOrchestrator: mockCreateOrchestrator,
}));

// Mock log to capture info and warn calls
const logInfoCalls: string[] = [];
const logWarnCalls: string[] = [];
const mockLogInfo = mock((msg: string) => {
	logInfoCalls.push(msg);
});
const mockLogDebug = mock(() => {});
const mockLogWarn = mock((msg: string) => {
	logWarnCalls.push(msg);
});

mock.module("@/logger", () => ({
	log: {
		info: mockLogInfo,
		debug: mockLogDebug,
		warn: mockLogWarn,
		error: mock(() => {}),
	},
}));

// Import after mocking
const {
	createExecutor,
	isSDKModeEnabled,
	BMAD_USE_SDK_ENV_VAR,
	resetDeprecationWarning,
} = await import("@/executor/factory");

describe("factory", () => {
	beforeEach(() => {
		// Reset env var before each test
		delete process.env.BMAD_USE_SDK;
		mockExecuteClaudeCode.mockClear();
		mockCreateOrchestrator.mockClear();
		mockOrchestrator.execute.mockClear();
		mockLogInfo.mockClear();
		mockLogWarn.mockClear();
		logInfoCalls.length = 0;
		logWarnCalls.length = 0;
		// Reset deprecation warning flag for each test
		resetDeprecationWarning();
	});

	afterEach(() => {
		// Restore original env
		if (originalEnv === undefined) {
			delete process.env.BMAD_USE_SDK;
		} else {
			process.env.BMAD_USE_SDK = originalEnv;
		}
	});

	describe("BMAD_USE_SDK_ENV_VAR", () => {
		test("equals BMAD_USE_SDK", () => {
			expect(BMAD_USE_SDK_ENV_VAR).toBe("BMAD_USE_SDK");
		});
	});

	describe("isSDKModeEnabled", () => {
		test("returns false when env var is not set", () => {
			delete process.env.BMAD_USE_SDK;

			expect(isSDKModeEnabled()).toBe(false);
		});

		test("returns true for 'true'", () => {
			process.env.BMAD_USE_SDK = "true";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("returns true for '1'", () => {
			process.env.BMAD_USE_SDK = "1";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("returns true for 'yes'", () => {
			process.env.BMAD_USE_SDK = "yes";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("returns false for 'false'", () => {
			process.env.BMAD_USE_SDK = "false";

			expect(isSDKModeEnabled()).toBe(false);
		});

		test("returns false for '0'", () => {
			process.env.BMAD_USE_SDK = "0";

			expect(isSDKModeEnabled()).toBe(false);
		});

		test("returns false for 'no'", () => {
			process.env.BMAD_USE_SDK = "no";

			expect(isSDKModeEnabled()).toBe(false);
		});

		test("returns false for empty string", () => {
			process.env.BMAD_USE_SDK = "";

			expect(isSDKModeEnabled()).toBe(false);
		});

		test("is case-insensitive for TRUE", () => {
			process.env.BMAD_USE_SDK = "TRUE";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("is case-insensitive for True", () => {
			process.env.BMAD_USE_SDK = "True";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("is case-insensitive for YES", () => {
			process.env.BMAD_USE_SDK = "YES";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("trims whitespace", () => {
			process.env.BMAD_USE_SDK = "  true  ";

			expect(isSDKModeEnabled()).toBe(true);
		});

		test("returns false for random string", () => {
			process.env.BMAD_USE_SDK = "enabled";

			expect(isSDKModeEnabled()).toBe(false);
		});
	});

	describe("createExecutor", () => {
		test("returns CLI executor when SDK mode disabled", () => {
			delete process.env.BMAD_USE_SDK;

			const executor = createExecutor();

			expect(executor).toBeDefined();
			expect(executor.execute).toBeInstanceOf(Function);
		});

		test("returns SDK executor when BMAD_USE_SDK=true", () => {
			process.env.BMAD_USE_SDK = "true";

			const executor = createExecutor();

			expect(executor).toBeDefined();
			expect(executor.execute).toBeInstanceOf(Function);
			expect(mockCreateOrchestrator).toHaveBeenCalled();
		});

		test("returns CLI executor when BMAD_USE_SDK=false", () => {
			process.env.BMAD_USE_SDK = "false";

			const executor = createExecutor();

			expect(executor).toBeDefined();
			expect(mockCreateOrchestrator).not.toHaveBeenCalled();
		});

		test("forceSDKMode=true overrides env var", () => {
			delete process.env.BMAD_USE_SDK;

			const executor = createExecutor({ forceSDKMode: true });

			expect(executor).toBeDefined();
			expect(mockCreateOrchestrator).toHaveBeenCalled();
		});

		test("forceSDKMode=false overrides env var", () => {
			process.env.BMAD_USE_SDK = "true";

			const executor = createExecutor({ forceSDKMode: false });

			expect(executor).toBeDefined();
			expect(mockCreateOrchestrator).not.toHaveBeenCalled();
		});

		test("logs 'Executor mode: CLI' when creating CLI executor", () => {
			delete process.env.BMAD_USE_SDK;

			createExecutor();

			expect(logInfoCalls).toContain("Executor mode: CLI");
		});

		test("logs 'Executor mode: SDK' when creating SDK executor", () => {
			process.env.BMAD_USE_SDK = "true";

			createExecutor();

			expect(logInfoCalls).toContain("Executor mode: SDK");
		});

		test("passes verbose option to CLI executor", async () => {
			delete process.env.BMAD_USE_SDK;

			const executor = createExecutor({ verbose: true });
			const generator = executor.execute("test");

			// Consume generator
			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(mockExecuteClaudeCode).toHaveBeenCalledWith(
				"test",
				expect.objectContaining({ verbose: true }),
			);
		});

		test("passes verbose option to SDK executor", () => {
			process.env.BMAD_USE_SDK = "true";

			createExecutor({ verbose: true });

			expect(mockCreateOrchestrator).toHaveBeenCalledWith(
				expect.objectContaining({ verbose: true }),
			);
		});

		test("passes cliConfig to CLI executor", () => {
			delete process.env.BMAD_USE_SDK;

			const executor = createExecutor({
				cliConfig: { verbose: true },
			});

			expect(executor).toBeDefined();
		});

		test("passes sdkConfig to SDK executor", () => {
			process.env.BMAD_USE_SDK = "true";

			createExecutor({
				sdkConfig: { enableHooks: false },
			});

			expect(mockCreateOrchestrator).toHaveBeenCalledWith(
				expect.objectContaining({ enableHooks: false }),
			);
		});

		test("defaults to CLI mode when env var is not set", () => {
			delete process.env.BMAD_USE_SDK;

			createExecutor();

			expect(logInfoCalls).toContain("Executor mode: CLI");
			expect(mockCreateOrchestrator).not.toHaveBeenCalled();
		});
	});

	describe("executor functionality", () => {
		test("CLI executor executes prompts correctly", async () => {
			delete process.env.BMAD_USE_SDK;

			const executor = createExecutor();
			const generator = executor.execute("hello");

			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(mockExecuteClaudeCode).toHaveBeenCalledWith(
				"hello",
				expect.any(Object),
			);
		});

		test("SDK executor executes prompts correctly", async () => {
			process.env.BMAD_USE_SDK = "true";

			const executor = createExecutor();
			const generator = executor.execute("hello");

			let result = await generator.next();
			while (!result.done) {
				result = await generator.next();
			}

			expect(mockOrchestrator.execute).toHaveBeenCalledWith(
				"hello",
				expect.any(Object),
			);
		});
	});

	describe("CLI mode deprecation warning", () => {
		test("logs deprecation warning when BMAD_USE_SDK is not set", () => {
			delete process.env.BMAD_USE_SDK;

			createExecutor();

			expect(logWarnCalls.length).toBe(1);
			expect(logWarnCalls[0]).toContain("deprecated");
			expect(logWarnCalls[0]).toContain("v2.0.0");
			expect(logWarnCalls[0]).toContain("BMAD_USE_SDK=true");
		});

		test("logs deprecation warning when BMAD_USE_SDK is false", () => {
			process.env.BMAD_USE_SDK = "false";

			createExecutor();

			expect(logWarnCalls.length).toBe(1);
			expect(logWarnCalls[0]).toContain("deprecated");
		});

		test("does not log deprecation warning when BMAD_USE_SDK is true", () => {
			process.env.BMAD_USE_SDK = "true";

			createExecutor();

			expect(logWarnCalls.length).toBe(0);
		});

		test("logs warning only once per factory instantiation", () => {
			delete process.env.BMAD_USE_SDK;

			createExecutor();
			createExecutor();
			createExecutor();

			expect(logWarnCalls.length).toBe(1);
		});

		test("does not log warning when forceSDKMode is true", () => {
			delete process.env.BMAD_USE_SDK;

			createExecutor({ forceSDKMode: true });

			expect(logWarnCalls.length).toBe(0);
		});

		test("logs warning when forceSDKMode is false", () => {
			process.env.BMAD_USE_SDK = "true";

			createExecutor({ forceSDKMode: false });

			expect(logWarnCalls.length).toBe(1);
			expect(logWarnCalls[0]).toContain("deprecated");
		});

		test("resetDeprecationWarning allows warning to be shown again", () => {
			delete process.env.BMAD_USE_SDK;

			createExecutor();
			expect(logWarnCalls.length).toBe(1);

			resetDeprecationWarning();
			createExecutor();
			expect(logWarnCalls.length).toBe(2);
		});
	});
});
