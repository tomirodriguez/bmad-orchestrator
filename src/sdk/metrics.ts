/**
 * Metrics & Cost Tracking Module
 *
 * Provides comprehensive metrics collection and cost tracking for SDK operations.
 * Captures per-query, per-agent, and per-tool metrics with persistence support.
 *
 * @module sdk/metrics
 */

import { rename } from "node:fs/promises";
import { z } from "zod";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import type { ExecutionMetrics, ToolCallMetric } from "@/sdk/types";

// ============================================================================
// Types
// ============================================================================

/**
 * Metrics for a single query execution
 */
export interface QueryMetrics {
	sessionId: string;
	prompt: string;
	agentName?: string;
	durationMs: number;
	tokens: {
		input: number;
		output: number;
	};
	costUsd: number;
	timestamp: Date;
	success: boolean;
	errorCount: number;
}

/**
 * Aggregated metrics per agent
 */
export interface AgentMetrics {
	agentName: string;
	invocationCount: number;
	totalCostUsd: number;
	avgDurationMs: number;
	successRate: number;
	lastInvoked: Date;
}

/**
 * Aggregated metrics per tool
 */
export interface ToolMetrics {
	toolName: string;
	callCount: number;
	successCount: number;
	failureCount: number;
	avgLatencyMs: number;
	totalLatencyMs: number;
}

/**
 * Complete metrics summary
 */
export interface MetricsSummary {
	sessionCount: number;
	startTime: Date;
	endTime?: Date;
	totalDurationMs: number;
	totalQueries: number;
	totalCostUsd: number;
	totalToolCalls: number;
	tokenUsage: {
		input: number;
		output: number;
		total: number;
	};
	byAgent: AgentMetrics[];
	byTool: ToolMetrics[];
	totalErrors: number;
	errorMessages: string[];
}

/**
 * Persisted metrics format (JSON file)
 */
export interface PersistedMetrics {
	version: "1.0";
	generatedAt: string;
	projectName: string;
	summary: MetricsSummary;
	queries: QueryMetrics[];
}

/**
 * Configuration for MetricsTracker
 */
export interface MetricsTrackerConfig {
	verbose?: boolean;
	outputPath?: string;
	costAlertThreshold?: number;
	projectName?: string;
}

/**
 * MetricsTracker interface
 */
export interface MetricsTracker {
	recordQuery(
		metrics: ExecutionMetrics,
		prompt: string,
		agentName?: string,
	): void;
	getMetricsSummary(): MetricsSummary;
	getAgentMetrics(): Map<string, AgentMetrics>;
	getToolMetrics(): Map<string, ToolMetrics>;
	alertIfCostExceeds(threshold: number): boolean;
	persistMetrics(): Promise<void>;
	logSummary(): void;
	reset(): void;
}

// ============================================================================
// Internal State Types
// ============================================================================

interface InternalAgentState {
	invocationCount: number;
	totalCostUsd: number;
	totalDurationMs: number;
	successCount: number;
	failureCount: number;
	lastInvoked: Date;
}

