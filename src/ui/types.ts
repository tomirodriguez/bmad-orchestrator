// TUI-specific types
// Placeholder for future story types (display mode, etc.)

export type DisplayMode = 'single-epic' | 'all-epics'

export interface TUIConfig {
	epicNumber: number | null
	verbose: boolean
}
