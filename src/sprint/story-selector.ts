import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import type { EpicMetadata } from "@/pipeline/events";
import type { ParsedStoryKey, SprintStatus, Story } from "./types";
import { STORY_KEY_PATTERN } from "./types";

/**
 * Parses a story key into its components
 *
 * Valid story keys follow the pattern: {epicNum}-{storyNum}-{title}
 * Examples: "1-1-project-scaffolding", "2-3-story-selector"
 *
 * @param key - The key from development_status
 * @returns Parsed story components or null if not a valid story key
 */
export function parseStoryKey(key: string): ParsedStoryKey | null {
	const match = key.match(STORY_KEY_PATTERN);
	if (!match) return null;

	// match[1], match[2], match[3] are guaranteed to exist when regex matches
	const epicNumberStr = match[1];
	const storyNumberStr = match[2];
	const title = match[3];

	// Validate captured groups exist (defensive coding)
	if (!epicNumberStr || !storyNumberStr || !title) return null;

	const epicNumber = parseInt(epicNumberStr, 10);
	const storyNumber = parseInt(storyNumberStr, 10);

	// Validate parsing succeeded
	if (Number.isNaN(epicNumber) || Number.isNaN(storyNumber)) return null;

	return { epicNumber, storyNumber, title };
}

/**
 * Gets the next story to process from sprint status
 *
 * Scans development_status entries in order and returns the first story
 * that matches the specified epic and has 'backlog' status.
 *
 * @param status - Parsed SprintStatus object
 * @param epicNumber - Epic number to filter by
 * @param verbose - Whether to enable debug logging
 * @returns The next Story to process or null if none available
 */
export function getNextStory(
	status: SprintStatus,
	epicNumber: number,
	verbose: boolean = false,
): Story | null {
	log.debug(`Scanning for next backlog story in Epic ${epicNumber}`, verbose);

	const entries = Object.entries(status.development_status);
	log.debug(`Found ${entries.length} entries in development_status`, verbose);

	for (const [key, storyStatus] of entries) {
		// Parse the key to check if it's a story
		const parsed = parseStoryKey(key);

		// Skip if not a valid story key (epic entries, retrospectives, etc.)
		if (!parsed) {
			log.debug(`Skipping non-story key: ${key}`, verbose);
			continue;
		}

		// Skip if not in the requested epic
		if (parsed.epicNumber !== epicNumber) {
			continue;
		}

		// Skip if not in backlog status
		if (storyStatus !== "backlog") {
			log.debug(`Skipping ${key} (status: ${storyStatus})`, verbose);
			continue;
		}

		// Found the next story!
		const story: Story = {
			key,
			epicNumber: parsed.epicNumber,
			storyNumber: parsed.storyNumber,
			title: parsed.title,
			status: storyStatus,
		};

		log.info(`Selected story: ${key}`);
		return story;
	}

	log.info(`No backlog stories found in Epic ${epicNumber}`);
	return null;
}

/**
 * Gets all backlog stories across all epics
 *
 * Scans development_status entries and returns all stories with 'backlog' status,
 * sorted by epic number first, then by story number.
 *
 * @param status - Parsed SprintStatus object
 * @param verbose - Whether to enable debug logging
 * @returns Array of Story objects sorted by epic then story number
 */
export function getAllBacklogStories(
	status: SprintStatus,
	verbose: boolean = false,
): Story[] {
	log.debug("Scanning for all backlog stories across all epics", verbose);

	const stories: Story[] = [];

	for (const [key, storyStatus] of Object.entries(status.development_status)) {
		const parsed = parseStoryKey(key);

		// Skip if not a valid story key (epic entries, retrospectives, etc.)
		if (!parsed) continue;

		// Only include backlog stories
		if (storyStatus !== "backlog") continue;

		stories.push({
			key,
			epicNumber: parsed.epicNumber,
			storyNumber: parsed.storyNumber,
			title: parsed.title,
			status: storyStatus,
		});
	}

	// Sort by epic number first, then story number (preserve sprint-status order)
	stories.sort((a, b) => {
		if (a.epicNumber !== b.epicNumber) {
			return a.epicNumber - b.epicNumber;
		}
		return a.storyNumber - b.storyNumber;
	});

	log.debug(`Found ${stories.length} backlog stories across all epics`, verbose);
	return stories;
}

