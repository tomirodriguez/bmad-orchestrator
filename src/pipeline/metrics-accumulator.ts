import type { PhaseMetrics, PhaseResult, PipelineMetrics } from "@/pipeline/types";

/**
 * Interface for pipeline metrics accumulator
 */
export interface PipelineMetricsAccumulator {
	/** Record metrics from a phase execution result */
	recordPhase(result: PhaseResult): void;
	/** Get cumulative metrics summary */
	getSummary(): PipelineMetrics;
}

/**
 * Creates a pipeline metrics accumulator for tracking cumulative metrics
 * across all phases in a pipeline execution.
 *
 * Handles both SDK mode (with metrics) and CLI mode (without metrics).
 * CLI mode phases contribute duration but zero cost/tokens.
 */
export function createPipelineMetricsAccumulator(): PipelineMetricsAccumulator {
	const phaseMetrics: PhaseMetrics[] = [];

	function recordPhase(result: PhaseResult): void {
		const metrics = result.metrics;

		const phaseEntry: PhaseMetrics = {
			phase: result.phase,
			sessionId: metrics?.sessionId,
			costUsd: metrics?.totalCostUsd ?? 0,
			tokensInput: metrics?.tokenUsage.input ?? 0,
			tokensOutput: metrics?.tokenUsage.output ?? 0,
			toolCalls: metrics?.toolCalls.length ?? 0,
			durationMs: result.durationMs ?? 0,
		};

		phaseMetrics.push(phaseEntry);
	}

	function getSummary(): PipelineMetrics {
		let totalCostUsd = 0;
		let totalTokensInput = 0;
		let totalTokensOutput = 0;
		let totalToolCalls = 0;

		for (const pm of phaseMetrics) {
			totalCostUsd += pm.costUsd;
			totalTokensInput += pm.tokensInput;
			totalTokensOutput += pm.tokensOutput;
			totalToolCalls += pm.toolCalls;
		}

		return {
			totalCostUsd,
			totalTokensInput,
			totalTokensOutput,
			totalToolCalls,
			phaseMetrics: [...phaseMetrics],
		};
	}

	return { recordPhase, getSummary };
}
