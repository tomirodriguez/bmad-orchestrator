import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { unlink } from "node:fs/promises";
import { log } from "@/logger";
import type { ExecutionMetrics, ToolCallMetric } from "@/sdk/types";

/**
 * These tests will fail until metrics.ts is implemented (RED phase)
 */

// Import will fail until implementation exists
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
let createMetricsTracker: typeof import("@/sdk/metrics").createMetricsTracker;
let loadPersistedMetrics: typeof import("@/sdk/metrics").loadPersistedMetrics;

beforeEach(async () => {
	const metricsModule = await import("@/sdk/metrics");
	createMetricsTracker = metricsModule.createMetricsTracker;
	loadPersistedMetrics = metricsModule.loadPersistedMetrics;
});

function createMockExecutionMetrics(
	overrides: Partial<ExecutionMetrics> = {},
): ExecutionMetrics {
	return {
		sessionId: "test-session",
		startTime: new Date("2026-01-23T10:00:00Z"),
		endTime: new Date("2026-01-23T10:00:01Z"),
		durationMs: 1000,
		toolCalls: [],
		errors: [],
		totalCostUsd: 0.005,
		tokenUsage: { input: 100, output: 50 },
		...overrides,
	};
}

function createMockToolCall(
	overrides: Partial<ToolCallMetric> = {},
): ToolCallMetric {
	return {
		tool: "Write",
		input: {},
		success: true,
		latencyMs: 100,
		timestamp: new Date("2026-01-23T10:00:00Z"),
		...overrides,
	};
}

describe("createMetricsTracker", () => {
	test("returns valid tracker object with all required methods", () => {
		const tracker = createMetricsTracker();

		expect(tracker).toBeDefined();
		expect(typeof tracker.recordQuery).toBe("function");
		expect(typeof tracker.getMetricsSummary).toBe("function");
		expect(typeof tracker.alertIfCostExceeds).toBe("function");
		expect(typeof tracker.persistMetrics).toBe("function");
		expect(typeof tracker.logSummary).toBe("function");
		expect(typeof tracker.reset).toBe("function");
		expect(typeof tracker.getAgentMetrics).toBe("function");
		expect(typeof tracker.getToolMetrics).toBe("function");
	});

	test("accepts verbose config option", () => {
		const tracker = createMetricsTracker({ verbose: true });
		expect(tracker).toBeDefined();
	});

	test("accepts outputPath config option", () => {
		const tracker = createMetricsTracker({
			outputPath: "/tmp/custom-metrics.json",
		});
		expect(tracker).toBeDefined();
	});

	test("accepts costAlertThreshold config option", () => {
		const tracker = createMetricsTracker({ costAlertThreshold: 1.0 });
		expect(tracker).toBeDefined();
	});

	test("logs initialization message", () => {
		const infoSpy = spyOn(log, "info");
		createMetricsTracker();
		expect(infoSpy).toHaveBeenCalledWith(
			expect.stringContaining("Metrics tracker initialized"),
		);
		infoSpy.mockRestore();
	});
});

describe("recordQuery", () => {
	test("updates query list and increments totalQueries", () => {
		const tracker = createMetricsTracker();
		const mockMetrics = createMockExecutionMetrics();

		tracker.recordQuery(mockMetrics, "Test prompt");
		const summary = tracker.getMetricsSummary();

		expect(summary.totalQueries).toBe(1);
		expect(summary.totalCostUsd).toBe(0.005);
	});

	test("accumulates cost from multiple queries", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.01 }),
			"Prompt 1",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.02 }),
			"Prompt 2",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.03 }),
			"Prompt 3",
		);

		const summary = tracker.getMetricsSummary();
		expect(summary.totalQueries).toBe(3);
		expect(summary.totalCostUsd).toBeCloseTo(0.06, 4);
	});

	test("accumulates token usage from multiple queries", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ tokenUsage: { input: 100, output: 50 } }),
			"Prompt 1",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ tokenUsage: { input: 200, output: 100 } }),
			"Prompt 2",
		);

		const summary = tracker.getMetricsSummary();
		expect(summary.tokenUsage.input).toBe(300);
		expect(summary.tokenUsage.output).toBe(150);
		expect(summary.tokenUsage.total).toBe(450);
	});

	test("updates agent metrics when agentName is provided", () => {
		const tracker = createMetricsTracker();
		const mockMetrics = createMockExecutionMetrics({ totalCostUsd: 0.01 });

		tracker.recordQuery(mockMetrics, "Test prompt", "dev");
		const summary = tracker.getMetricsSummary();

		expect(summary.byAgent).toHaveLength(1);
		expect(summary.byAgent[0].agentName).toBe("dev");
		expect(summary.byAgent[0].invocationCount).toBe(1);
		expect(summary.byAgent[0].totalCostUsd).toBe(0.01);
	});

	test("accumulates agent metrics across multiple calls", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.01, durationMs: 1000 }),
			"Prompt 1",
			"dev",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.02, durationMs: 2000 }),
			"Prompt 2",
			"dev",
		);

		const summary = tracker.getMetricsSummary();
		const devAgent = summary.byAgent.find((a) => a.agentName === "dev");

		expect(devAgent).toBeDefined();
		expect(devAgent?.invocationCount).toBe(2);
		expect(devAgent?.totalCostUsd).toBeCloseTo(0.03, 4);
		expect(devAgent?.avgDurationMs).toBe(1500);
	});

	test("tracks multiple agents separately", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.01 }),
			"Prompt 1",
			"dev",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.02 }),
			"Prompt 2",
			"pm",
		);

		const summary = tracker.getMetricsSummary();

		expect(summary.byAgent).toHaveLength(2);
		const devAgent = summary.byAgent.find((a) => a.agentName === "dev");
		const pmAgent = summary.byAgent.find((a) => a.agentName === "pm");

		expect(devAgent?.totalCostUsd).toBe(0.01);
		expect(pmAgent?.totalCostUsd).toBe(0.02);
	});

	test("tracks errors from execution metrics", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({
				errors: ["Error 1", "Error 2"],
			}),
			"Test prompt",
		);

		const summary = tracker.getMetricsSummary();
		expect(summary.totalErrors).toBe(2);
		expect(summary.errorMessages).toContain("Error 1");
		expect(summary.errorMessages).toContain("Error 2");
	});
});

