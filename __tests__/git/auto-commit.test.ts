import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { commitStory } from "@/git/auto-commit";
import * as logger from "@/logger";

const TEST_DIR = resolve("__tests__/fixtures/temp-git-test");

describe("git/auto-commit", () => {
	let logInfoSpy: ReturnType<typeof spyOn>;
	let logWarnSpy: ReturnType<typeof spyOn>;
	let logDebugSpy: ReturnType<typeof spyOn>;

	beforeEach(() => {
		logInfoSpy = spyOn(logger.log, "info");
		logWarnSpy = spyOn(logger.log, "warn");
		logDebugSpy = spyOn(logger.log, "debug");
	});

	afterEach(() => {
		logInfoSpy.mockRestore();
		logWarnSpy.mockRestore();
		logDebugSpy.mockRestore();
	});

	describe("commitStory", () => {
		test("exports commitStory function", () => {
			expect(typeof commitStory).toBe("function");
		});

		test("returns null in test environment (safe mode)", async () => {
			// In test environment, commitStory should return null without doing git operations
			const result = await commitStory("1-1-test", "Test Story", false);
			expect(result).toBeNull();
		});

		test("logs test mode skip message", async () => {
			await commitStory("1-1-test", "Test Story", true);

			expect(logDebugSpy).toHaveBeenCalledWith(
				"Creating commit: feat(story-1-1-test): Test Story",
				true,
			);
			expect(logDebugSpy).toHaveBeenCalledWith(
				"[TEST MODE] Skipping git commit: feat(story-1-1-test): Test Story",
				true,
			);
		});

		test("uses default title when storyTitle is undefined", async () => {
			await commitStory("1-1-test", undefined, true);

			expect(logDebugSpy).toHaveBeenCalledWith(
				"Creating commit: feat(story-1-1-test): Completed story",
				true,
			);
		});

		test("handles dryRun option", async () => {
			const result = await commitStory("1-1-test", "Test", false, {
				dryRun: true,
			});
			expect(result).toBeNull();
		});
	});

	describe("commit message format", () => {
		test("commit message follows feat(story-X-Y): Title format", async () => {
			await commitStory("5-2-auto-commit", "Auto-Commit per Story", true);

			expect(logDebugSpy).toHaveBeenCalledWith(
				"Creating commit: feat(story-5-2-auto-commit): Auto-Commit per Story",
				true,
			);
		});
	});

	describe("git operations in isolated test repo", () => {
		let originalCwd: string;

		beforeEach(async () => {
			originalCwd = process.cwd();

			// Create test directory with absolute path
			await mkdir(TEST_DIR, { recursive: true });

			// Initialize git repo
			const initProc = Bun.spawn(["git", "init"], {
				cwd: TEST_DIR,
				stdout: "pipe",
				stderr: "pipe",
			});
			await initProc.exited;

			// Configure git user for commits
			const nameProc = Bun.spawn(["git", "config", "user.name", "Test"], {
				cwd: TEST_DIR,
				stdout: "pipe",
				stderr: "pipe",
			});
			await nameProc.exited;

			const emailProc = Bun.spawn(
				["git", "config", "user.email", "test@test.com"],
				{
					cwd: TEST_DIR,
					stdout: "pipe",
					stderr: "pipe",
				},
			);
			await emailProc.exited;
		});

		afterEach(async () => {
			process.chdir(originalCwd);

			// Clean up test directory
			if (existsSync(TEST_DIR)) {
				await rm(TEST_DIR, { recursive: true, force: true });
			}
		});

		test("returns null when nothing to commit", async () => {
			// Change to test directory
			process.chdir(TEST_DIR);

			// No files to commit, should return null (forceExecution bypasses test mode)
			const result = await commitStory("1-1-test", "Test Story", false, {
				forceExecution: true,
			});
			expect(result).toBeNull();
		});

		test("creates commit with correct message format", async () => {
			// Change to test directory
			process.chdir(TEST_DIR);

			// Create a file to commit (use absolute path)
			await writeFile(join(TEST_DIR, "test.txt"), "test content");

			// Now commit using our function (forceExecution bypasses test mode)
			const result = await commitStory("1-1-test", "Test Story", false, {
				forceExecution: true,
			});

			// Should return a commit hash (7-40 characters hex)
			expect(result).not.toBeNull();
			expect(result).toMatch(/^[a-f0-9]{7,40}$/);
		});

		test("logs commit hash on success", async () => {
			// Change to test directory
			process.chdir(TEST_DIR);

			// Create and commit a file (use absolute path)
			await writeFile(join(TEST_DIR, "test2.txt"), "test content 2");

			const result = await commitStory("2-1-feature", "Feature Story", false, {
				forceExecution: true,
			});

			expect(result).not.toBeNull();
			expect(logInfoSpy).toHaveBeenCalledWith(
				expect.stringContaining(`Story 2-1-feature: Committed as ${result}`),
			);
		});

		test("stages all files with git add -A", async () => {
			// Change to test directory
			process.chdir(TEST_DIR);

			// Create multiple files (use absolute paths)
			await writeFile(join(TEST_DIR, "file1.txt"), "content 1");
			await writeFile(join(TEST_DIR, "file2.txt"), "content 2");

			const result = await commitStory("3-1-multi", "Multi-file Story", false, {
				forceExecution: true,
			});

			// Verify both files were committed by checking git status
			const statusProc = Bun.spawn(["git", "status", "--porcelain"], {
				cwd: TEST_DIR,
				stdout: "pipe",
				stderr: "pipe",
			});
			await statusProc.exited;
			const statusOutput = await new Response(statusProc.stdout).text();

			// After successful commit, working directory should be clean
			expect(result).not.toBeNull();
			expect(statusOutput.trim()).toBe("");
		});
	});
});
