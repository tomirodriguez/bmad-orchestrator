// Entry point for TUI mode
// Uses Ink's render() function to mount the App component
// Export runWithTUI(config) for CLI integration

import { render, type Instance } from "ink";
import { createElement, useReducer, useEffect, useCallback, useRef } from "react";
import App from "./app";
import {
	createInitialState,
	pipelineReducer,
	createEventHandler,
} from "./hooks/use-pipeline-state";
import { createPipelineController } from "@/pipeline/control";
import { runPipeline } from "@/pipeline/orchestrator";
import type { ConfigFile } from "@/config/schema";
import type { PipelineEventHandler } from "@/pipeline/events";
import type { PipelineController } from "@/pipeline/control";
import { log } from "@/logger";

/**
 * Props for the TUIWrapper component
 */
interface TUIWrapperProps {
	config: ConfigFile;
	onComplete: (success: boolean) => void;
}

/**
 * Interval for duration timer updates (milliseconds)
 */
const TICK_INTERVAL_MS = 1000;

/**
 * Wrapper component that manages pipeline lifecycle and state.
 * This component handles:
 * - State management via useReducer
 * - Event handler creation for pipeline observation
 * - Controller creation for pause/resume
 * - Pipeline execution on mount
 * - Real-time duration timer updates
 */
function TUIWrapper({ config, onComplete }: TUIWrapperProps) {
	const [state, dispatch] = useReducer(pipelineReducer, createInitialState());
	const eventHandler = createEventHandler(dispatch);

	const controller = createPipelineController({
		eventHandler,
		verbose: config.verbose,
	});

	// Timer effect for real-time duration updates
	useEffect(() => {
		// Only run timer when pipeline is active (started and not complete)
		if (state.startedAt === null || state.isComplete) {
			return;
		}

		const intervalId = setInterval(() => {
			dispatch({ type: "TICK", now: Date.now() });
		}, TICK_INTERVAL_MS);

		return () => {
			clearInterval(intervalId);
		};
	}, [state.startedAt, state.isComplete]);

	// Store refs to avoid stale closures in useEffect
	const configRef = useRef(config);
	const eventHandlerRef = useRef<PipelineEventHandler>(eventHandler);
	const controllerRef = useRef<PipelineController>(controller);
	const onCompleteRef = useRef(onComplete);

	// Update refs when values change
	configRef.current = config;
	eventHandlerRef.current = eventHandler;
	controllerRef.current = controller;
	onCompleteRef.current = onComplete;

	// Start pipeline on mount (runs once)
	useEffect(() => {
		let mounted = true;
		let timeoutId: ReturnType<typeof setTimeout> | null = null;

		const startPipeline = async () => {
			const currentConfig = configRef.current;
			const currentEventHandler = eventHandlerRef.current;
			const currentController = controllerRef.current;

			try {
				const result = await runPipeline(currentConfig.epic, {
					verbose: currentConfig.verbose,
					onError: currentConfig.onError,
					resume: currentConfig.resume,
					noCommit: !currentConfig.autoCommit,
					fromStory: currentConfig.fromStory ?? undefined,
					useSDK: currentConfig.useSDK,
					timeout: currentConfig.timeout,
					eventHandler: currentEventHandler,
					controller: currentController,
				});

				// Brief delay for final render (cancelable)
				await new Promise<void>((resolve) => {
					timeoutId = setTimeout(() => {
						timeoutId = null;
						resolve();
					}, 500);
				});

				if (mounted) {
					onCompleteRef.current(result.success);
				}
			} catch (error) {
				// Log the actual error for debugging
				const errorMessage = error instanceof Error ? error.message : String(error);
				log.error(`TUI pipeline error: ${errorMessage}`);

				if (mounted) {
					onCompleteRef.current(false);
				}
			}
		};

		startPipeline();

		return () => {
			mounted = false;
			if (timeoutId !== null) {
				clearTimeout(timeoutId);
			}
		};
	}, []);

	const handleExit = useCallback(() => {
		onCompleteRef.current(false); // User quit via 'q'
	}, []);

	return createElement(App, { state, controller, onExit: handleExit });
}

/**
 * Runs the pipeline with TUI mode enabled.
 * Renders the Ink-based dashboard and manages pipeline lifecycle.
 *
 * This function:
 * 1. Creates the Ink render instance
 * 2. Sets up cleanup handlers for SIGINT
 * 3. Renders the TUIWrapper component
 * 4. Waits for completion and exits with appropriate code
 *
 * @param config - Configuration from config file
 * @returns Promise that resolves when TUI exits
 *
 * @example
 * ```typescript
 * const config = await loadConfigFile();
 * if (config.tui) {
 *   await runWithTUI(config);
 * }
 * ```
 */
export async function runWithTUI(config: ConfigFile): Promise<void> {
	log.info("TUI mode enabled");

	let instance: Instance | null = null;
	let exitCode = 0;
	let resolved = false;

	const cleanup = () => {
		if (instance) {
			instance.unmount();
			instance = null;
		}
	};

	// Store resolve function to call from SIGINT handler
	let resolvePromise: (() => void) | null = null;

	const sigintHandler = () => {
		exitCode = 130; // Standard exit code for SIGINT
		cleanup();
		resolved = true;
		if (resolvePromise) {
			resolvePromise();
		}
	};

	process.on("SIGINT", sigintHandler);

	try {
		await new Promise<void>((resolve) => {
			resolvePromise = resolve;

			const onComplete = (success: boolean) => {
				if (resolved) return; // Prevent double resolution
				resolved = true;
				exitCode = success ? 0 : 1;
				cleanup();
				resolve();
			};

			instance = render(createElement(TUIWrapper, { config, onComplete }));
		});
	} finally {
		// Always remove signal handler to prevent leaks
		process.removeListener("SIGINT", sigintHandler);
	}

	process.exit(exitCode);
}
