import { Box, Text } from "ink";
import { theme } from "../theme";

interface EpicProgressProps {
	/** Epic number (1-based) */
	epicNumber: number;
	/** Epic title for display */
	title: string;
	/** Number of completed stories */
	storiesCompleted: number;
	/** Total number of stories in epic */
	storiesTotal: number;
}

const PROGRESS_BAR_WIDTH = 10;
const TITLE_WIDTH = 20;

/**
 * Displays progress for a single epic as a progress bar.
 * Shows: Epic {n}: {title} [####____] {percentage}%
 *
 * @example
 * ```tsx
 * <EpicProgress
 *   epicNumber={2}
 *   title="Authentication"
 *   storiesCompleted={3}
 *   storiesTotal={6}
 * />
 * ```
 */
export function EpicProgress({
	epicNumber,
	title,
	storiesCompleted,
	storiesTotal,
}: EpicProgressProps) {
	const percentage =
		storiesTotal > 0
			? Math.round((storiesCompleted / storiesTotal) * 100)
			: 0;

	const filled = Math.round((percentage / 100) * PROGRESS_BAR_WIDTH);
	const empty = PROGRESS_BAR_WIDTH - filled;

	const displayTitle = title.length > TITLE_WIDTH
		? title.slice(0, TITLE_WIDTH - 1) + "…"
		: title.padEnd(TITLE_WIDTH);

	return (
		<Box gap={1}>
			<Text>Epic {epicNumber}:</Text>
			<Text>{displayTitle}</Text>
			<Text>[</Text>
			<Text color={theme.colors.done}>{"█".repeat(filled)}</Text>
			<Text color={theme.colors.backlog}>{"░".repeat(empty)}</Text>
			<Text>]</Text>
			<Text>{String(percentage).padStart(3)}%</Text>
		</Box>
	);
}
