import { rename, unlink } from 'node:fs/promises'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { progressStateSchema } from './schema'
import type { ProgressState } from './types'

/**
 * Default progress file path
 */
export const PROGRESS_FILE = 'progress.txt'

/**
 * Saves progress state to file using atomic write
 *
 * @param state - Progress state to save
 * @param verbose - Enable verbose logging
 */
export async function saveProgress(
  state: ProgressState,
  verbose = false
): Promise<void> {
  const tempPath = `${PROGRESS_FILE}.tmp`
  const content = JSON.stringify(state, null, 2)

  try {
    // Write to temp file first
    await Bun.write(tempPath, content)

    // Atomic rename
    await rename(tempPath, PROGRESS_FILE)

    log.debug(`Progress saved: ${state.lastCompletedStoryKey}`, verbose)
  } catch (error) {
    // Clean up temp file if it exists
    try {
      await unlink(tempPath)
    } catch {
      // Ignore cleanup errors
    }

    throw new OrchestratorError(
      'FILE_WRITE_ERROR',
      'Failed to save progress file',
      { error: error instanceof Error ? error.message : String(error) }
    )
  }
}

/**
 * Loads progress state from file
 *
 * @param verbose - Enable verbose logging
 * @returns Progress state or null if no file exists
 */
export async function loadProgress(verbose = false): Promise<ProgressState | null> {
  const file = Bun.file(PROGRESS_FILE)
  const exists = await file.exists()

  if (!exists) {
    log.debug('No progress file found', verbose)
    return null
  }

  try {
    const content = await file.text()
    const data: unknown = JSON.parse(content)

    const result = progressStateSchema.safeParse(data)
    if (!result.success) {
      throw new OrchestratorError(
        'YAML_PARSE_ERROR',
        'Invalid progress file format',
        { issues: result.error.issues }
      )
    }

    log.debug(`Progress loaded: ${result.data.lastCompletedStoryKey}`, verbose)
    return result.data
  } catch (error) {
    if (error instanceof OrchestratorError) {
      throw error
    }
    throw new OrchestratorError(
      'FILE_READ_ERROR',
      'Failed to read progress file',
      { error: error instanceof Error ? error.message : String(error) }
    )
  }
}

/**
 * Clears the progress file
 *
 * @param verbose - Enable verbose logging
 */
export async function clearProgress(verbose = false): Promise<void> {
  const file = Bun.file(PROGRESS_FILE)
  const exists = await file.exists()

  if (exists) {
    await unlink(PROGRESS_FILE)
    log.debug('Progress file cleared', verbose)
  }
}
