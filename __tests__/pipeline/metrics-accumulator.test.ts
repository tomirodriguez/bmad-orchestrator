import { describe, expect, test } from "bun:test";
import { createPipelineMetricsAccumulator } from "@/pipeline/metrics-accumulator";
import type { PhaseResult } from "@/pipeline/types";
import type { ExecutionMetrics } from "@/sdk/types";

describe("createPipelineMetricsAccumulator", () => {
	test("initializes with empty metrics", () => {
		const accumulator = createPipelineMetricsAccumulator();
		const summary = accumulator.getSummary();

		expect(summary.totalCostUsd).toBe(0);
		expect(summary.totalTokensInput).toBe(0);
		expect(summary.totalTokensOutput).toBe(0);
		expect(summary.totalToolCalls).toBe(0);
		expect(summary.phaseMetrics).toHaveLength(0);
	});

	test("records phase with SDK metrics", () => {
		const accumulator = createPipelineMetricsAccumulator();

		const metrics: ExecutionMetrics = {
			sessionId: "test-session",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [{ tool: "Read", input: {}, success: true, timestamp: new Date() }],
			errors: [],
		};

		const result: PhaseResult = {
			phase: "create-story",
			success: true,
			output: "test output",
			durationMs: 1000,
			metrics,
		};

		accumulator.recordPhase(result);
		const summary = accumulator.getSummary();

		expect(summary.totalCostUsd).toBe(0.05);
		expect(summary.totalTokensInput).toBe(1000);
		expect(summary.totalTokensOutput).toBe(500);
		expect(summary.totalToolCalls).toBe(1);
		expect(summary.phaseMetrics).toHaveLength(1);
		expect(summary.phaseMetrics[0]?.sessionId).toBe("test-session");
		expect(summary.phaseMetrics[0]?.phase).toBe("create-story");
	});

	test("records phase without metrics (CLI mode)", () => {
		const accumulator = createPipelineMetricsAccumulator();

		const result: PhaseResult = {
			phase: "dev-story",
			success: true,
			output: "test output",
			durationMs: 2000,
			// metrics undefined - CLI mode
		};

		accumulator.recordPhase(result);
		const summary = accumulator.getSummary();

		expect(summary.totalCostUsd).toBe(0);
		expect(summary.totalTokensInput).toBe(0);
		expect(summary.totalTokensOutput).toBe(0);
		expect(summary.totalToolCalls).toBe(0);
		expect(summary.phaseMetrics).toHaveLength(1);
		expect(summary.phaseMetrics[0]?.durationMs).toBe(2000);
		expect(summary.phaseMetrics[0]?.sessionId).toBeUndefined();
	});

	test("accumulates multiple phases with SDK metrics", () => {
		const accumulator = createPipelineMetricsAccumulator();

		// Record 3 phases with different costs
		const phases = ["create-story", "dev-story", "code-review"] as const;
		for (const phase of phases) {
			const metrics: ExecutionMetrics = {
				sessionId: `session-${phase}`,
				startTime: new Date(),
				totalCostUsd: 0.02,
				tokenUsage: { input: 500, output: 250 },
				toolCalls: [
					{ tool: "Read", input: {}, success: true, timestamp: new Date() },
					{ tool: "Write", input: {}, success: true, timestamp: new Date() },
				],
				errors: [],
			};

			accumulator.recordPhase({
				phase,
				success: true,
				output: "",
				durationMs: 1000,
				metrics,
			});
		}

		const summary = accumulator.getSummary();

		expect(summary.totalCostUsd).toBeCloseTo(0.06, 10);
		expect(summary.totalTokensInput).toBe(1500);
		expect(summary.totalTokensOutput).toBe(750);
		expect(summary.totalToolCalls).toBe(6);
		expect(summary.phaseMetrics).toHaveLength(3);
	});

	test("handles mixed SDK and CLI mode phases", () => {
		const accumulator = createPipelineMetricsAccumulator();

		// Phase 1: SDK mode
		const sdkMetrics: ExecutionMetrics = {
			sessionId: "sdk-session",
			startTime: new Date(),
			totalCostUsd: 0.10,
			tokenUsage: { input: 2000, output: 1000 },
			toolCalls: [
				{ tool: "Read", input: {}, success: true, timestamp: new Date() },
			],
			errors: [],
		};

		accumulator.recordPhase({
			phase: "create-story",
			success: true,
			output: "sdk output",
			durationMs: 5000,
			metrics: sdkMetrics,
		});

		// Phase 2: CLI mode (no metrics)
		accumulator.recordPhase({
			phase: "dev-story",
			success: true,
			output: "cli output",
			durationMs: 3000,
			// No metrics
		});

		// Phase 3: SDK mode
		const sdkMetrics2: ExecutionMetrics = {
			sessionId: "sdk-session-2",
			startTime: new Date(),
			totalCostUsd: 0.05,
			tokenUsage: { input: 1000, output: 500 },
			toolCalls: [],
			errors: [],
		};

		accumulator.recordPhase({
			phase: "code-review",
			success: true,
			output: "sdk output 2",
			durationMs: 2000,
			metrics: sdkMetrics2,
		});

		const summary = accumulator.getSummary();

		// Only SDK phases contribute to totals
		expect(summary.totalCostUsd).toBeCloseTo(0.15, 10);
		expect(summary.totalTokensInput).toBe(3000);
		expect(summary.totalTokensOutput).toBe(1500);
		expect(summary.totalToolCalls).toBe(1);
		expect(summary.phaseMetrics).toHaveLength(3);

		// Verify individual phase metrics
		expect(summary.phaseMetrics[0]?.sessionId).toBe("sdk-session");
		expect(summary.phaseMetrics[1]?.sessionId).toBeUndefined();
		expect(summary.phaseMetrics[2]?.sessionId).toBe("sdk-session-2");
	});

	test("getSummary returns copy of phaseMetrics array", () => {
		const accumulator = createPipelineMetricsAccumulator();

		accumulator.recordPhase({
			phase: "create-story",
			success: true,
			output: "",
			durationMs: 1000,
		});

		const summary1 = accumulator.getSummary();
		const summary2 = accumulator.getSummary();

		// Should be different array instances
		expect(summary1.phaseMetrics).not.toBe(summary2.phaseMetrics);
		// But same content
		expect(summary1.phaseMetrics).toEqual(summary2.phaseMetrics);
	});

	test("preserves phase order in phaseMetrics", () => {
		const accumulator = createPipelineMetricsAccumulator();

		const phases = ["create-story", "dev-story", "code-review"] as const;
		for (const phase of phases) {
			accumulator.recordPhase({
				phase,
				success: true,
				output: "",
				durationMs: 1000,
			});
		}

		const summary = accumulator.getSummary();

		expect(summary.phaseMetrics[0]?.phase).toBe("create-story");
		expect(summary.phaseMetrics[1]?.phase).toBe("dev-story");
		expect(summary.phaseMetrics[2]?.phase).toBe("code-review");
	});
});
