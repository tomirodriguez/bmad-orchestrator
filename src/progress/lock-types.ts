/**
 * Content of the lock file for concurrent run prevention
 */
export interface LockFileContent {
  /** Process ID of the orchestrator holding the lock */
  pid: number
  /** ISO timestamp of when the lock was acquired */
  startTimestamp: string
}
