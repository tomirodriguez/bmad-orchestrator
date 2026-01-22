import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { registerProcess, unregisterProcess } from './process-manager'
import type { ClaudeExecuteOptions, ClaudeExecuteResult } from './types'

/**
 * Consumes a ReadableStream, optionally streaming to console in real-time
 *
 * @param stream - The ReadableStream to consume
 * @param streamToConsole - Whether to write chunks to stdout in real-time
 * @returns Promise resolving to the complete output string
 */
async function consumeStream(
  stream: ReadableStream<Uint8Array> | null,
  streamToConsole = false
): Promise<string> {
  if (!stream) return ''

  const decoder = new TextDecoder()
  const chunks: string[] = []
  const writer = streamToConsole ? Bun.stdout.writer() : null

  for await (const chunk of stream) {
    const text = decoder.decode(chunk, { stream: true })
    chunks.push(text)

    if (writer) {
      writer.write(chunk)
      writer.flush()
    }
  }

  return chunks.join('')
}

/**
 * Executes Claude Code with the given prompt
 *
 * @param prompt - The prompt to send to Claude Code
 * @param options - Execution options
 * @returns Promise resolving to execution result
 * @throws {OrchestratorError} With code CLAUDE_SPAWN_FAILED if spawn fails
 */
export async function executeClaudeCode(
  prompt: string,
  options: ClaudeExecuteOptions = {}
): Promise<ClaudeExecuteResult> {
  const { cwd = process.cwd(), verbose = false, streamOutput = false } = options

  log.info('Spawning Claude Code...')
  log.debug(`Prompt: ${prompt.slice(0, 100)}${prompt.length > 100 ? '...' : ''}`, verbose)

  const args = [
    'claude',
    '--print',
    '--dangerously-skip-permissions',
    '-p',
    prompt,
  ]

  let proc: ReturnType<typeof Bun.spawn>

  try {
    proc = Bun.spawn(args, {
      cwd,
      stdout: 'pipe',
      stderr: 'pipe',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new OrchestratorError('CLAUDE_SPAWN_FAILED', `Failed to spawn Claude Code: ${message}`, {
      prompt: prompt.slice(0, 100),
    })
  }

  // Validate PID
  const pid = proc.pid
  if (pid === undefined || pid <= 0) {
    throw new OrchestratorError('CLAUDE_SPAWN_FAILED', 'Invalid PID from spawn', {
      pid,
    })
  }

  // Register PID immediately
  registerProcess(pid)
  log.info(`Claude Code spawned (PID: ${pid})`)

  // Get streams
  const stdoutStream = proc.stdout instanceof ReadableStream ? proc.stdout : null
  const stderrStream = proc.stderr instanceof ReadableStream ? proc.stderr : null

  // Consume streams - stdout can stream to console, stderr is usually small
  const [stdout, stderr, exitCode] = await Promise.all([
    consumeStream(stdoutStream, streamOutput),
    consumeStream(stderrStream, false),
    proc.exited,
  ])

  // Unregister PID after exit
  unregisterProcess(pid)

  // Log output if verbose and not already streamed
  if (verbose && stdout && !streamOutput) {
    log.debug(`Claude stdout:\n${stdout}`, true)
  }
  if (stderr) {
    log.warn(`Claude stderr: ${stderr}`)
  }

  // Determine success based on exit code only
  // Claude Code doesn't emit completion markers - success is determined by exit code
  const success = exitCode === 0

  log.info(`Claude Code exited (code: ${exitCode})`)

  return {
    success,
    stdout,
    stderr,
    exitCode,
  }
}
