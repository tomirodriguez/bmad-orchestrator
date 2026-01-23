/**
 * Executor Factory
 *
 * Creates CLI or SDK executor based on BMAD_USE_SDK environment variable.
 * Provides unified interface for switching between execution modes.
 */

import type { Executor } from "@/executor/executor-interface";
import { createCliExecutor, type CliExecutorConfig } from "@/executor/cli-executor";
import { createSdkExecutor, type SdkExecutorConfig } from "@/executor/sdk-executor";
import { log } from "@/logger";

/** Environment variable name for SDK mode flag */
export const BMAD_USE_SDK_ENV_VAR = "BMAD_USE_SDK";

/**
 * Flag to track if CLI deprecation warning has been shown
 * Ensures warning only appears once per process
 */
let cliDeprecationWarningShown = false;

/**
 * Reset the deprecation warning flag
 * Exported for testing purposes only
 */
export function resetDeprecationWarning(): void {
	cliDeprecationWarningShown = false;
}

/**
 * Check if SDK mode is enabled via environment variable
 *
 * Parses BMAD_USE_SDK env var:
 * - "true", "1", "yes" (case-insensitive) = SDK mode
 * - Any other value or unset = CLI mode (default)
 *
 * @returns true if SDK mode is enabled, false for CLI mode (default)
 */
export function isSDKModeEnabled(): boolean {
	const envValue = process.env[BMAD_USE_SDK_ENV_VAR];

	if (!envValue) {
		return false; // Default to CLI mode
	}

	const normalized = envValue.toLowerCase().trim();
	return normalized === "true" || normalized === "1" || normalized === "yes";
}

/**
 * Factory options combining CLI and SDK config
 */
export interface ExecutorFactoryOptions {
	/** Override SDK mode detection (for testing) */
	forceSDKMode?: boolean;
	/** Use SDK mode from config file (takes precedence over env var) */
	useSDKFromConfig?: boolean;
	/** Verbose logging */
	verbose?: boolean;
	/** CLI-specific config */
	cliConfig?: CliExecutorConfig;
	/** SDK-specific config */
	sdkConfig?: SdkExecutorConfig;
}

/**
 * Create an executor based on BMAD_USE_SDK environment variable
 *
 * @param options - Factory options
 * @returns Executor configured for CLI or SDK mode
 *
 * @example
 * ```typescript
 * // Uses BMAD_USE_SDK env var to determine mode
 * const executor = createExecutor({ verbose: true })
 *
 * for await (const message of executor.execute('Hello')) {
 *   console.log(message.content)
 * }
 * ```
 */
export function createExecutor(options?: ExecutorFactoryOptions): Executor {
	// Priority: forceSDKMode (testing) > useSDKFromConfig (config file) > env var
	const useSDK =
		options?.forceSDKMode ?? options?.useSDKFromConfig ?? isSDKModeEnabled();
	const verbose = options?.verbose ?? false;

	if (useSDK) {
		log.info("Executor mode: SDK");
		return createSdkExecutor({
			verbose,
			...options?.sdkConfig,
		});
	}

	// @deprecated CLI mode - will be removed in v2.0.0
	if (!cliDeprecationWarningShown) {
		log.warn(
			"CLI mode is deprecated and will be removed in v2.0.0. " +
				"Set BMAD_USE_SDK=true for SDK mode with streaming, metrics, and better error handling.",
		);
		cliDeprecationWarningShown = true;
	}

	log.info("Executor mode: CLI");
	return createCliExecutor({
		verbose,
		...options?.cliConfig,
	});
}
