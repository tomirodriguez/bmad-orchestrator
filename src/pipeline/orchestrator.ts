import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { readSprintStatus } from '@/sprint/status-manager'
import { getNextStory } from '@/sprint/story-selector'
import { saveProgress } from '@/progress/progress-manager'
import { acquireLock, releaseLock } from '@/progress/lock-manager'
import type { ProgressState } from '@/progress/types'
import { executeCreateStory } from './create-story'
import { executeDevStory } from './dev-story'
import { executeCodeReview } from './code-review'
import type { PipelineOptions, PipelineResult, PhaseOptions, StoryError, Phase } from './types'

/**
 * Checks if a value is a valid Phase
 */
function isValidPhase(value: unknown): value is Phase {
  return (
    typeof value === 'string' &&
    (value === 'create-story' || value === 'dev-story' || value === 'code-review')
  )
}

/**
 * Maximum retry attempts for a phase
 */
const MAX_RETRIES = 3

/**
 * Base delay for retry backoff (milliseconds)
 */
const BASE_RETRY_MS = 1000

/**
 * Delays execution for the specified milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Calculates retry backoff delay: baseMs * 3^attempt
 */
function getBackoffMs(attempt: number): number {
  return BASE_RETRY_MS * Math.pow(3, attempt)
}

/**
 * Processes a single story through all three phases
 */
async function processStory(storyKey: string, options: PhaseOptions): Promise<void> {
  // Phase 1: Create Story
  log.info(`Story ${storyKey}: Create Story phase`)
  await executeCreateStory(storyKey, options)

  // Phase 2: Dev Story
  log.info(`Story ${storyKey}: Dev Story phase`)
  await executeDevStory(storyKey, options)

  // Phase 3: Code Review
  log.info(`Story ${storyKey}: Code Review phase`)
  await executeCodeReview(storyKey, options)

  log.info(`Story ${storyKey}: ✓ Complete`)
}

/**
 * Executes a phase with retry logic
 */
async function executePhaseWithRetry(
  phaseFn: () => Promise<unknown>,
  storyKey: string,
  phase: Phase,
  verbose: boolean
): Promise<void> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      await phaseFn()
      return // Success
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      if (attempt < MAX_RETRIES - 1) {
        const backoffMs = getBackoffMs(attempt)
        log.warn(`Story ${storyKey}: ${phase} failed, retry ${attempt + 1}/${MAX_RETRIES} in ${backoffMs}ms...`)
        log.debug(`Retry backoff: ${backoffMs}ms`, verbose)
        await sleep(backoffMs)
      }
    }
  }

  // All retries exhausted
  if (lastError) {
    throw lastError
  }
}

/**
 * Runs the orchestration pipeline for the specified epic
 *
 * @param epicNumber - Epic number to process
 * @param options - Pipeline execution options
 * @returns Promise resolving to pipeline result
 */
export async function runPipeline(
  epicNumber: number,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  const { verbose = false, onError = 'abort', cwd } = options
  const startTime = Date.now()
  const errors: StoryError[] = []
  let storiesProcessed = 0

  // Acquire lock before any processing
  await acquireLock(verbose)

  try {
    log.info(`Epic ${epicNumber}: Starting...`)

    // Read sprint status
    const status = await readSprintStatus(undefined, verbose)

    // Phase options to pass to handlers
    const phaseOptions: PhaseOptions = { verbose, cwd }

    // Main processing loop
    while (true) {
      // Get next story to process
      const story = getNextStory(status, epicNumber, verbose)

      if (!story) {
        log.info(`Epic ${epicNumber}: No more backlog stories`)
        break
      }

      const storyKey = story.key

      try {
        if (onError === 'retry') {
          // Wrap each phase with retry logic
          log.info(`Story ${storyKey}: Create Story phase`)
          await executePhaseWithRetry(
            () => executeCreateStory(storyKey, phaseOptions),
            storyKey,
            'create-story',
            verbose
          )
          log.info(`Story ${storyKey}: Dev Story phase`)
          await executePhaseWithRetry(
            () => executeDevStory(storyKey, phaseOptions),
            storyKey,
            'dev-story',
            verbose
          )
          log.info(`Story ${storyKey}: Code Review phase`)
          await executePhaseWithRetry(
            () => executeCodeReview(storyKey, phaseOptions),
            storyKey,
            'code-review',
            verbose
          )
          log.info(`Story ${storyKey}: ✓ Complete`)
        } else {
          // No retry - direct execution
          await processStory(storyKey, phaseOptions)
        }

        storiesProcessed++

        // Save progress after each story completes
        const progressState: ProgressState = {
          epicNumber,
          lastCompletedStoryKey: storyKey,
          currentPhase: null, // Between stories
          timestamp: new Date().toISOString(),
          storiesCompleted: storiesProcessed,
        }
        await saveProgress(progressState, verbose)

        // Re-read sprint status for next iteration
        // (story status may have been updated by the workflow)
        const updatedStatus = await readSprintStatus(undefined, verbose)
        Object.assign(status, updatedStatus)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const contextPhase =
          error instanceof OrchestratorError ? error.context?.phase : undefined
        const errorPhase: Phase = isValidPhase(contextPhase) ? contextPhase : 'create-story'

        errors.push({
          storyKey,
          phase: errorPhase,
          message,
        })

        if (onError === 'abort') {
          log.error(`Story ${storyKey}: Pipeline aborted due to error`)
          break
        }

        if (onError === 'skip') {
          log.warn(`Story ${storyKey}: Phase failed, skipping to next story...`)
          // Continue to next iteration
        }
      }
    }

    const durationMs = Date.now() - startTime
    const success = errors.length === 0 || (onError === 'skip' && storiesProcessed > 0)

    log.info(`Epic ${epicNumber}: Pipeline complete (${storiesProcessed} stories, ${durationMs}ms)`)

    return {
      storiesProcessed,
      success,
      errors,
      durationMs,
    }
  } finally {
    // Always release lock, even on error
    await releaseLock(verbose)
  }
}
