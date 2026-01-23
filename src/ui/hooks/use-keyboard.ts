import { useInput } from "ink";
import type { PipelineController } from "@/pipeline/control";

/**
 * Options for the keyboard hook
 */
export interface UseKeyboardOptions {
	/**
	 * Optional pipeline controller for pause/resume functionality.
	 * When undefined, pause/resume keys are no-ops.
	 */
	controller: PipelineController | undefined;

	/**
	 * Callback for graceful exit.
	 * Called when 'q' key is pressed.
	 */
	onExit: () => void;
}

/**
 * Hook for handling keyboard shortcuts in TUI mode.
 *
 * Key bindings:
 * - 'p' - Pause pipeline execution
 * - 'r' - Resume pipeline execution
 * - 'q' - Quit (graceful exit)
 *
 * @param options - Keyboard hook options
 *
 * @example
 * ```tsx
 * function App() {
 *   const controller = createPipelineController();
 *
 *   useKeyboard({
 *     controller,
 *     onExit: () => process.exit(0)
 *   });
 *
 *   return <Dashboard />;
 * }
 * ```
 */
export function useKeyboard({ controller, onExit }: UseKeyboardOptions): void {
	useInput((input) => {
		if (input === "p" && controller) {
			controller.pause();
		}
		if (input === "r" && controller) {
			controller.resume();
		}
		if (input === "q") {
			onExit();
		}
	});
}
