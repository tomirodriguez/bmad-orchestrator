import { Box, Text } from "ink";

interface StatusBarProps {
	/** Whether the pipeline is currently paused */
	isPaused: boolean;
}

/**
 * Displays keyboard hints and paused indicator at the bottom of the dashboard.
 *
 * @example
 * ```tsx
 * <StatusBar isPaused={true} />
 * // Renders: ⏸ PAUSED  [P] Pause  [R] Resume  [Q] Quit
 * ```
 */
export function StatusBar({ isPaused }: StatusBarProps) {
	return (
		<Box borderStyle="single" borderTop paddingX={1} gap={2}>
			{isPaused && (
				<Text color="yellow" bold>
					⏸ PAUSED
				</Text>
			)}
			<Text dimColor>[P] Pause</Text>
			<Text dimColor>[R] Resume</Text>
			<Text dimColor>[Q] Quit</Text>
		</Box>
	);
}
