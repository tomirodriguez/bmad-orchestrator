import path from "node:path";
import YAML from "yaml";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import type { ConfigFile, PipelineConfig } from "./schema";
import { DEFAULT_CONFIG_FILE, parseConfigFile, PipelineConfigSchema } from "./schema";

/**
 * Config file name for the orchestrator
 */
export const CONFIG_FILE_NAME = "bmad-orchestrator.config.json";

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: {
	epicNumber: number;
	verbose: boolean;
	onError: "abort";
} = {
	epicNumber: 1,
	verbose: false,
	onError: "abort",
};

/**
 * Loads pipeline configuration from a file or returns defaults
 * @param configPath - Optional path to config file (YAML or JSON)
 * @param verbose - Whether to output debug logs
 * @returns Validated PipelineConfig
 * @throws OrchestratorError with code CONFIG_INVALID if validation fails
 */
export async function loadConfig(
	configPath?: string,
	verbose = false,
): Promise<PipelineConfig> {
	// If no path, return defaults
	if (!configPath) {
		log.debug("Using default configuration", verbose);
		const result = PipelineConfigSchema.safeParse(DEFAULT_CONFIG);
		if (!result.success) {
			throw new OrchestratorError(
				"CONFIG_INVALID",
				"Default config validation failed",
				{
					issues: result.error.issues,
				},
			);
		}
		return result.data;
	}

	// Load and validate file
	log.debug(`Loading config from ${configPath}`, verbose);

	const file = Bun.file(configPath);
	const exists = await file.exists();

	if (!exists) {
		throw new OrchestratorError(
			"CONFIG_INVALID",
			`Config file not found: ${configPath}`,
			{
				path: configPath,
			},
		);
	}

	const content = await file.text();
	let rawConfig: unknown;

	try {
		// Try YAML first (also handles JSON since JSON is valid YAML)
		rawConfig = YAML.parse(content);
	} catch (parseError) {
		throw new OrchestratorError(
			"CONFIG_INVALID",
			"Failed to parse config file",
			{
				path: configPath,
				error:
					parseError instanceof Error ? parseError.message : String(parseError),
			},
		);
	}

	// Validate with Zod schema
	const result = PipelineConfigSchema.safeParse(rawConfig);

	if (!result.success) {
		throw new OrchestratorError("CONFIG_INVALID", "Config validation failed", {
			path: configPath,
			issues: result.error.issues,
		});
	}

	log.debug(
		`Config loaded successfully: epicNumber=${result.data.epicNumber}, verbose=${result.data.verbose}, onError=${result.data.onError}`,
		verbose,
	);

	return result.data;
}

/**
 * Loads config from bmad-orchestrator.config.json in the current working directory.
 * Returns defaults if file doesn't exist.
 *
 * @param verbose - Whether to output debug logs
 * @param cwd - Function to get current working directory (defaults to process.cwd)
 * @returns Validated ConfigFile with defaults applied for missing fields
 * @throws OrchestratorError with code CONFIG_PARSE_ERROR if JSON is invalid
 * @throws OrchestratorError with code CONFIG_INVALID if schema validation fails
 */
export async function loadConfigFile(
	verbose = false,
	cwd: () => string = process.cwd,
): Promise<ConfigFile> {
	const configPath = path.join(cwd(), CONFIG_FILE_NAME);
	const file = Bun.file(configPath);
	const exists = await file.exists();

	if (!exists) {
		log.debug("No config file found, using defaults", verbose);
		return DEFAULT_CONFIG_FILE;
	}

	log.debug(`Loading config from ${CONFIG_FILE_NAME}`, verbose);

	const content = await file.text();
	let rawConfig: unknown;

	try {
		rawConfig = JSON.parse(content);
	} catch (parseError) {
		throw new OrchestratorError(
			"CONFIG_PARSE_ERROR",
			"Failed to parse config file: invalid JSON",
			{
				path: configPath,
				error:
					parseError instanceof Error ? parseError.message : String(parseError),
			},
		);
	}

	const config = parseConfigFile(rawConfig);

	log.debug(
		`Config: epic=${config.epic}, fromStory=${config.fromStory}, verbose=${config.verbose}, onError=${config.onError}, autoCommit=${config.autoCommit}, resume=${config.resume}, timeout=${config.timeout}ms`,
		verbose,
	);

	return config;
}
