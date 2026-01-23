import { Box, Text } from "ink";
import Spinner from "ink-spinner";
import { getStatusSymbol, getStatusColor } from "../utils/status-display";
import type { StoryState } from "../hooks/use-pipeline-state";

interface StoryListProps {
	/** List of stories to display */
	stories: StoryState[];
	/** Currently active story key (for spinner display) */
	currentStoryKey: string | null;
}

/**
 * Displays a list of stories with their status symbols and colors.
 * Shows a spinner for the currently active in-progress story.
 *
 * @example
 * ```tsx
 * <StoryList
 *   stories={[
 *     { key: "2-1-auth", title: "Auth", status: "done" },
 *     { key: "2-2-login", title: "Login", status: "in-progress", currentPhase: "dev-story" }
 *   ]}
 *   currentStoryKey="2-2-login"
 * />
 * ```
 */
export function StoryList({ stories, currentStoryKey }: StoryListProps) {
	if (stories.length === 0) {
		return (
			<Box paddingY={1}>
				<Text dimColor>No stories loaded</Text>
			</Box>
		);
	}

	return (
		<Box flexDirection="column" paddingY={1}>
			<Text bold>Stories:</Text>
			{stories.map((story) => {
				const isActive = story.key === currentStoryKey;
				const isInProgress = story.status === "in-progress";
				const symbol = getStatusSymbol(story.status);
				const color = getStatusColor(story.status);
				const phaseDisplay = story.currentPhase ?? story.status;
				// Only show title if it differs from key (avoids duplication)
				const showTitle = story.title !== story.key;

				return (
					<Box key={story.key} gap={1}>
						{isActive && isInProgress ? (
							<Text color={color}>
								<Spinner type="dots" />
							</Text>
						) : (
							<Text color={color}>{symbol}</Text>
						)}
						<Text>{story.key}</Text>
						{showTitle && <Text dimColor>{story.title}</Text>}
						<Text color={color}>{phaseDisplay}</Text>
					</Box>
				);
			})}
		</Box>
	);
}