describe("tool metrics aggregation", () => {
	test("tracks tool call counts", () => {
		const tracker = createMetricsTracker();

		const mockMetrics = createMockExecutionMetrics({
			toolCalls: [
				createMockToolCall({ tool: "Write" }),
				createMockToolCall({ tool: "Write" }),
				createMockToolCall({ tool: "Read" }),
			],
		});

		tracker.recordQuery(mockMetrics, "Test");
		const summary = tracker.getMetricsSummary();

		expect(summary.totalToolCalls).toBe(3);

		const writeTool = summary.byTool.find((t) => t.toolName === "Write");
		const readTool = summary.byTool.find((t) => t.toolName === "Read");

		expect(writeTool?.callCount).toBe(2);
		expect(readTool?.callCount).toBe(1);
	});

	test("calculates success rate correctly", () => {
		const tracker = createMetricsTracker();

		const mockMetrics = createMockExecutionMetrics({
			toolCalls: [
				createMockToolCall({ tool: "Write", success: true }),
				createMockToolCall({ tool: "Write", success: true }),
				createMockToolCall({ tool: "Write", success: false }),
			],
		});

		tracker.recordQuery(mockMetrics, "Test");
		const summary = tracker.getMetricsSummary();

		const writeTool = summary.byTool.find((t) => t.toolName === "Write");
		expect(writeTool).toBeDefined();
		expect(writeTool?.callCount).toBe(3);
		expect(writeTool?.successCount).toBe(2);
		expect(writeTool?.failureCount).toBe(1);
	});

	test("calculates average latency correctly", () => {
		const tracker = createMetricsTracker();

		const mockMetrics = createMockExecutionMetrics({
			toolCalls: [
				createMockToolCall({ tool: "Write", latencyMs: 100 }),
				createMockToolCall({ tool: "Write", latencyMs: 200 }),
				createMockToolCall({ tool: "Write", latencyMs: 300 }),
			],
		});

		tracker.recordQuery(mockMetrics, "Test");
		const summary = tracker.getMetricsSummary();

		const writeTool = summary.byTool.find((t) => t.toolName === "Write");
		expect(writeTool?.avgLatencyMs).toBe(200); // (100+200+300)/3
		expect(writeTool?.totalLatencyMs).toBe(600);
	});

	test("handles tool calls without latency", () => {
		const tracker = createMetricsTracker();

		const mockMetrics = createMockExecutionMetrics({
			toolCalls: [
				createMockToolCall({ tool: "Write", latencyMs: undefined }),
				createMockToolCall({ tool: "Write", latencyMs: 200 }),
			],
		});

		tracker.recordQuery(mockMetrics, "Test");
		const summary = tracker.getMetricsSummary();

		const writeTool = summary.byTool.find((t) => t.toolName === "Write");
		expect(writeTool?.callCount).toBe(2);
		// avgLatencyMs should only count calls with latency
		expect(writeTool?.avgLatencyMs).toBe(200);
	});
});

