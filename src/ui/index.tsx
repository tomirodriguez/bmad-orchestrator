// Entry point for TUI mode
// Uses Ink's render() function to mount the App component
// Export runWithTUI(config) for CLI integration in Story 10-6

import { render } from 'ink'
import App from './app'

// Basic render for testing this story
const { waitUntilExit } = render(<App />)
await waitUntilExit()
