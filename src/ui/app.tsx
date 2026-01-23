// Root App component for TUI dashboard
// Composes Dashboard, views, and StatusBar with mode detection

import { Dashboard } from "./components/dashboard";
import { SingleEpicView } from "./components/single-epic-view";
import { AllEpicsView } from "./components/all-epics-view";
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
 * Detects display mode and renders the appropriate view:
 * - Single Epic View when epicNumber is set
 * - All Epics View when epicNumber is null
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

	// Mode detection: epicNumber !== null = single epic, null = all epics
	const isSingleEpicMode = state.epicNumber !== null;

	return (
		<Dashboard epicNumber={state.epicNumber}>
			{isSingleEpicMode ? (
				<SingleEpicView state={state} />
			) : (
				<AllEpicsView state={state} />
			)}
			<StatusBar isPaused={state.isPaused} />
		</Dashboard>
	);
}
