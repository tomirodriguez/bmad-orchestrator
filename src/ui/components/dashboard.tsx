import { Box, Text } from "ink";
import type { ReactNode } from "react";

interface DashboardProps {
	/** Current epic number (null for all-epics mode) */
	epicNumber: number | null;
	/** Child components (StoryList, MetricsPanel, StatusBar) */
	children: ReactNode;
}

/**
 * Main dashboard layout component.
 * Provides a bordered container with header showing epic info.
 *
 * @example
 * ```tsx
 * <Dashboard epicNumber={2}>
 *   <StoryList stories={stories} />
 *   <MetricsPanel {...metrics} />
 *   <StatusBar isPaused={false} />
 * </Dashboard>
 * ```
 */
export function Dashboard({ epicNumber, children }: DashboardProps) {
	const headerText =
		epicNumber !== null
			? `BMAD Orchestrator - Epic ${epicNumber}`
			: "BMAD Orchestrator - All Epics";

	return (
		<Box flexDirection="column" borderStyle="round" paddingX={1}>
			<Box borderStyle="single" borderBottom>
				<Text bold>{headerText}</Text>
			</Box>
			{children}
		</Box>
	);
}
