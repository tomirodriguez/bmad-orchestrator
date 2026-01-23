// Root App component for TUI dashboard
// Composes Dashboard, StoryList, MetricsPanel, and StatusBar

import { Dashboard } from "./components/dashboard";
import { StoryList } from "./components/story-list";
import { MetricsPanel } from "./components/metrics-panel";
import { StatusBar } from "./components/status-bar";
import { useKeyboard } from "./hooks/use-keyboard";
import type { PipelineController } from "@/pipeline/control";
import type { PipelineState } from "./hooks/use-pipeline-state";

interface AppProps {
	/** Pipeline state for rendering */
	state: PipelineState;
	/** Optional pipeline controller for pause/resume */
	controller?: PipelineController;
	/** Callback for graceful exit */
	onExit: () => void;
}

/**
 * Main TUI App component.
 * Renders the complete dashboard with stories, metrics, and controls.
 *
 * @example
 * ```tsx
 * const { state, eventHandler } = usePipelineState();
 * const controller = createPipelineController({ eventHandler });
 *
 * render(
 *   <App
 *     state={state}
 *     controller={controller}
 *     onExit={() => process.exit(0)}
 *   />
 * );
 * ```
 */
export default function App({ state, controller, onExit }: AppProps) {
	useKeyboard({ controller, onExit });

	return (
		<Dashboard epicNumber={state.epicNumber}>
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
			<StatusBar isPaused={state.isPaused} />
		</Dashboard>
	);
}
