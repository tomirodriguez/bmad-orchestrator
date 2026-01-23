/**
 * SDK Executor Adapter
 *
 * Wraps the SDK orchestrator to implement
 * the unified Executor interface.
 */

import { OrchestratorError } from "@/errors";
import type {
	Executor,
	ExecutorMessage,
	ExecutorOptions,
	ExecutorResult,
} from "@/executor/executor-interface";
import { log } from "@/logger";
import {
	createOrchestrator,
	type OrchestratorConfig,
	type OrchestratorResult,
} from "@/sdk/orchestrator";
import {
	isAssistantMessage,
	isResultMessage,
	type SDKMessage,
} from "@/sdk/types";

/**
 * Configuration options for the SDK executor
 * Extends OrchestratorConfig for full SDK configuration
 */
export interface SdkExecutorConfig extends OrchestratorConfig {}

/**
 * Map an SDK message to an ExecutorMessage
 *
 * @param msg - SDK message to map
 * @returns ExecutorMessage with unified type
 */
function mapSdkMessageToExecutorMessage(msg: SDKMessage): ExecutorMessage {
	if (isAssistantMessage(msg)) {
		// Extract text content from assistant message
		const textContent = msg.message.content
			.filter((block) => block.type === "text")
			.map((block) => block.text ?? "")
			.join("\n");

		return {
			type: "text",
			content: textContent,
			metadata: {
				sessionId: msg.session_id,
				timestamp: new Date(),
			},
		};
	}

	if (isResultMessage(msg)) {
		return {
			type: msg.is_error ? "error" : "system",
			content: msg.result ?? `Execution ${msg.subtype}`,
			metadata: {
				sessionId: msg.session_id,
				timestamp: new Date(),
			},
		};
	}

	// Handle other message types as system
	return {
		type: "system",
		content: JSON.stringify(msg),
		metadata: { timestamp: new Date() },
	};
}

/**
 * Create an SDK executor that wraps the orchestrator
 *
 * @param config - SDK executor configuration
 * @returns Executor instance for SDK mode
 *
 * @example
 * ```typescript
 * const executor = createSdkExecutor({ verbose: true })
 *
 * for await (const message of executor.execute('Hello')) {
 *   console.log(message.content)
 * }
 * ```
 */
export function createSdkExecutor(config?: SdkExecutorConfig): Executor {
	const orchestrator = createOrchestrator(config);
	const verbose = config?.verbose ?? false;

	log.debug("Creating SDK executor", verbose);

	return {
		async *execute(
			prompt: string,
			options?: ExecutorOptions,
		): AsyncGenerator<ExecutorMessage, ExecutorResult> {
			log.debug(
				`SDK executor executing prompt: ${prompt.slice(0, 100)}...`,
				verbose,
			);

			const messages: ExecutorMessage[] = [];

			try {
				const generator = orchestrator.execute(prompt, {
					cwd: options?.cwd,
					verbose: options?.verbose ?? verbose,
				});

				let result: IteratorResult<SDKMessage, OrchestratorResult>;

				do {
					result = await generator.next();

					if (!result.done) {
						const executorMsg = mapSdkMessageToExecutorMessage(result.value);
						messages.push(executorMsg);
						yield executorMsg;
					}
				} while (!result.done);

				// Build final result from orchestrator result
				return {
					success: true,
					messages,
					metrics: result.value.metrics,
				};
			} catch (error) {
				// Re-throw OrchestratorErrors as-is
				if (error instanceof OrchestratorError) {
					throw error;
				}

				// Wrap unknown errors
				const errorMessage =
					error instanceof Error ? error.message : "Unknown error";

				throw new OrchestratorError(
					"SDK_QUERY_FAILED",
					`SDK executor failed: ${errorMessage}`,
					{ prompt: prompt.slice(0, 100) },
				);
			}
		},
	};
}
