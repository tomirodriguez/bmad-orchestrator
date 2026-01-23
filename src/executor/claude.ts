import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import { registerProcess, unregisterProcess } from "./process-manager";
import type { ClaudeExecuteOptions, ClaudeExecuteResult } from "./types";
import { DEFAULT_CLAUDE_TIMEOUT_MS } from "./types";

/**
 * Consumes a ReadableStream and returns its content as a string
 *
 * @param stream - The ReadableStream to consume
 * @returns Promise resolving to the complete output string
 */
async function consumeStream(
	stream: ReadableStream<Uint8Array> | null,
): Promise<string> {
	if (!stream) return "";

	const decoder = new TextDecoder();
	const chunks: string[] = [];

	for await (const chunk of stream) {
		const text = decoder.decode(chunk, { stream: true });
		chunks.push(text);
	}

	return chunks.join("");
}

/**
 * Timeout controller that can be cancelled
 */
interface TimeoutController {
	promise: Promise<never>;
	cancel: () => void;
}

/**
 * Creates a cancellable timeout promise that rejects after the specified duration
 *
 * @param ms - Timeout duration in milliseconds
 * @param onTimeout - Callback to execute when timeout occurs (e.g., to kill process)
 * @returns Object with promise and cancel function
 */
function createTimeoutPromise(
	ms: number,
	onTimeout: () => void,
): TimeoutController {
	let timeoutId: ReturnType<typeof setTimeout> | null = null;

	const promise = new Promise<never>((_, reject) => {
		timeoutId = setTimeout(() => {
			onTimeout();
			reject(new Error("TIMEOUT"));
		}, ms);
	});

	const cancel = () => {
		if (timeoutId !== null) {
			clearTimeout(timeoutId);
			timeoutId = null;
		}
	};

	return { promise, cancel };
}

/**
 * Executes Claude Code with the given prompt
 *
 * @deprecated CLI mode is deprecated and will be removed in v2.0.0.
 * Use SDK executor (BMAD_USE_SDK=true) instead for enhanced features:
 * - Real-time streaming
 * - Cost tracking
 * - Session IDs
 * - Detailed error context
 *
 * @see src/executor/sdk-executor.ts for the replacement
 *
 * @param prompt - The prompt to send to Claude Code
 * @param options - Execution options
 * @returns Promise resolving to execution result
 * @throws {OrchestratorError} With code CLAUDE_SPAWN_FAILED if spawn fails
 */
export async function executeClaudeCode(
	prompt: string,
	options: ClaudeExecuteOptions = {},
): Promise<ClaudeExecuteResult> {
	const {
		cwd = process.cwd(),
		verbose = false,
		timeout = DEFAULT_CLAUDE_TIMEOUT_MS,
	} = options;

	log.info("Spawning Claude Code...");
	log.debug(
		`Prompt: ${prompt.slice(0, 100)}${prompt.length > 100 ? "..." : ""}`,
		verbose,
	);

	const args = [
		"claude",
		"--print",
		"--dangerously-skip-permissions",
		"-p",
		prompt,
	];

	let proc: ReturnType<typeof Bun.spawn>;

	try {
		proc = Bun.spawn(args, {
			cwd,
			stdout: "pipe",
			stderr: "pipe",
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new OrchestratorError(
			"CLAUDE_SPAWN_FAILED",
			`Failed to spawn Claude Code: ${message}`,
			{
				prompt: prompt.slice(0, 100),
			},
		);
	}

	// Validate PID
	const pid = proc.pid;
	if (pid === undefined || pid <= 0) {
		throw new OrchestratorError(
			"CLAUDE_SPAWN_FAILED",
			"Invalid PID from spawn",
			{
				pid,
			},
		);
	}

	// Register PID immediately
	registerProcess(pid);
	log.info(`Claude Code spawned (PID: ${pid})`);

	// Get streams
	const stdoutStream =
		proc.stdout instanceof ReadableStream ? proc.stdout : null;
	const stderrStream =
		proc.stderr instanceof ReadableStream ? proc.stderr : null;

	let timedOut = false;
	let exitCode: number;

	// Create cancellable timeout
	const timeoutController = createTimeoutPromise(timeout, () => {
		timedOut = true;
		log.warn(`Claude Code timed out after ${timeout}ms, killing process...`);
		try {
			proc.kill("SIGTERM");
		} catch {
			// Process may have already exited
		}
	});

	try {
		// Race between process exit and timeout
		// Start consuming streams immediately to prevent pipe buffer deadlock
		const stdoutPromise = consumeStream(stdoutStream);
		const stderrPromise = consumeStream(stderrStream);

		// Wait for process to exit OR timeout
		exitCode = await Promise.race([proc.exited, timeoutController.promise]);

		// Cancel timeout since process exited normally
		timeoutController.cancel();

		// Get stream contents (should be available now that process exited)
		const [stdout, stderr] = await Promise.all([stdoutPromise, stderrPromise]);

		// Unregister PID after exit
		unregisterProcess(pid);

		// Log output if verbose
		if (verbose && stdout) {
			log.debug(`Claude stdout:\n${stdout}`, true);
		}
		if (stderr) {
			log.warn(`Claude stderr: ${stderr}`);
		}

		// Determine success based on exit code only
		const success = exitCode === 0 && !timedOut;

		log.info(
			`Claude Code exited (code: ${exitCode}${timedOut ? ", timed out" : ""})`,
		);

		return {
			success,
			stdout,
			stderr,
			exitCode,
			timedOut,
		};
	} catch (error) {
		// Handle timeout error
		if (error instanceof Error && error.message === "TIMEOUT") {
			// Wait for process to actually exit after SIGTERM
			try {
				exitCode = await Promise.race([
					proc.exited,
					new Promise<number>((resolve) => setTimeout(() => resolve(-1), 5000)),
				]);
			} catch {
				exitCode = -1;
			}

			// Try to consume any remaining output
			let stdout = "";
			let stderr = "";
			try {
				const results = await Promise.race([
					Promise.all([
						consumeStream(stdoutStream),
						consumeStream(stderrStream),
					]),
					new Promise<[string, string]>((resolve) =>
						setTimeout(() => resolve(["", ""]), 1000),
					),
				]);
				stdout = results[0];
				stderr = results[1];
			} catch {
				// Ignore stream consumption errors on timeout
			}

			unregisterProcess(pid);

			log.info(`Claude Code killed due to timeout (exit: ${exitCode})`);

			return {
				success: false,
				stdout,
				stderr,
				exitCode,
				timedOut: true,
			};
		}

		// Re-throw other errors
		unregisterProcess(pid);
		throw error;
	}
}