/**
 * Validates that a story key exists in the specified epic
 *
 * Supports both full keys (e.g., "1-3-setup") and partial keys (e.g., "1-3")
 * for user convenience.
 *
 * @param status - Parsed SprintStatus object
 * @param epicNumber - Epic number to search within
 * @param storyKey - Full or partial story key to find
 * @param verbose - Whether to enable debug logging
 * @returns The matched Story
 * @throws OrchestratorError with STORY_NOT_FOUND if key not found
 */
export function validateStoryKeyInEpic(
	status: SprintStatus,
	epicNumber: number,
	storyKey: string,
	verbose: boolean = false,
): Story {
	log.debug(
		`Validating story key "${storyKey}" in Epic ${epicNumber}`,
		verbose,
	);

	// Get all stories for the epic
	const epicStories: Story[] = [];

	for (const [key, storyStatus] of Object.entries(status.development_status)) {
		const parsed = parseStoryKey(key);
		if (!parsed || parsed.epicNumber !== epicNumber) continue;

		epicStories.push({
			key,
			epicNumber: parsed.epicNumber,
			storyNumber: parsed.storyNumber,
			title: parsed.title,
			status: storyStatus,
		});
	}

	// Sort by story number
	epicStories.sort((a, b) => a.storyNumber - b.storyNumber);

	// Try exact match first
	const exactMatch = epicStories.find((s) => s.key === storyKey);
	if (exactMatch) {
		log.debug(`Found exact match: ${exactMatch.key}`, verbose);
		return exactMatch;
	}

	// Try partial match (e.g., "1-3" matches "1-3-setup")
	const partialMatch = epicStories.find((s) =>
		s.key.startsWith(`${storyKey}-`),
	);
	if (partialMatch) {
		log.debug(`Found partial match: ${partialMatch.key}`, verbose);
		return partialMatch;
	}

	// Not found - throw with available keys
	const availableKeys = epicStories.map((s) => s.key);
	throw new OrchestratorError(
		"STORY_NOT_FOUND",
		`Story "${storyKey}" not found in Epic ${epicNumber}. Available stories: ${availableKeys.join(", ")}`,
		{ storyKey, epicNumber, availableKeys },
	);
}

/**
 * Derives epic metadata from sprint status for TUI display.
 *
 * Groups all stories by epic number and calculates completion stats.
 * Epics are identified by entries starting with "epic-" prefix.
 *
 * @param status - Parsed SprintStatus object
 * @param verbose - Whether to enable debug logging
 * @returns Array of EpicMetadata sorted by epic number
 */
export function getEpicMetadata(
	status: SprintStatus,
	verbose: boolean = false,
): EpicMetadata[] {
	log.debug("Deriving epic metadata from sprint status", verbose);

	const epicMap = new Map<
		number,
		{ total: number; completed: number; title: string }
	>();

	// Scan all entries to count stories per epic
	for (const [key, storyStatus] of Object.entries(status.development_status)) {
		const parsed = parseStoryKey(key);

		// Skip if not a valid story key (epic entries, retrospectives, etc.)
		if (!parsed) continue;

		const { epicNumber } = parsed;
		const existing = epicMap.get(epicNumber) ?? {
			total: 0,
			completed: 0,
			title: `Epic ${epicNumber}`,
		};

		existing.total += 1;
		if (storyStatus === "done") {
			existing.completed += 1;
		}

		epicMap.set(epicNumber, existing);
	}

	// Convert to array sorted by epic number
	const epics: EpicMetadata[] = Array.from(epicMap.entries())
		.sort(([a], [b]) => a - b)
		.map(([epicNumber, data]) => ({
			epicNumber,
			title: data.title,
			storiesTotal: data.total,
			storiesCompleted: data.completed,
		}));

	log.debug(
		`Derived metadata for ${epics.length} epics: ${epics.map((e) => `Epic ${e.epicNumber} (${e.storiesCompleted}/${e.storiesTotal})`).join(", ")}`,
		verbose,
	);

	return epics;
}
