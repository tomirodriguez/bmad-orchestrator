import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { readSprintStatus, updateStoryStatus, checkEpicCompletion } from '@/sprint/status-manager'
import { getNextStory, parseStoryKey, validateStoryKeyInEpic } from '@/sprint/story-selector'
import { findResumeStartIndex } from '@/sprint/resume-helper'
import { saveProgress, loadProgress, clearProgress } from '@/progress/progress-manager'
import { acquireLock, releaseLock } from '@/progress/lock-manager'
import { promptResume } from '@/progress/prompt'
import { commitStory } from '@/git/auto-commit'
import type { ProgressState } from '@/progress/types'
import type { Story, SprintStatus } from '@/sprint/types'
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
 * All phases in execution order
 */
const PHASES: Phase[] = ['create-story', 'dev-story', 'code-review']

/**
 * Maps story status to the phase it should start from
 * Returns null if story should be skipped (already done)
 *
 * Status → Phase mapping:
 * - backlog → create-story (needs story file created)
 * - ready-for-dev → dev-story (story file exists, ready for implementation)
 * - in-progress → dev-story (implementation in progress, continue)
 * - review → code-review (implementation done, needs review)
 * - done → null (skip entirely)
 */
function getStartingPhaseForStatus(status: string): Phase | null {
  switch (status) {
    case 'backlog':
      return 'create-story'
    case 'ready-for-dev':
    case 'in-progress':
      return 'dev-story'
    case 'review':
      return 'code-review'
    case 'done':
      return null
    default:
      // Unknown status - treat as backlog to be safe
      return 'create-story'
  }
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
 * Gets all stories for an epic from sprint status
 */
function getStoriesForEpic(status: SprintStatus, epicNumber: number): Story[] {
  const stories: Story[] = []

  for (const [key, storyStatus] of Object.entries(status.development_status)) {
    const parsed = parseStoryKey(key)
    if (!parsed || parsed.epicNumber !== epicNumber) continue

    stories.push({
      key,
      epicNumber: parsed.epicNumber,
      storyNumber: parsed.storyNumber,
      title: parsed.title,
      status: storyStatus,
    })
  }

  // Sort by story number
  stories.sort((a, b) => a.storyNumber - b.storyNumber)
  return stories
}

/**
 * Gets the human-readable label for a phase
 */
function getPhaseLabel(phase: Phase): string {
  switch (phase) {
    case 'create-story':
      return 'Create Story'
    case 'dev-story':
      return 'Dev Story'
    case 'code-review':
      return 'Code Review'
    default:
      return phase
  }
}

/**
 * Executes a phase based on its type
 */
async function executePhase(
  phase: Phase,
  storyKey: string,
  options: PhaseOptions
): Promise<void> {
  switch (phase) {
    case 'create-story':
      await executeCreateStory(storyKey, options)
      break
    case 'dev-story':
      await executeDevStory(storyKey, options)
      break
    case 'code-review':
      await executeCodeReview(storyKey, options)
      break
  }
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
 * Processes a single story through phases
 *
 * @param storyKey - Story key to process
 * @param epicNumber - Epic number for progress tracking
 * @param options - Phase execution options
 * @param startFromPhase - Phase to start from (for resume)
 * @param currentStoriesCompleted - Count of stories completed so far
 * @param useRetry - Whether to use retry logic
 */
async function processStory(
  storyKey: string,
  epicNumber: number,
  options: PhaseOptions,
  startFromPhase: Phase | null,
  currentStoriesCompleted: number,
  useRetry: boolean
): Promise<void> {
  const { verbose = false } = options

  const startIndex = startFromPhase ? PHASES.indexOf(startFromPhase) : 0

  if (startIndex > 0) {
    const skippedPhases = PHASES.slice(0, startIndex)
    log.debug(`Skipping completed phases: ${skippedPhases.join(', ')}`, verbose)
  }

  for (let i = startIndex; i < PHASES.length; i++) {
    const phase = PHASES[i]
    if (!phase) continue

    // Save progress BEFORE starting phase (so we can resume from here)
    const progressState: ProgressState = {
      epicNumber,
      lastCompletedStoryKey: storyKey,
      currentPhase: phase,
      timestamp: new Date().toISOString(),
      storiesCompleted: currentStoriesCompleted,
    }
    await saveProgress(progressState, verbose)

    log.info(`Story ${storyKey}: ${getPhaseLabel(phase)} phase`)

    if (useRetry) {
      await executePhaseWithRetry(
        () => executePhase(phase, storyKey, options),
        storyKey,
        phase,
        verbose
      )
    } else {
      await executePhase(phase, storyKey, options)
    }
  }

  log.info(`Story ${storyKey}: ✓ Complete`)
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
  const { verbose = false, onError = 'abort', cwd, resume = false, noCommit = false, fromStory } = options
  const startTime = Date.now()
  const errors: StoryError[] = []
  let storiesProcessed = 0
  let startFromPhase: Phase | null = null
  let skipCompletedStories = false
  let lastCompletedKey: string | null = null

  // Acquire lock before any processing
  await acquireLock(verbose)

  try {
    // Check for existing progress (only if not using --from-story)
    // --from-story takes precedence over resume
    if (!fromStory) {
      const existingProgress = await loadProgress(verbose)

      if (existingProgress) {
        // Validate epic matches
        if (existingProgress.epicNumber !== epicNumber) {
          log.warn(`Progress file is for Epic ${existingProgress.epicNumber}, but running Epic ${epicNumber}`)
          log.warn('Clearing progress and starting fresh')
          await clearProgress(verbose)
        } else {
          // Determine whether to resume
          let shouldResume = resume

          if (!shouldResume) {
            shouldResume = await promptResume(existingProgress)
          }

          if (shouldResume) {
            const phaseInfo = existingProgress.currentPhase
              ? `, phase: ${existingProgress.currentPhase}`
              : ''
            log.info(`Resuming from Story ${existingProgress.lastCompletedStoryKey}${phaseInfo}`)

            // Track completed stories to skip
            storiesProcessed = existingProgress.storiesCompleted
            lastCompletedKey = existingProgress.lastCompletedStoryKey
            skipCompletedStories = true

            // If we have a currentPhase, we were interrupted mid-story
            if (existingProgress.currentPhase) {
              startFromPhase = existingProgress.currentPhase
            }
          } else {
            log.info('User declined resume, starting fresh')
            await clearProgress(verbose)
          }
        }
      }
    }

    log.info(`Epic ${epicNumber}: Starting...`)

    // Read sprint status
    const status = await readSprintStatus(undefined, verbose)

    // Phase options to pass to handlers
    const phaseOptions: PhaseOptions = { verbose, cwd }

    // Get all stories for the epic
    const allStories = getStoriesForEpic(status, epicNumber)

    // Determine starting index
    let startIndex = 0

    // Handle --from-story flag (takes precedence over resume)
    if (fromStory) {
      const targetStory = validateStoryKeyInEpic(status, epicNumber, fromStory, verbose)
      const targetIndex = allStories.findIndex(s => s.key === targetStory.key)

      if (targetIndex === -1) {
        // This shouldn't happen since validateStoryKeyInEpic validates, but be defensive
        throw new OrchestratorError(
          'STORY_NOT_FOUND',
          `Story "${fromStory}" not found in stories list`,
          { fromStory, epicNumber }
        )
      }

      startIndex = targetIndex
      log.info(`Starting from story: ${targetStory.key}`)

      // Skip stories before the target
      if (startIndex > 0) {
        const skippedStories = allStories.slice(0, startIndex).map(s => s.key)
        log.debug(`Skipping ${startIndex} stories: ${skippedStories.join(', ')}`, verbose)
      }
    } else if (skipCompletedStories && lastCompletedKey) {
      // Existing resume logic (only if --from-story not provided)
      startIndex = findResumeStartIndex(allStories, lastCompletedKey)
      log.debug(`Resume: Starting from story index ${startIndex}`, verbose)

      // If we're resuming mid-story, we need to process that story first
      if (startFromPhase) {
        // Find the story we were interrupted in
        const interruptedStoryIndex = allStories.findIndex(s => s.key === lastCompletedKey)
        if (interruptedStoryIndex !== -1) {
          startIndex = interruptedStoryIndex
          log.debug(`Resume: Starting mid-story at index ${startIndex}, phase: ${startFromPhase}`, verbose)
        }
      }
    }

    // Main processing loop
    for (let i = startIndex; i < allStories.length; i++) {
      const story = allStories[i]
      if (!story) continue

      // Determine starting phase based on story status
      const statusBasedPhase = getStartingPhaseForStatus(story.status)

      // Skip completed stories
      if (statusBasedPhase === null) {
        log.debug(`Skipping ${story.key} (status: ${story.status})`, verbose)
        continue
      }

      const storyKey = story.key

      // Determine which phase to start from:
      // 1. If resuming this specific story mid-phase, use the resume phase
      // 2. Otherwise, use the phase determined by story status
      const isResumingThisStory = skipCompletedStories && startFromPhase && story.key === lastCompletedKey
      const phaseToStartFrom = isResumingThisStory ? startFromPhase : statusBasedPhase

      try {
        // Update story status to in-progress before processing (non-critical)
        try {
          await updateStoryStatus(storyKey, 'in-progress', verbose)
        } catch (statusError) {
          const statusMessage = statusError instanceof Error ? statusError.message : String(statusError)
          log.warn(`Failed to update story status to in-progress: ${statusMessage}`)
        }

        await processStory(
          storyKey,
          epicNumber,
          phaseOptions,
          phaseToStartFrom,
          storiesProcessed,
          onError === 'retry'
        )

        // Update story status to done after successful completion (non-critical)
        try {
          await updateStoryStatus(storyKey, 'done', verbose)
        } catch (statusError) {
          const statusMessage = statusError instanceof Error ? statusError.message : String(statusError)
          log.warn(`Failed to update story status to done: ${statusMessage}`)
        }

        // Auto-commit after successful story completion (non-critical)
        if (!noCommit) {
          try {
            await commitStory(storyKey, story.title, verbose)
          } catch (commitError) {
            const commitMessage = commitError instanceof Error ? commitError.message : String(commitError)
            log.warn(`Auto-commit failed: ${commitMessage}`)
          }
        }

        storiesProcessed++

        // Save progress after story completes (between stories)
        const progressState: ProgressState = {
          epicNumber,
          lastCompletedStoryKey: storyKey,
          currentPhase: null, // Between stories
          timestamp: new Date().toISOString(),
          storiesCompleted: storiesProcessed,
        }
        await saveProgress(progressState, verbose)

        // Clear the startFromPhase after first story is processed
        startFromPhase = null

        // Re-read sprint status for next iteration
        // (story status may have been updated by the workflow)
        // Note: We don't need to update status here since we re-check
        // story.status !== 'backlog' on each iteration anyway
        await readSprintStatus(undefined, verbose)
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

    // Re-read sprint status to get latest state for epic completion check
    const finalStatus = await readSprintStatus(undefined, verbose)

    // Check if epic is complete (all stories done)
    const epicComplete = checkEpicCompletion(finalStatus, epicNumber, verbose)

    if (epicComplete) {
      log.info(`Epic ${epicNumber} complete: ${storiesProcessed} stories processed`)

      // Clear progress file on successful epic completion (non-critical)
      try {
        await clearProgress(verbose)
        log.debug(`Epic ${epicNumber}: Progress file cleared (clean state)`, verbose)
      } catch (clearError) {
        const clearMessage = clearError instanceof Error ? clearError.message : String(clearError)
        log.warn(`Failed to clear progress file: ${clearMessage}`)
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
      epicComplete,
    }
  } finally {
    // Always release lock, even on error
    await releaseLock(verbose)
  }
}
