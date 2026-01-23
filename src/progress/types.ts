import type { Phase } from "@/pipeline/types";

/**
 * Current state of pipeline execution for persistence
 */
export interface ProgressState {
	/** Epic number being processed (null when processing all epics) */
	epicNumber: number | null;
	/** Key of the last successfully completed story */
	lastCompletedStoryKey: string;
	/** Current phase when progress was saved (null if between stories) */
	currentPhase: Phase | null;
	/** ISO timestamp of when progress was saved */
	timestamp: string;
	/** Total count of stories completed in this run */
	storiesCompleted: number;
}