interface InternalToolState {
	callCount: number;
	successCount: number;
	failureCount: number;
	totalLatencyMs: number;
	callsWithLatency: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

const MAX_PROMPT_LENGTH = 100;
const DEFAULT_OUTPUT_PATH = "_bmad-output/sdk-metrics.json";

function truncatePrompt(prompt: string): string {
	if (prompt.length <= MAX_PROMPT_LENGTH) {
		return prompt;
	}
	return `${prompt.slice(0, MAX_PROMPT_LENGTH)}...`;
}

function formatDuration(ms: number): string {
	if (ms < 1000) return `${ms}ms`;
	if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
	return `${(ms / 60000).toFixed(1)}m`;
}

function createDefaultAgentState(timestamp: Date): InternalAgentState {
	return {
		invocationCount: 0,
		totalCostUsd: 0,
		totalDurationMs: 0,
		successCount: 0,
		failureCount: 0,
		lastInvoked: timestamp,
	};
}

function createDefaultToolState(): InternalToolState {
	return {
		callCount: 0,
		successCount: 0,
		failureCount: 0,
		totalLatencyMs: 0,
		callsWithLatency: 0,
	};
}

function toAgentMetrics(
	agentName: string,
	state: InternalAgentState,
): AgentMetrics {
	const totalCalls = state.successCount + state.failureCount;
	return {
		agentName,
		invocationCount: state.invocationCount,
		totalCostUsd: state.totalCostUsd,
		avgDurationMs:
			state.invocationCount > 0
				? Math.round(state.totalDurationMs / state.invocationCount)
				: 0,
		successRate: totalCalls > 0 ? state.successCount / totalCalls : 1,
		lastInvoked: state.lastInvoked,
	};
}

function toToolMetrics(toolName: string, state: InternalToolState): ToolMetrics {
	return {
		toolName,
		callCount: state.callCount,
		successCount: state.successCount,
		failureCount: state.failureCount,
		avgLatencyMs:
			state.callsWithLatency > 0
				? Math.round(state.totalLatencyMs / state.callsWithLatency)
				: 0,
		totalLatencyMs: state.totalLatencyMs,
	};
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Creates a new metrics tracker instance
 *
 * @param config - Optional configuration for the tracker
 * @returns MetricsTracker instance
 */
export function createMetricsTracker(
	config?: MetricsTrackerConfig,
): MetricsTracker {
	const verbose = config?.verbose ?? false;
	const outputPath = config?.outputPath ?? DEFAULT_OUTPUT_PATH;
	const projectName = config?.projectName ?? "unknown";

	// Internal state
	let queries: QueryMetrics[] = [];
	let agentMetrics: Map<string, InternalAgentState> = new Map();
	let toolMetrics: Map<string, InternalToolState> = new Map();
	let errorMessages: string[] = [];
	let sessionStartTime = new Date();
	let sessionCount = 1;
	let totalTokensInput = 0;
	let totalTokensOutput = 0;

	log.info("Metrics tracker initialized");

	function recordQuery(
		metrics: ExecutionMetrics,
		prompt: string,
		agentName?: string,
	): void {
		const timestamp = new Date();
		const durationMs = metrics.durationMs ?? 0;
		const hasErrors = metrics.errors.length > 0;

		// Create query record
		const queryRecord: QueryMetrics = {
			sessionId: metrics.sessionId,
			prompt: truncatePrompt(prompt),
			agentName,
			durationMs,
			tokens: {
				input: metrics.tokenUsage.input,
				output: metrics.tokenUsage.output,
			},
			costUsd: metrics.totalCostUsd,
			timestamp,
			success: !hasErrors,
			errorCount: metrics.errors.length,
		};

		queries.push(queryRecord);

		// Update token totals
		totalTokensInput += metrics.tokenUsage.input;
		totalTokensOutput += metrics.tokenUsage.output;

		// Update error tracking
		if (metrics.errors.length > 0) {
			errorMessages = [...errorMessages, ...metrics.errors];
		}

		// Update agent metrics if agentName provided
		if (agentName !== undefined) {
			const existingState =
				agentMetrics.get(agentName) ?? createDefaultAgentState(timestamp);

			agentMetrics.set(agentName, {
				invocationCount: existingState.invocationCount + 1,
				totalCostUsd: existingState.totalCostUsd + metrics.totalCostUsd,
				totalDurationMs: existingState.totalDurationMs + durationMs,
				successCount: existingState.successCount + (hasErrors ? 0 : 1),
				failureCount: existingState.failureCount + (hasErrors ? 1 : 0),
				lastInvoked: timestamp,
			});
		}

		// Update tool metrics
		for (const toolCall of metrics.toolCalls) {
			updateToolMetrics(toolCall);
		}

		log.debug(`Recorded query: ${metrics.sessionId}`, verbose);
	}

	function updateToolMetrics(toolCall: ToolCallMetric): void {
		const toolName = toolCall.tool;
		const existingState = toolMetrics.get(toolName) ?? createDefaultToolState();

		const hasLatency = toolCall.latencyMs !== undefined;
		const latencyMs = toolCall.latencyMs ?? 0;

		toolMetrics.set(toolName, {
			callCount: existingState.callCount + 1,
			successCount: existingState.successCount + (toolCall.success ? 1 : 0),
			failureCount: existingState.failureCount + (toolCall.success ? 0 : 1),
			totalLatencyMs: existingState.totalLatencyMs + latencyMs,
			callsWithLatency: existingState.callsWithLatency + (hasLatency ? 1 : 0),
		});
	}

	function getAgentMetricsMap(): Map<string, AgentMetrics> {
		const result = new Map<string, AgentMetrics>();
		for (const [name, state] of agentMetrics) {
			result.set(name, toAgentMetrics(name, state));
		}
		return result;
	}

	function getToolMetricsMap(): Map<string, ToolMetrics> {
		const result = new Map<string, ToolMetrics>();
		for (const [name, state] of toolMetrics) {
			result.set(name, toToolMetrics(name, state));
		}
		return result;
	}

	function getMetricsSummary(): MetricsSummary {
		const now = new Date();
		const totalDurationMs = now.getTime() - sessionStartTime.getTime();

		// Convert and sort agents by cost descending
		const agentsList: AgentMetrics[] = [];
		for (const [name, state] of agentMetrics) {
			agentsList.push(toAgentMetrics(name, state));
		}
		agentsList.sort((a, b) => b.totalCostUsd - a.totalCostUsd);

		// Convert and sort tools by call count descending
		const toolsList: ToolMetrics[] = [];
		for (const [name, state] of toolMetrics) {
			toolsList.push(toToolMetrics(name, state));
		}
		toolsList.sort((a, b) => b.callCount - a.callCount);

		// Calculate total tool calls
		let totalToolCalls = 0;
		for (const tool of toolsList) {
			totalToolCalls += tool.callCount;
		}

		// Calculate total cost
		let totalCostUsd = 0;
		for (const query of queries) {
			totalCostUsd += query.costUsd;
		}

		return {
			sessionCount,
			startTime: sessionStartTime,
			endTime: now,
			totalDurationMs,
			totalQueries: queries.length,
			totalCostUsd,
			totalToolCalls,
			tokenUsage: {
				input: totalTokensInput,
				output: totalTokensOutput,
				total: totalTokensInput + totalTokensOutput,
			},
			byAgent: agentsList,
			byTool: toolsList,
			totalErrors: errorMessages.length,
			errorMessages: [...errorMessages],
		};
	}

	function alertIfCostExceeds(threshold: number): boolean {
		const summary = getMetricsSummary();
		if (summary.totalCostUsd > threshold) {
			log.warn(
				`Cost threshold exceeded: $${summary.totalCostUsd.toFixed(4)} > $${threshold.toFixed(4)}`,
			);
			return true;
		}
		return false;
	}

	async function persistMetrics(): Promise<void> {
		const summary = getMetricsSummary();
		const tempPath = `${outputPath}.tmp`;

		const data: PersistedMetrics = {
			version: "1.0",
			generatedAt: new Date().toISOString(),
			projectName,
			summary,
			queries: [...queries],
		};

		const content = JSON.stringify(data, null, 2);

		try {
			await Bun.write(tempPath, content);
			await rename(tempPath, outputPath);
			log.debug(`Metrics persisted to ${outputPath}`, verbose);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : "Unknown error";
			throw new OrchestratorError(
				"FILE_WRITE_ERROR",
				`Failed to persist metrics: ${errorMessage}`,
				{
					outputPath,
					error: errorMessage,
				},
			);
		}
	}

	function logSummary(): void {
		const summary = getMetricsSummary();
		const durationStr = formatDuration(summary.totalDurationMs);

		log.info(
			`SDK Session Complete: $${summary.totalCostUsd.toFixed(4)} total cost, ${summary.totalQueries} queries, ${summary.totalToolCalls} tool calls (${durationStr})`,
		);

		if (summary.byAgent.length > 0) {
			const topAgent = summary.byAgent[0];
			log.info(
				`Top agent: ${topAgent.agentName} ($${topAgent.totalCostUsd.toFixed(4)}, ${topAgent.invocationCount} invocations)`,
			);
		}
	}

	function reset(): void {
		queries = [];
		agentMetrics = new Map();
		toolMetrics = new Map();
		errorMessages = [];
		sessionStartTime = new Date();
		sessionCount += 1;
		totalTokensInput = 0;
		totalTokensOutput = 0;
		log.debug("Metrics tracker reset", verbose);
	}

	return {
		recordQuery,
		getMetricsSummary,
		getAgentMetrics: getAgentMetricsMap,
		getToolMetrics: getToolMetricsMap,
		alertIfCostExceeds,
		persistMetrics,
		logSummary,
		reset,
	};
}

// ============================================================================
// Zod Schemas for Validation
// ============================================================================

const queryMetricsSchema = z.object({
	sessionId: z.string(),
	prompt: z.string(),
	agentName: z.string().optional(),
	durationMs: z.number(),
	tokens: z.object({
		input: z.number(),
		output: z.number(),
	}),
	costUsd: z.number(),
	timestamp: z.coerce.date(),
	success: z.boolean(),
	errorCount: z.number(),
});

const agentMetricsSchema = z.object({
	agentName: z.string(),
	invocationCount: z.number(),
	totalCostUsd: z.number(),
	avgDurationMs: z.number(),
	successRate: z.number(),
	lastInvoked: z.coerce.date(),
});

const toolMetricsSchema = z.object({
	toolName: z.string(),
	callCount: z.number(),
	successCount: z.number(),
	failureCount: z.number(),
	avgLatencyMs: z.number(),
	totalLatencyMs: z.number(),
});

const metricsSummarySchema = z.object({
	sessionCount: z.number(),
	startTime: z.coerce.date(),
	endTime: z.coerce.date().optional(),
	totalDurationMs: z.number(),
	totalQueries: z.number(),
	totalCostUsd: z.number(),
	totalToolCalls: z.number(),
	tokenUsage: z.object({
		input: z.number(),
		output: z.number(),
		total: z.number(),
	}),
	byAgent: z.array(agentMetricsSchema),
	byTool: z.array(toolMetricsSchema),
	totalErrors: z.number(),
	errorMessages: z.array(z.string()),
});

const persistedMetricsSchema = z.object({
	version: z.literal("1.0"),
	generatedAt: z.string(),
	projectName: z.string(),
	summary: metricsSummarySchema,
	queries: z.array(queryMetricsSchema),
});

// ============================================================================
// Load Persisted Metrics
// ============================================================================

/**
 * Loads previously persisted metrics from a JSON file
 *
 * @param path - Path to the metrics JSON file
 * @returns Persisted metrics or null if file doesn't exist
 */
export async function loadPersistedMetrics(
	path: string,
): Promise<PersistedMetrics | null> {
	const file = Bun.file(path);
	const exists = await file.exists();

	if (!exists) {
		return null;
	}

	try {
		const content = await file.json();
		const result = persistedMetricsSchema.safeParse(content);
		if (result.success) {
			return result.data;
		}
		return null;
	} catch {
		return null;
	}
}
