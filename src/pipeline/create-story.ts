import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeClaudeCode } from '@/executor/claude'
import type { PhaseResult, PhaseOptions } from './types'

/**
 * Executes the Create Story phase using BMAD workflow
 *
 * @param storyKey - Story key (e.g., "2-3-story-selector")
 * @param options - Phase execution options
 * @returns Promise resolving to phase result
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCreateStory(
  storyKey: string,
  options: PhaseOptions = {}
): Promise<PhaseResult> {
  const { verbose = false, streamOutput = false, cwd } = options
  const phase = 'create-story' as const

  log.info(`Story ${storyKey}: Starting ${phase} phase`)
  const startTime = Date.now()

  // Build the prompt for BMAD workflow
  const prompt = `/bmad:bmm:workflows:create-story ${storyKey}`

  // Execute Claude Code
  const result = await executeClaudeCode(prompt, { verbose, streamOutput, cwd })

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
