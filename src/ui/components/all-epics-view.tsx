import { Box, Text } from "ink";
import { EpicProgress } from "./epic-progress";
import { MetricsPanel } from "./metrics-panel";
import type { PipelineState } from "../hooks/use-pipeline-state";

interface AllEpicsViewProps {
	/** Pipeline state for rendering */
	state: PipelineState;
}

/**
 * View component for all-epics mode.
 * Displays progress bars for each epic and overall metrics.
 *
 * @example
 * ```tsx
 * <AllEpicsView state={pipelineState} />
 * ```
 */
export function AllEpicsView({ state }: AllEpicsViewProps) {
	const totalStoriesAll = state.epics.reduce(
		(sum, epic) => sum + epic.storiesTotal,
		0,
	);
	const completedStoriesAll = state.epics.reduce(
		(sum, epic) => sum + epic.storiesCompleted,
		0,
	);

	// Extract current epic number from story key (e.g., "2-3-auth" -> 2)
	// Returns null if story key is missing or malformed
	const currentEpicNum = (() => {
		if (!state.currentStoryKey) return null;
		const parsed = Number.parseInt(state.currentStoryKey.split("-")[0] ?? "", 10);
		return Number.isNaN(parsed) ? null : parsed;
	})();

	return (
		<Box flexDirection="column">
			<Box flexDirection="column" paddingY={1}>
				{state.epics.length === 0 ? (
					<Text dimColor>No epics loaded</Text>
				) : (
					state.epics.map((epic) => (
						<EpicProgress
							key={epic.epicNumber}
							epicNumber={epic.epicNumber}
							title={epic.title}
							storiesCompleted={epic.storiesCompleted}
							storiesTotal={epic.storiesTotal}
						/>
					))
				)}
			</Box>

			{state.currentStoryKey && (
				<Box borderStyle="single" borderTop paddingX={1}>
					<Text>
						Current: Epic {currentEpicNum}, Story {state.currentStoryKey} (
						{state.currentPhase ?? "idle"})
					</Text>
				</Box>
			)}

			<MetricsPanel
				storiesCompleted={completedStoriesAll}
				totalStories={totalStoriesAll}
				currentPhase={state.currentPhase}
				totalCostUsd={state.totalCostUsd}
				durationMs={state.durationMs}
			/>
		</Box>
	);
}
