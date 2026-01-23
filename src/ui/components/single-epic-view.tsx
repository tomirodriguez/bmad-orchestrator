import { Box } from "ink";
import { StoryList } from "./story-list";
import { MetricsPanel } from "./metrics-panel";
import type { PipelineState } from "../hooks/use-pipeline-state";

interface SingleEpicViewProps {
	/** Pipeline state for rendering */
	state: PipelineState;
}

/**
 * View component for single-epic mode.
 * Displays story list with individual statuses and metrics panel.
 *
 * @example
 * ```tsx
 * <SingleEpicView state={pipelineState} />
 * ```
 */
export function SingleEpicView({ state }: SingleEpicViewProps) {
	return (
		<Box flexDirection="column">
			<StoryList
				stories={state.stories}
				currentStoryKey={state.currentStoryKey}
			/>
			<MetricsPanel
				storiesCompleted={state.storiesCompleted}
				totalStories={state.totalStories}
				currentPhase={state.currentPhase}
				totalCostUsd={state.totalCostUsd}
				durationMs={state.durationMs}
			/>
		</Box>
	);
}