describe("getAgentMetrics", () => {
	test("returns Map of agent metrics", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.01 }),
			"P1",
			"dev",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.02 }),
			"P2",
			"pm",
		);

		const agentMetrics = tracker.getAgentMetrics();

		expect(agentMetrics).toBeInstanceOf(Map);
		expect(agentMetrics.size).toBe(2);
		expect(agentMetrics.get("dev")?.totalCostUsd).toBe(0.01);
		expect(agentMetrics.get("pm")?.totalCostUsd).toBe(0.02);
	});
});

describe("getToolMetrics", () => {
	test("returns Map of tool metrics", () => {
		const tracker = createMetricsTracker();

		const mockMetrics = createMockExecutionMetrics({
			toolCalls: [
				createMockToolCall({ tool: "Write" }),
				createMockToolCall({ tool: "Read" }),
			],
		});

		tracker.recordQuery(mockMetrics, "Test");
		const toolMetrics = tracker.getToolMetrics();

		expect(toolMetrics).toBeInstanceOf(Map);
		expect(toolMetrics.size).toBe(2);
		expect(toolMetrics.get("Write")?.callCount).toBe(1);
		expect(toolMetrics.get("Read")?.callCount).toBe(1);
	});
});

describe("getMetricsSummary", () => {
	test("returns all expected fields with correct types", () => {
		const tracker = createMetricsTracker();
		const summary = tracker.getMetricsSummary();

		expect(summary).toHaveProperty("sessionCount");
		expect(summary).toHaveProperty("startTime");
		expect(summary).toHaveProperty("totalDurationMs");
		expect(summary).toHaveProperty("totalQueries");
		expect(summary).toHaveProperty("totalCostUsd");
		expect(summary).toHaveProperty("totalToolCalls");
		expect(summary).toHaveProperty("tokenUsage");
		expect(summary.tokenUsage).toHaveProperty("input");
		expect(summary.tokenUsage).toHaveProperty("output");
		expect(summary.tokenUsage).toHaveProperty("total");
		expect(summary).toHaveProperty("byAgent");
		expect(summary).toHaveProperty("byTool");
		expect(summary).toHaveProperty("totalErrors");
		expect(summary).toHaveProperty("errorMessages");
	});

	test("returns empty arrays for byAgent and byTool when no data", () => {
		const tracker = createMetricsTracker();
		const summary = tracker.getMetricsSummary();

		expect(summary.byAgent).toEqual([]);
		expect(summary.byTool).toEqual([]);
	});

	test("sorts byAgent by cost descending", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.01 }),
			"P1",
			"dev",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.05 }),
			"P2",
			"pm",
		);
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.02 }),
			"P3",
			"architect",
		);

		const summary = tracker.getMetricsSummary();

		expect(summary.byAgent[0].agentName).toBe("pm"); // 0.05 (highest)
		expect(summary.byAgent[1].agentName).toBe("architect"); // 0.02
		expect(summary.byAgent[2].agentName).toBe("dev"); // 0.01 (lowest)
	});

	test("sorts byTool by call count descending", () => {
		const tracker = createMetricsTracker();

		const mockMetrics = createMockExecutionMetrics({
			toolCalls: [
				createMockToolCall({ tool: "Write" }),
				createMockToolCall({ tool: "Read" }),
				createMockToolCall({ tool: "Read" }),
				createMockToolCall({ tool: "Read" }),
				createMockToolCall({ tool: "Edit" }),
				createMockToolCall({ tool: "Edit" }),
			],
		});

		tracker.recordQuery(mockMetrics, "Test");
		const summary = tracker.getMetricsSummary();

		expect(summary.byTool[0].toolName).toBe("Read"); // 3 calls (highest)
		expect(summary.byTool[1].toolName).toBe("Edit"); // 2 calls
		expect(summary.byTool[2].toolName).toBe("Write"); // 1 call (lowest)
	});
});

describe("alertIfCostExceeds", () => {
	test("logs warning when threshold exceeded and returns true", () => {
		const warnSpy = spyOn(log, "warn");
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 1.5 }),
			"Test",
		);
		const alerted = tracker.alertIfCostExceeds(1.0);

		expect(alerted).toBe(true);
		expect(warnSpy).toHaveBeenCalledWith(
			expect.stringContaining("Cost threshold exceeded"),
		);
		warnSpy.mockRestore();
	});

	test("returns false when under threshold and does not log", () => {
		const warnSpy = spyOn(log, "warn");
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.05 }),
			"Test",
		);
		const alerted = tracker.alertIfCostExceeds(1.0);

		expect(alerted).toBe(false);
		expect(warnSpy).not.toHaveBeenCalled();
		warnSpy.mockRestore();
	});

	test("returns false when cost equals threshold", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 1.0 }),
			"Test",
		);
		const alerted = tracker.alertIfCostExceeds(1.0);

		expect(alerted).toBe(false);
	});
});

