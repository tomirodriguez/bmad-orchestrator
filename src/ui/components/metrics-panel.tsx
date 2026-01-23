import { Box, Text } from "ink";
import type { Phase } from "@/pipeline/types";

interface MetricsPanelProps {
	/** Number of stories completed */
	storiesCompleted: number;
	/** Total number of stories */
	totalStories: number;
	/** Current phase being executed (null when idle) */
	currentPhase: Phase | null;
	/** Total cost in USD */
	totalCostUsd: number;
	/** Total duration in milliseconds */
	durationMs: number;
}

/**
 * Formats duration in milliseconds to "Xm Ys" format.
 */
function formatDuration(ms: number): string {
	const totalSeconds = Math.floor(ms / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes}m ${seconds}s`;
}

/**
 * Formats cost as USD with 4 decimal places.
 */
function formatCost(usd: number): string {
	return `$${usd.toFixed(4)}`;
}

/**
 * Displays pipeline metrics: progress, phase, cost, and duration.
 *
 * @example
 * ```tsx
 * <MetricsPanel
 *   storiesCompleted={2}
 *   totalStories={5}
 *   currentPhase="dev-story"
 *   totalCostUsd={0.0234}
 *   durationMs={754000}
 * />
 * ```
 */
export function MetricsPanel({
	storiesCompleted,
	totalStories,
	currentPhase,
	totalCostUsd,
	durationMs,
}: MetricsPanelProps) {
	return (
		<Box flexDirection="column" borderStyle="single" borderTop paddingX={1}>
			<Box gap={2}>
				<Text>
					Progress: {storiesCompleted}/{totalStories} stories
				</Text>
				<Text dimColor>│</Text>
				<Text>Phase: {currentPhase ?? "idle"}</Text>
			</Box>
			<Box gap={2}>
				<Text>Cost: {formatCost(totalCostUsd)}</Text>
				<Text dimColor>│</Text>
				<Text>Duration: {formatDuration(durationMs)}</Text>
			</Box>
		</Box>
	);
}
