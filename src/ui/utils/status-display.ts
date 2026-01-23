import { theme } from "../theme";

type StatusKey = keyof typeof theme.colors;

/**
 * Maps raw status strings to theme keys.
 * Handles various status formats including aliases.
 */
function normalizeStatus(status: string): StatusKey {
	const mapping: Record<string, StatusKey> = {
		backlog: "backlog",
		"ready-for-dev": "readyForDev",
		"in-progress": "inProgress",
		creating: "inProgress", // Alias for in-progress
		review: "review",
		done: "done",
		error: "error",
	};

	return mapping[status] ?? "backlog";
}

/**
 * Returns the appropriate symbol for a story status.
 *
 * @param status - The story status string
 * @returns Unicode symbol for display
 *
 * @example
 * ```ts
 * getStatusSymbol('done')       // "✓"
 * getStatusSymbol('in-progress') // "⟳"
 * getStatusSymbol('error')      // "✗"
 * ```
 */
export function getStatusSymbol(status: string): string {
	const key = normalizeStatus(status);
	return theme.symbols[key];
}

/**
 * Returns the appropriate color for a story status.
 *
 * @param status - The story status string
 * @returns Color name for Ink Text component
 *
 * @example
 * ```ts
 * getStatusColor('done')       // "green"
 * getStatusColor('in-progress') // "yellow"
 * getStatusColor('error')      // "red"
 * ```
 */
export function getStatusColor(status: string): string {
	const key = normalizeStatus(status);
	return theme.colors[key];
}
