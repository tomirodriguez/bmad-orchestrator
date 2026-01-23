import { log } from "@/logger";

/**
 * Options for commitStory function
 */
export interface CommitStoryOptions {
	/** Enable debug logging */
	verbose?: boolean;
	/** Skip actual git operations (for testing) */
	dryRun?: boolean;
	/** Force execution even in test environment (for isolated repo tests) */
	forceExecution?: boolean;
}

/**
 * Check if running in test environment
 */
function isTestEnvironment(): boolean {
	return (
		process.env.NODE_ENV === "test" ||
		process.env.BUN_ENV === "test" ||
		process.env.BMAD_TEST_MODE === "true"
	);
}

/**
 * Creates a git commit after successful story completion
 *
 * @param storyKey - Story key (e.g., "5-2-auto-commit-per-story")
 * @param storyTitle - Optional story title for commit message
 * @param verbose - Enable debug logging (deprecated, use options.verbose)
 * @param options - Additional options
 * @returns Commit hash on success, null on failure (non-blocking)
 */
export async function commitStory(
	storyKey: string,
	storyTitle?: string,
	verbose: boolean = false,
	options: CommitStoryOptions = {},
): Promise<string | null> {
	const title = storyTitle ?? "Completed story";
	const message = `feat(story-${storyKey}): ${title}`;
	const isVerbose = options.verbose ?? verbose;

	log.debug(`Creating commit: ${message}`, isVerbose);

	// Skip actual git operations in test environment unless explicitly allowed
	if (options.dryRun || (isTestEnvironment() && !options.forceExecution)) {
		log.debug(`[TEST MODE] Skipping git commit: ${message}`, isVerbose);
		return null;
	}

	try {
		// Stage all changes
		const addProc = Bun.spawn(["git", "add", "-A"], {
			stdout: "pipe",
			stderr: "pipe",
		});
		await addProc.exited;

		if (addProc.exitCode !== 0) {
			const stderrText = await new Response(addProc.stderr).text();
			log.warn(`Git add failed: ${stderrText}`);
			return null;
		}

		// Create commit
		const commitProc = Bun.spawn(["git", "commit", "-m", message], {
			stdout: "pipe",
			stderr: "pipe",
		});
		await commitProc.exited;

		// Read both streams before checking exit code to avoid buffer issues
		const stdoutText = await new Response(commitProc.stdout).text();
		const stderrText = await new Response(commitProc.stderr).text();

		if (commitProc.exitCode !== 0) {
			// Check if "nothing to commit" - this is not an error (message is in stdout, not stderr)
			if (stdoutText.includes("nothing to commit")) {
				log.debug("No changes to commit", isVerbose);
				return null;
			}
			log.warn(`Git commit failed: ${stderrText || stdoutText}`);
			return null;
		}
		// Match hash from git commit output: [branch hash] or [branch (root-commit) hash]
		const hashMatch = stdoutText.match(/\[[\w-]+(?:\s+\([^)]+\))?\s+([a-f0-9]{7,40})\]/);
		const hash = hashMatch?.[1] ?? null;

		if (hash) {
			log.info(`Story ${storyKey}: Committed as ${hash}`);
		}

		return hash;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		log.warn(`Git operation failed: ${errorMessage}`);
		return null;
	}
}
