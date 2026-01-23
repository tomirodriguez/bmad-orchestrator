// Entry point for TUI mode
// Uses Ink's render() function to mount the App component
// Export runWithTUI(config) for CLI integration in Story 10-6

import { render } from "ink";
import App from "./app";
import { createInitialState } from "./hooks/use-pipeline-state";

// Demo render with initial state for testing
// Story 10-6 will implement the full runWithTUI(config) function
const demoState = createInitialState();

const { waitUntilExit } = render(
	<App
		state={demoState}
		controller={undefined}
		onExit={() => process.exit(0)}
	/>,
);
await waitUntilExit();
