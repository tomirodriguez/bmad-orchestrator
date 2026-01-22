import { rename, unlink } from 'node:fs/promises'
import { unlinkSync, existsSync } from 'node:fs'
import { log } from '@/logger'
import { OrchestratorError, getErrorCode } from '@/errors'
import { lockFileContentSchema } from './lock-schema'
import type { LockFileContent } from './lock-types'

/**
 * Lock file path for concurrent run prevention
 */
export const LOCK_FILE = '.bmad-orchestrator.lock'

/**
 * Checks if a process with the given PID is still running
 *
 * @param pid - Process ID to check
 * @returns true if process is running, false otherwise
 */
export function isProcessRunning(pid: number): boolean {
  try {
    // Sending signal 0 doesn't actually send a signal,
    // but checks if the process exists and we have permission
    process.kill(pid, 0)
    return true
  } catch (error: unknown) {
    const code = getErrorCode(error)
    // ESRCH: No such process
    // EPERM: No permission (process exists but different user - not our process)
    if (code === 'ESRCH' || code === 'EPERM') {
      return false
    }
    // For any other error, assume process is not running
    return false
  }
}

/**
 * Acquires the lock file, preventing concurrent runs
 *
 * @param verbose - Enable verbose logging
 * @throws OrchestratorError with code ALREADY_RUNNING if lock is held by live process
 */
export async function acquireLock(verbose = false): Promise<void> {
  const file = Bun.file(LOCK_FILE)
  const exists = await file.exists()

  if (exists) {
    // Check if lock is stale
    try {
      const content = await file.text()
      const data: unknown = JSON.parse(content)
      const result = lockFileContentSchema.safeParse(data)

      if (result.success) {
        const { pid, startTimestamp } = result.data

        if (isProcessRunning(pid)) {
          throw new OrchestratorError(
            'ALREADY_RUNNING',
            `Another orchestrator instance is running (PID: ${pid}, started: ${startTimestamp})`,
            { pid, startTimestamp, lockFile: LOCK_FILE }
          )
        }

        // Process is dead, lock is stale
        log.warn(`Removing stale lock file (PID ${pid} no longer running)`)
        await unlink(LOCK_FILE)
      } else {
        // Invalid lock file format, remove it
        log.warn('Removing invalid lock file')
        await unlink(LOCK_FILE)
      }
    } catch (error) {
      if (error instanceof OrchestratorError) {
        throw error
      }
      // Error reading lock file, try to remove it
      log.warn('Error reading lock file, attempting to remove')
      try {
        await unlink(LOCK_FILE)
      } catch {
        // Ignore removal error
      }
    }
  }

  // Create new lock file
  const lockContent: LockFileContent = {
    pid: process.pid,
    startTimestamp: new Date().toISOString(),
  }

  const tempPath = `${LOCK_FILE}.tmp`
  const content = JSON.stringify(lockContent, null, 2)

  try {
    // Atomic write: temp file then rename
    await Bun.write(tempPath, content)
    await rename(tempPath, LOCK_FILE)
    log.debug(`Lock acquired (PID: ${process.pid})`, verbose)
  } catch (error) {
    // Clean up temp file if it exists
    try {
      await unlink(tempPath)
    } catch {
      // Ignore cleanup errors
    }
    throw new OrchestratorError(
      'FILE_WRITE_ERROR',
      'Failed to create lock file',
      { error: error instanceof Error ? error.message : String(error) }
    )
  }
}

/**
 * Releases the lock file
 *
 * @param verbose - Enable verbose logging
 */
export async function releaseLock(verbose = false): Promise<void> {
  const file = Bun.file(LOCK_FILE)
  const exists = await file.exists()

  if (exists) {
    try {
      await unlink(LOCK_FILE)
      log.debug('Lock released', verbose)
    } catch (error) {
      // Log but don't throw - we want cleanup to continue
      log.warn(`Failed to remove lock file: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

/**
 * Synchronously releases the lock file (for use in signal handlers)
 */
export function releaseLockSync(): void {
  try {
    if (existsSync(LOCK_FILE)) {
      unlinkSync(LOCK_FILE)
    }
  } catch {
    // Ignore errors during cleanup
  }
}
