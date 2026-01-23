/**
 * BMAD Orchestrator CLI Entry Point
 */

import path from "node:path";
import { Command } from "commander";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import { runPipeline } from "@/pipeline/orchestrator";
import { initConfig } from "@/config/init";
import { loadConfigFile, CONFIG_FILE_NAME } from "@/config/loader";
import packageJson from "../package.json";

const program = new Command();

program
	.name("bmad-orchestrator")
	.description("Automated BMAD workflow pipeline orchestrator")
	.version(packageJson.version);

program
	.command("run")
	.description(
		`Run the orchestration pipeline. Options are read from ${CONFIG_FILE_NAME}. Run 'init' to create a config file.`,
	)
	.action(async () => {
		try {
			// Check if config file exists for logging purposes
			const configPath = path.join(process.cwd(), CONFIG_FILE_NAME);
			const configExists = await Bun.file(configPath).exists();

			// Load config (returns defaults if no file)
			// Note: verbose=false initially since we don't know config.verbose yet
			const config = await loadConfigFile();

			// Log config source (AC4, AC5)
			if (configExists) {
				log.info(`Using config from ${CONFIG_FILE_NAME}`);
			} else {
				log.info("Using default config");
			}

			// TUI mode branch (dynamic import to avoid loading React/Ink when not needed)
			if (config.tui) {
				const { runWithTUI } = await import("@/ui/index");
				await runWithTUI(config);
				return; // runWithTUI handles exit
			}

			// Classic mode (unchanged)
			log.info("BMAD Orchestrator starting...");
			log.debug(
				`Config: verbose=${config.verbose}, onError=${config.onError}`,
				config.verbose,
			);

			// Map config values to runPipeline parameters (AC3)
			const result = await runPipeline(config.epic, {
				verbose: config.verbose,
				onError: config.onError,
				resume: config.resume,
				noCommit: !config.autoCommit, // INVERTED: autoCommit=true means noCommit=false
				fromStory: config.fromStory ?? undefined, // null → undefined
				useSDK: config.useSDK,
				timeout: config.timeout,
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
