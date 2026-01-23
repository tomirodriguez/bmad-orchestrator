/**
 * CLI Executor Adapter
 *
 * Wraps the existing executeClaudeCode function to implement
 * the unified Executor interface.
 *
 * @deprecated CLI mode is deprecated and will be removed in v2.0.0.
 * Use SDK executor (BMAD_USE_SDK=true) instead for enhanced features:
 * - Real-time streaming
 * - Cost tracking
 * - Session IDs
 * - Detailed error context
 *
 * @see src/executor/sdk-executor.ts for the replacement
 * @module
 */

import { OrchestratorError } from "@/errors";
import { executeClaudeCode } from "@/executor/claude";
import type {
	Executor,
	ExecutorMessage,
	ExecutorOptions,
	ExecutorResult,
} from "@/executor/executor-interface";
import { log } from "@/logger";

/**
 * Configuration options for the CLI executor
 */
export interface CliExecutorConfig {
	/** Enable verbose logging */
	verbose?: boolean;
}

/**
 * Create a CLI executor that wraps executeClaudeCode
 *
 * @deprecated CLI mode is deprecated and will be removed in v2.0.0.
 * Use createSdkExecutor() or set BMAD_USE_SDK=true instead.
 *
 * @param config - CLI executor configuration
 * @returns Executor instance for CLI mode
 *
 * @example
 * ```typescript
 * const executor = createCliExecutor({ verbose: true })
 *
 * for await (const message of executor.execute('Hello')) {
 *   console.log(message.content)
 * }
 * ```
 */
export function createCliExecutor(config?: CliExecutorConfig): Executor {
	const verbose = config?.verbose ?? false;

	log.debug("Creating CLI executor", verbose);

	return {
		async *execute(
			prompt: string,
			options?: ExecutorOptions,
		): AsyncGenerator<ExecutorMessage, ExecutorResult> {
			log.debug(
				`CLI executor executing prompt: ${prompt.slice(0, 100)}...`,
				verbose,
			);

			let result;
			try {
				result = await executeClaudeCode(prompt, {
					cwd: options?.cwd,
					verbose: options?.verbose ?? verbose,
					timeout: options?.timeout,
				});
			} catch (error) {
				// Re-throw OrchestratorErrors as-is
				if (error instanceof OrchestratorError) {
					throw error;
				}

				// Wrap unknown errors
				const message = error instanceof Error ? error.message : String(error);
				throw new OrchestratorError(
					"CLAUDE_SPAWN_FAILED",
					`CLI executor failed: ${message}`,
					{ prompt: prompt.slice(0, 100) },
				);
			}

			const messages: ExecutorMessage[] = [];

			// Yield text message for stdout
			if (result.stdout) {
				const textMessage: ExecutorMessage = {
					type: "text",
					content: result.stdout,
					metadata: { timestamp: new Date() },
				};
				messages.push(textMessage);
				yield textMessage;
			}

			// Yield error message for stderr
			if (result.stderr) {
				const errorMessage: ExecutorMessage = {
					type: "error",
					content: result.stderr,
					metadata: { timestamp: new Date() },
				};
				messages.push(errorMessage);
				yield errorMessage;
			}

			// Return final result
			return {
				success: result.success,
				messages,
				exitCode: result.exitCode,
				timedOut: result.timedOut,
			};
		},
	};
}
