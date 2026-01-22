import { log } from '@/logger'
import { getErrorCode } from '@/errors'
import { releaseLockSync } from '@/progress/lock-manager'

/**
 * Set of PIDs for all spawned child processes
 */
const childPids: Set<number> = new Set()

/**
 * Flag to prevent multiple cleanup calls
 */
let cleanupInProgress = false

/**
 * Registers a child process PID for tracking
 *
 * @param pid - The process ID to track
 */
export function registerProcess(pid: number): void {
  if (pid <= 0) {
    log.warn(`Attempted to register invalid PID: ${pid}`)
    return
  }
  childPids.add(pid)
}

/**
 * Unregisters a child process PID (after process exits)
 *
 * @param pid - The process ID to unregister
 */
export function unregisterProcess(pid: number): void {
  childPids.delete(pid)
}

/**
 * Returns a readonly view of registered PIDs for testing
 */
export function getRegisteredPids(): ReadonlySet<number> {
  return childPids
}

/**
 * Returns the count of registered PIDs
 */
export function getRegisteredCount(): number {
  return childPids.size
}

/**
 * Clears all registered PIDs (for testing purposes)
 */
export function clearRegisteredPids(): void {
  childPids.clear()
  cleanupInProgress = false
}

/**
 * Terminates all registered child processes
 * Called on SIGINT, SIGTERM, or abnormal exit
 */
export function cleanup(): void {
  // Prevent multiple concurrent cleanup calls
  if (cleanupInProgress) return
  cleanupInProgress = true

  // Release lock first (synchronous - safe for signal handlers)
  releaseLockSync()

  const count = childPids.size
  if (count === 0) {
    log.info('No child processes to clean up')
    cleanupInProgress = false
    return
  }

  log.info(`Cleaning up ${count} child process(es)...`)

  for (const pid of childPids) {
    try {
      process.kill(pid, 'SIGTERM')
      log.info(`Sent SIGTERM to PID ${pid}`)
    } catch (error: unknown) {
      // Handle process already dead (ESRCH) or no permission (EPERM)
      const code = getErrorCode(error)
      if (code === 'ESRCH') {
        log.warn(`Process ${pid} already terminated (ESRCH)`)
      } else if (code === 'EPERM') {
        log.error(`No permission to terminate PID ${pid} (EPERM)`)
      } else if (error instanceof Error) {
        log.error(`Failed to terminate PID ${pid}: ${error.message}`)
      } else {
        log.error(`Failed to terminate PID ${pid}: ${String(error)}`)
      }
    }
  }

  // Clear the set after cleanup
  childPids.clear()
  cleanupInProgress = false

  log.info('Cleanup complete')
}

/**
 * Signal handler for graceful shutdown
 */
function handleSignal(signal: string): void {
  log.info(`Received ${signal}, shutting down...`)
  cleanup()
  process.exit(0)
}

// Install signal handlers on module load
process.on('SIGINT', () => handleSignal('SIGINT'))
process.on('SIGTERM', () => handleSignal('SIGTERM'))
