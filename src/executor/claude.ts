import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { registerProcess, unregisterProcess } from './process-manager'
import { isComplete } from './completion'
import type { ClaudeExecuteOptions, ClaudeExecuteResult } from './types'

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
  const { cwd = process.cwd(), verbose = false } = options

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

  // Capture stdout and stderr using Bun's readable property
  // When stdout/stderr is 'pipe', the readable property gives us a ReadableStream
  const stdoutStream = proc.stdout
  const stderrStream = proc.stderr

  // Handle case where streams might not be ReadableStream
  const stdoutPromise = stdoutStream instanceof ReadableStream
    ? new Response(stdoutStream).text()
    : Promise.resolve('')
  const stderrPromise = stderrStream instanceof ReadableStream
    ? new Response(stderrStream).text()
    : Promise.resolve('')

  const [stdout, stderr, exitCode] = await Promise.all([
    stdoutPromise,
    stderrPromise,
    proc.exited,
  ])

  // Unregister PID after exit
  unregisterProcess(pid)

  // Log output if verbose
  if (verbose && stdout) {
    log.debug(`Claude stdout:\n${stdout}`, true)
  }
  if (stderr) {
    log.warn(`Claude stderr: ${stderr}`)
  }

  // Determine success
  const completed = isComplete(stdout)
  const success = exitCode === 0 && completed

  log.info(`Claude Code exited (code: ${exitCode}, completed: ${completed})`)

  return {
    success,
    stdout,
    stderr,
    exitCode,
  }
}
