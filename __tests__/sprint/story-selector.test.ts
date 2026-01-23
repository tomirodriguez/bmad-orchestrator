import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import {
	getAllBacklogStories,
	getNextStory,
	parseStoryKey,
	validateStoryKeyInEpic,
} from "@/sprint/story-selector";
import type { SprintStatus } from "@/sprint/types";

describe("sprint/story-selector", () => {
	describe("parseStoryKey", () => {
		test("parses valid story key with single digit numbers", () => {
			const result = parseStoryKey("1-1-project-scaffolding");
			expect(result).toEqual({
				epicNumber: 1,
				storyNumber: 1,
				title: "project-scaffolding",
			});
		});

		test("parses valid story key with multi-digit numbers", () => {
			const result = parseStoryKey("12-34-some-feature");
			expect(result).toEqual({
				epicNumber: 12,
				storyNumber: 34,
				title: "some-feature",
			});
		});

		test("parses story key with simple title", () => {
			const result = parseStoryKey("2-3-selector");
			expect(result).toEqual({
				epicNumber: 2,
				storyNumber: 3,
				title: "selector",
			});
		});

		test("parses story key with complex title containing hyphens", () => {
			const result = parseStoryKey("1-2-core-error-logging-infrastructure");
			expect(result).toEqual({
				epicNumber: 1,
				storyNumber: 2,
				title: "core-error-logging-infrastructure",
			});
		});

		test("returns null for epic key", () => {
			expect(parseStoryKey("epic-1")).toBeNull();
			expect(parseStoryKey("epic-12")).toBeNull();
		});

		test("returns null for retrospective key", () => {
			expect(parseStoryKey("epic-1-retrospective")).toBeNull();
			expect(parseStoryKey("epic-12-retrospective")).toBeNull();
		});

		test("returns null for invalid format - no hyphens", () => {
			expect(parseStoryKey("invalid")).toBeNull();
		});

		test("returns null for invalid format - single segment", () => {
			expect(parseStoryKey("123")).toBeNull();
		});

		test("returns null for invalid format - two segments", () => {
			expect(parseStoryKey("1-2")).toBeNull();
		});

		test("returns null for invalid format - non-numeric epic", () => {
			expect(parseStoryKey("abc-1-title")).toBeNull();
		});

		test("returns null for invalid format - non-numeric story", () => {
			expect(parseStoryKey("1-abc-title")).toBeNull();
		});

		test("returns null for empty string", () => {
			expect(parseStoryKey("")).toBeNull();
		});
	});

	describe("getNextStory", () => {
		let infoSpy: ReturnType<typeof spyOn>;
		let debugSpy: ReturnType<typeof spyOn>;

		const mockStatus: SprintStatus = {
			generated: "2026-01-22",
			project: "test-project",
			tracking_system: "file-system",
			story_location: "_bmad-output/implementation-artifacts",
			development_status: {
				"epic-1": "in-progress",
				"1-1-setup": "done",
				"1-2-config": "backlog",
				"1-3-logger": "backlog",
				"epic-1-retrospective": "optional",
				"epic-2": "backlog",
				"2-1-cli": "done",
				"2-2-reader": "done",
				"2-3-selector": "backlog",
				"epic-2-retrospective": "optional",
			},
		};

		beforeEach(() => {
			infoSpy = spyOn(log, "info");
			debugSpy = spyOn(log, "debug");
		});

		afterEach(() => {
			infoSpy.mockRestore();
			debugSpy.mockRestore();
		});

		test("returns first backlog story in specified epic", () => {
			const story = getNextStory(mockStatus, 1);

			expect(story).toMatchObject({
				key: "1-2-config",
				epicNumber: 1,
				storyNumber: 2,
				title: "config",
				status: "backlog",
			});
		});

		test("filters by epic number correctly", () => {
			const story = getNextStory(mockStatus, 2);

			expect(story).toMatchObject({
				key: "2-3-selector",
				epicNumber: 2,
			});
		});

		test("returns null when no backlog stories in specified epic", () => {
			const statusNoBacklog: SprintStatus = {
				...mockStatus,
				development_status: {
					"epic-3": "backlog",
					"3-1-feature": "done",
					"3-2-another": "in-progress",
					"3-3-third": "review",
				},
			};
			const story = getNextStory(statusNoBacklog, 3);

			expect(story).toBeNull();
		});

		test("returns null when epic has no stories", () => {
			const statusEmptyEpic: SprintStatus = {
				...mockStatus,
				development_status: {
					"epic-5": "backlog",
					"epic-5-retrospective": "optional",
				},
			};
			const story = getNextStory(statusEmptyEpic, 5);

			expect(story).toBeNull();
		});

		test("preserves order - returns first backlog story", () => {
			const statusMultipleBacklog: SprintStatus = {
				...mockStatus,
				development_status: {
					"1-1-first": "done",
					"1-2-second": "backlog",
					"1-3-third": "backlog",
					"1-4-fourth": "backlog",
				},
			};
			const story = getNextStory(statusMultipleBacklog, 1);

			expect(story).toMatchObject({ key: "1-2-second" });
		});

		test("skips epic entries when selecting stories", () => {
			const story = getNextStory(mockStatus, 1);

			// Should return 1-2-config, not 'epic-1'
			expect(story).toMatchObject({ key: "1-2-config" });
			expect(story?.key).not.toMatch(/^epic-/);
		});

		test("skips retrospective entries when selecting stories", () => {
			const statusWithRetro: SprintStatus = {
				...mockStatus,
				development_status: {
					"epic-1": "in-progress",
					"epic-1-retrospective": "optional",
					"1-1-story": "backlog",
				},
			};
			const story = getNextStory(statusWithRetro, 1);

			expect(story).toMatchObject({ key: "1-1-story" });
		});

		test("logs selected story with log.info", () => {
			getNextStory(mockStatus, 2);

			expect(infoSpy).toHaveBeenCalledWith("Selected story: 2-3-selector");
		});

		test("logs when no backlog stories found with log.info", () => {
			const statusNone: SprintStatus = {
				...mockStatus,
				development_status: {
					"9-1-only": "done",
				},
			};
			getNextStory(statusNone, 9);

			expect(infoSpy).toHaveBeenCalledWith(
				"No backlog stories found in Epic 9",
			);
		});

		test("logs debug info when verbose is true", () => {
			getNextStory(mockStatus, 1, true);

			expect(debugSpy).toHaveBeenCalledWith(
				"Scanning for next backlog story in Epic 1",
				true,
			);
			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringMatching(/Found \d+ entries in development_status/),
				true,
			);
		});

		test("does not log debug info when verbose is false", () => {
			getNextStory(mockStatus, 1, false);

			// Debug should be called with verbose=false, which won't output
			expect(debugSpy).toHaveBeenCalledWith(
				"Scanning for next backlog story in Epic 1",
				false,
			);
		});

		test("handles empty development_status", () => {
			const emptyStatus: SprintStatus = {
				...mockStatus,
				development_status: {},
			};
			const story = getNextStory(emptyStatus, 1);

			expect(story).toBeNull();
		});

		test("skips stories not in backlog status", () => {
			const statusVariousStates: SprintStatus = {
				...mockStatus,
				development_status: {
					"4-1-done": "done",
					"4-2-in-progress": "in-progress",
					"4-3-review": "review",
					"4-4-ready-for-dev": "ready-for-dev",
					"4-5-backlog": "backlog",
				},
			};
			const story = getNextStory(statusVariousStates, 4);

			expect(story).toMatchObject({ key: "4-5-backlog" });
		});

		test("handles mixed epic and story entries in order", () => {
			const mixedStatus: SprintStatus = {
				...mockStatus,
				development_status: {
					"epic-1": "in-progress",
					"1-1-first": "done",
					"epic-1-retrospective": "optional",
					"1-2-second": "backlog",
					"1-3-third": "backlog",
				},
			};
			const story = getNextStory(mixedStatus, 1);

			expect(story).toMatchObject({ key: "1-2-second" });
		});
	});

	describe("validateStoryKeyInEpic", () => {
		let infoSpy: ReturnType<typeof spyOn>;
		let debugSpy: ReturnType<typeof spyOn>;

		const mockStatusForValidation: SprintStatus = {
			generated: "2026-01-22",
			project: "test-project",
			tracking_system: "file-system",
			story_location: "_bmad-output/implementation-artifacts",
			development_status: {
				"epic-1": "in-progress",
				"1-1-setup": "done",
				"1-2-config": "done",
				"1-3-logging": "backlog",
				"epic-1-retrospective": "optional",
				"epic-2": "in-progress",
				"2-1-cli": "done",
				"2-2-reader": "backlog",
			},
		};

		beforeEach(() => {
			infoSpy = spyOn(log, "info");
			debugSpy = spyOn(log, "debug");
		});

		afterEach(() => {
			infoSpy.mockRestore();
			debugSpy.mockRestore();
		});

		test("finds story by full key", () => {
			const story = validateStoryKeyInEpic(
				mockStatusForValidation,
				1,
				"1-3-logging",
				false,
			);
			expect(story.key).toBe("1-3-logging");
			expect(story.epicNumber).toBe(1);
			expect(story.storyNumber).toBe(3);
			expect(story.title).toBe("logging");
		});

		test('finds story by partial key (e.g., "1-3" matches "1-3-logging")', () => {
			const story = validateStoryKeyInEpic(
				mockStatusForValidation,
				1,
				"1-3",
				false,
			);
			expect(story.key).toBe("1-3-logging");
		});

		test("returns correct story status", () => {
			const story = validateStoryKeyInEpic(
				mockStatusForValidation,
				1,
				"1-1-setup",
				false,
			);
			expect(story.status).toBe("done");
		});

		test("throws STORY_NOT_FOUND for invalid key", () => {
			expect(() =>
				validateStoryKeyInEpic(mockStatusForValidation, 1, "1-99", false),
			).toThrow(OrchestratorError);
		});

		test("throws STORY_NOT_FOUND with correct error code", () => {
			let thrownError: unknown;
			try {
				validateStoryKeyInEpic(mockStatusForValidation, 1, "1-99", false);
			} catch (error) {
				thrownError = error;
			}
			expect(thrownError).toBeInstanceOf(OrchestratorError);
			if (thrownError instanceof OrchestratorError) {
				expect(thrownError.code).toBe("STORY_NOT_FOUND");
			}
		});

		test("throws STORY_NOT_FOUND with availableKeys in context", () => {
			let thrownError: unknown;
			try {
				validateStoryKeyInEpic(mockStatusForValidation, 1, "1-99", false);
			} catch (error) {
				thrownError = error;
			}
			expect(thrownError).toBeInstanceOf(OrchestratorError);
			if (thrownError instanceof OrchestratorError) {
				expect(thrownError.context?.availableKeys).toContain("1-1-setup");
				expect(thrownError.context?.availableKeys).toContain("1-2-config");
				expect(thrownError.context?.availableKeys).toContain("1-3-logging");
			}
		});

		test("throws STORY_NOT_FOUND when key is for wrong epic", () => {
			// 2-1-cli exists but is in Epic 2, not Epic 1
			expect(() =>
				validateStoryKeyInEpic(mockStatusForValidation, 1, "2-1-cli", false),
			).toThrow(OrchestratorError);

			let thrownError: unknown;
			try {
				validateStoryKeyInEpic(mockStatusForValidation, 1, "2-1-cli", false);
			} catch (error) {
				thrownError = error;
			}
			if (thrownError instanceof OrchestratorError) {
				expect(thrownError.code).toBe("STORY_NOT_FOUND");
			}
		});

		test("throws STORY_NOT_FOUND for partial key in wrong epic", () => {
			// 2-1 matches 2-1-cli but searching in Epic 1
			expect(() =>
				validateStoryKeyInEpic(mockStatusForValidation, 1, "2-1", false),
			).toThrow(OrchestratorError);
		});

		test("logs debug info when verbose is true", () => {
			validateStoryKeyInEpic(mockStatusForValidation, 1, "1-2-config", true);

			expect(debugSpy).toHaveBeenCalledWith(
				'Validating story key "1-2-config" in Epic 1',
				true,
			);
		});

		test("error message contains available story keys", () => {
			let thrownError: unknown;
			try {
				validateStoryKeyInEpic(
					mockStatusForValidation,
					1,
					"invalid-key",
					false,
				);
			} catch (error) {
				thrownError = error;
			}
			expect(thrownError).toBeInstanceOf(OrchestratorError);
			if (thrownError instanceof OrchestratorError) {
				expect(thrownError.message).toContain("1-1-setup");
				expect(thrownError.message).toContain("1-2-config");
				expect(thrownError.message).toContain("1-3-logging");
			}
		});

		test("works with Epic 2 stories", () => {
			const story = validateStoryKeyInEpic(
				mockStatusForValidation,
				2,
				"2-2-reader",
				false,
			);
			expect(story.key).toBe("2-2-reader");
			expect(story.epicNumber).toBe(2);
		});

		test("partial match finds correct story when multiple could match prefix", () => {
			const statusWithSimilarKeys: SprintStatus = {
				...mockStatusForValidation,
				development_status: {
					"epic-3": "in-progress",
					"3-1-setup": "done",
					"3-10-extra": "backlog", // 3-1 prefix could partially match this
					"3-11-more": "backlog",
				},
			};

			// "3-1" should match "3-1-setup" exactly with "-" suffix, not "3-10-extra"
			const story = validateStoryKeyInEpic(
				statusWithSimilarKeys,
				3,
				"3-1",
				false,
			);
			expect(story.key).toBe("3-1-setup");
		});
	});

	describe("getAllBacklogStories", () => {
		let infoSpy: ReturnType<typeof spyOn>;
		let debugSpy: ReturnType<typeof spyOn>;

		const mockStatusMultipleEpics: SprintStatus = {
			generated: "2026-01-22",
			project: "test-project",
			tracking_system: "file-system",
			story_location: "_bmad-output/implementation-artifacts",
			development_status: {
				"epic-1": "in-progress",
				"1-1-setup": "done",
				"1-2-config": "backlog",
				"1-3-logger": "backlog",
				"epic-1-retrospective": "optional",
				"epic-2": "backlog",
				"2-1-cli": "done",
				"2-2-reader": "backlog",
				"2-3-selector": "backlog",
				"epic-2-retrospective": "optional",
				"epic-3": "backlog",
				"3-1-first": "backlog",
			},
		};

		beforeEach(() => {
			infoSpy = spyOn(log, "info");
			debugSpy = spyOn(log, "debug");
		});

		afterEach(() => {
			infoSpy.mockRestore();
			debugSpy.mockRestore();
		});

		test("returns all backlog stories across all epics (AC 9.5 #2)", () => {
			const stories = getAllBacklogStories(mockStatusMultipleEpics);

			// Should return all backlog stories: 1-2, 1-3, 2-2, 2-3, 3-1
			expect(stories).toHaveLength(5);
			const keys = stories.map((s) => s.key);
			expect(keys).toContain("1-2-config");
			expect(keys).toContain("1-3-logger");
			expect(keys).toContain("2-2-reader");
			expect(keys).toContain("2-3-selector");
			expect(keys).toContain("3-1-first");
		});

		test("sorts stories by epic number then story number (AC 9.5 #3)", () => {
			const stories = getAllBacklogStories(mockStatusMultipleEpics);

			// Verify order: 1-2, 1-3, 2-2, 2-3, 3-1
			expect(stories[0]?.key).toBe("1-2-config");
			expect(stories[1]?.key).toBe("1-3-logger");
			expect(stories[2]?.key).toBe("2-2-reader");
			expect(stories[3]?.key).toBe("2-3-selector");
			expect(stories[4]?.key).toBe("3-1-first");
		});

		test("skips non-backlog stories (done, in-progress, review)", () => {
			const statusWithVariousStates: SprintStatus = {
				generated: "2026-01-22",
				project: "test-project",
				tracking_system: "file-system",
				story_location: "_bmad-output/implementation-artifacts",
				development_status: {
					"1-1-done": "done",
					"1-2-progress": "in-progress",
					"1-3-review": "review",
					"1-4-backlog": "backlog",
					"2-1-ready": "ready-for-dev",
					"2-2-backlog": "backlog",
				},
			};

			const stories = getAllBacklogStories(statusWithVariousStates);

			// Should only return backlog stories
			expect(stories).toHaveLength(2);
			expect(stories[0]?.key).toBe("1-4-backlog");
			expect(stories[1]?.key).toBe("2-2-backlog");
		});

		test("skips epic entries and retrospectives", () => {
			const stories = getAllBacklogStories(mockStatusMultipleEpics);

			// Should not include epic keys or retrospectives
			const keys = stories.map((s) => s.key);
			expect(keys.some((k) => k.startsWith("epic-"))).toBe(false);
			expect(keys.some((k) => k.includes("retrospective"))).toBe(false);
		});

		test("returns empty array when no backlog stories exist", () => {
			const statusNoBacklog: SprintStatus = {
				generated: "2026-01-22",
				project: "test-project",
				tracking_system: "file-system",
				story_location: "_bmad-output/implementation-artifacts",
				development_status: {
					"epic-1": "done",
					"1-1-setup": "done",
					"1-2-config": "done",
				},
			};

			const stories = getAllBacklogStories(statusNoBacklog);

			expect(stories).toHaveLength(0);
		});

		test("logs debug info when verbose is true", () => {
			getAllBacklogStories(mockStatusMultipleEpics, true);

			expect(debugSpy).toHaveBeenCalledWith(
				"Scanning for all backlog stories across all epics",
				true,
			);
			expect(debugSpy).toHaveBeenCalledWith(
				expect.stringMatching(/Found \d+ backlog stories across all epics/),
				true,
			);
		});

		test("returns stories with correct Story structure", () => {
			const stories = getAllBacklogStories(mockStatusMultipleEpics);

			// Check first story has all required fields
			expect(stories[0]).toMatchObject({
				key: "1-2-config",
				epicNumber: 1,
				storyNumber: 2,
				title: "config",
				status: "backlog",
			});
		});

		test("handles empty development_status", () => {
			const emptyStatus: SprintStatus = {
				generated: "2026-01-22",
				project: "test-project",
				tracking_system: "file-system",
				story_location: "_bmad-output/implementation-artifacts",
				development_status: {},
			};

			const stories = getAllBacklogStories(emptyStatus);

			expect(stories).toHaveLength(0);
		});
	});
});
