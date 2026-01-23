/**
 * BMAD Orchestrator CLI Entry Point
 */

import { Command } from "commander";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import { runPipeline } from "@/pipeline/orchestrator";
import { initConfig } from "@/config/init";
import packageJson from "../package.json";

interface RunOptions {
	epic: string;
	verbose: boolean;
	onError: "abort" | "retry" | "skip";
	resume: boolean;
	noCommit: boolean;
	fromStory?: string;
}

/**
 * Validates that epic number is a positive integer
 */
function validateEpicNumber(value: string): number {
	const epicNumber = parseInt(value, 10);
	if (Number.isNaN(epicNumber)) {
		throw new OrchestratorError(
			"INVALID_EPIC_NUMBER",
			`Epic must be a number, got: "${value}"`,
		);
	}
	if (epicNumber < 1) {
		throw new OrchestratorError(
			"INVALID_EPIC_NUMBER",
			`Epic must be a positive integer, got: ${epicNumber}`,
		);
	}
	return epicNumber;
}

const program = new Command();

program
	.name("bmad-orchestrator")
	.description("Automated BMAD workflow pipeline orchestrator")
	.version(packageJson.version);

program
	.command("run")
	.description("Run the orchestration pipeline for an epic")
	.requiredOption("-e, --epic <number>", "Epic number to process")
	.option("-v, --verbose", "Enable verbose debug output", false)
	.option(
		"--on-error <mode>",
		"Error handling mode (abort, retry, skip)",
		(value: string) => {
			if (value !== "abort" && value !== "retry" && value !== "skip") {
				throw new Error(
					`Invalid on-error mode: "${value}". Valid modes: abort, retry, skip`,
				);
			}
			return value;
		},
		"abort",
	)
	.option(
		"-r, --resume",
		"Auto-resume from previous progress without prompting",
		false,
	)
	.option("--no-commit", "Disable auto-commit after story completion", false)
	.option(
		"-f, --from-story <key>",
		"Start from specific story (e.g., 1-3 or 1-3-setup)",
	)
	.action(async (options: RunOptions) => {
		try {
			const epicNumber = validateEpicNumber(options.epic);

			log.info(`BMAD Orchestrator starting for Epic ${epicNumber}`);
			log.debug(
				`Options: verbose=${options.verbose}, onError=${options.onError}`,
				options.verbose,
			);

			const result = await runPipeline(epicNumber, {
				verbose: options.verbose,
				onError: options.onError,
				resume: options.resume,
				noCommit: options.noCommit,
				fromStory: options.fromStory,
			});

			if (!result.success) {
				log.error(`Pipeline failed with ${result.errors.length} error(s)`);
				process.exit(1);
			}

			log.info(
				`Pipeline completed successfully: ${result.storiesProcessed} stories`,
			);
			process.exit(0);
		} catch (error) {
			if (error instanceof OrchestratorError) {
				log.error(`${error.code}: ${error.message}`);
				process.exit(1);
			}
			throw error;
		}
	});

program
	.command("init")
	.description("Create bmad-orchestrator.config.json with default values")
	.option("-f, --force", "Overwrite existing file without prompting")
	.action(async (options: { force?: boolean }) => {
		try {
			const result = await initConfig({ force: options.force });

			if (result.skipped) {
				log.info("Configuration file was not modified");
			}

			process.exit(0);
		} catch (error) {
			if (error instanceof OrchestratorError) {
				log.error(`${error.code}: ${error.message}`);
				process.exit(1);
			}
			// Wrap unexpected errors in OrchestratorError
			const message = error instanceof Error ? error.message : String(error);
			log.error(`FILE_WRITE_ERROR: ${message}`);
			process.exit(1);
		}
	});

program.parse();