describe("persistMetrics", () => {
	const testOutputPath = "/tmp/test-metrics.json";

	afterEach(async () => {
		try {
			await unlink(testOutputPath);
		} catch {
			// File may not exist
		}
		try {
			await unlink(`${testOutputPath}.tmp`);
		} catch {
			// Temp file may not exist
		}
	});

	test("writes metrics to JSON file", async () => {
		const tracker = createMetricsTracker({ outputPath: testOutputPath });

		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.01 }),
			"Test prompt",
			"dev",
		);

		await tracker.persistMetrics();

		const file = Bun.file(testOutputPath);
		const exists = await file.exists();
		expect(exists).toBe(true);

		const content = await file.json();
		expect(content.version).toBe("1.0");
		expect(content.summary.totalQueries).toBe(1);
		expect(content.summary.totalCostUsd).toBe(0.01);
		expect(content.queries).toHaveLength(1);
	});

	test("includes generatedAt timestamp", async () => {
		const tracker = createMetricsTracker({ outputPath: testOutputPath });
		await tracker.persistMetrics();

		const content = await Bun.file(testOutputPath).json();
		expect(content.generatedAt).toBeDefined();
		expect(new Date(content.generatedAt).getTime()).not.toBeNaN();
	});

	test("includes projectName from config", async () => {
		const tracker = createMetricsTracker({
			outputPath: testOutputPath,
			projectName: "test-project",
		});
		await tracker.persistMetrics();

		const content = await Bun.file(testOutputPath).json();
		expect(content.projectName).toBe("test-project");
	});
});

describe("loadPersistedMetrics", () => {
	const testOutputPath = "/tmp/test-load-metrics.json";

	afterEach(async () => {
		try {
			await unlink(testOutputPath);
		} catch {
			// File may not exist
		}
	});

	test("reads metrics from JSON file", async () => {
		// First write some metrics
		const tracker = createMetricsTracker({ outputPath: testOutputPath });
		tracker.recordQuery(
			createMockExecutionMetrics({ totalCostUsd: 0.015 }),
			"Test",
		);
		await tracker.persistMetrics();

		// Then load them
		const loaded = await loadPersistedMetrics(testOutputPath);

		expect(loaded).not.toBeNull();
		expect(loaded?.version).toBe("1.0");
		expect(loaded?.summary.totalCostUsd).toBe(0.015);
	});

	test("returns null when file does not exist", async () => {
		const loaded = await loadPersistedMetrics("/tmp/nonexistent-metrics.json");
		expect(loaded).toBeNull();
	});
});

describe("logSummary", () => {
	test("calls log.info with formatted summary", () => {
		const infoSpy = spyOn(log, "info");
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({
				totalCostUsd: 0.0523,
				toolCalls: [createMockToolCall(), createMockToolCall()],
			}),
			"Test",
		);

		tracker.logSummary();

		expect(infoSpy).toHaveBeenCalledWith(
			expect.stringContaining("SDK Session Complete"),
		);
		expect(infoSpy).toHaveBeenCalledWith(expect.stringContaining("0.0523"));
		expect(infoSpy).toHaveBeenCalledWith(expect.stringContaining("1 queries"));
		expect(infoSpy).toHaveBeenCalledWith(
			expect.stringContaining("2 tool calls"),
		);
		infoSpy.mockRestore();
	});
});

describe("reset", () => {
	test("clears all tracked state", () => {
		const tracker = createMetricsTracker();

		tracker.recordQuery(
			createMockExecutionMetrics({
				totalCostUsd: 0.05,
				toolCalls: [createMockToolCall()],
				errors: ["Test error"],
			}),
			"Test",
			"dev",
		);

		// Verify data exists before reset
		let summary = tracker.getMetricsSummary();
		expect(summary.totalQueries).toBe(1);
		expect(summary.totalCostUsd).toBe(0.05);
		expect(summary.byAgent).toHaveLength(1);
		expect(summary.byTool).toHaveLength(1);

		// Reset
		tracker.reset();

		// Verify all state is cleared
		summary = tracker.getMetricsSummary();
		expect(summary.totalQueries).toBe(0);
		expect(summary.totalCostUsd).toBe(0);
		expect(summary.byAgent).toHaveLength(0);
		expect(summary.byTool).toHaveLength(0);
		expect(summary.totalErrors).toBe(0);
		expect(summary.errorMessages).toHaveLength(0);
	});

	test("resets session startTime", () => {
		const tracker = createMetricsTracker();

		const summaryBefore = tracker.getMetricsSummary();
		const startTimeBefore = summaryBefore.startTime;

		// Small delay to ensure different timestamp
		Bun.sleepSync(10);

		tracker.reset();

		const summaryAfter = tracker.getMetricsSummary();
		expect(summaryAfter.startTime.getTime()).toBeGreaterThan(
			startTimeBefore.getTime(),
		);
	});
});
