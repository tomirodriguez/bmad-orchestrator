import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeClaudeCode } from '@/executor/claude'
import type { PhaseResult, PhaseOptions } from './types'

/**
 * Executes the Code Review phase using BMAD workflow
 *
 * @param storyKey - Story key for logging (not passed to workflow)
 * @param options - Phase execution options
 * @returns Promise resolving to phase result
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCodeReview(
  storyKey: string,
  options: PhaseOptions = {}
): Promise<PhaseResult> {
  const { verbose = false, cwd } = options
  const phase = 'code-review' as const

  log.info(`Story ${storyKey}: Starting ${phase} phase`)
  const startTime = Date.now()

  // Build the prompt for BMAD workflow
  // Note: code-review doesn't need storyKey - reads from context
  const prompt = '/bmad:bmm:workflows:code-review'

  // Execute Claude Code
  const result = await executeClaudeCode(prompt, { verbose, cwd })

  const durationMs = Date.now() - startTime

  if (!result.success) {
    log.error(`Story ${storyKey}: ${phase} phase failed (exit: ${result.exitCode})`)
    throw new OrchestratorError('PHASE_TIMEOUT', `Phase ${phase} failed for story ${storyKey}`, {
      storyKey,
      phase,
      exitCode: result.exitCode,
      stderr: result.stderr,
    })
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`)

  return {
    phase,
    success: true,
    output: result.stdout,
    durationMs,
  }
}
