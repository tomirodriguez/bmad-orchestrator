/**
 * Error codes for OrchestratorError
 */
export type ErrorCode =
  | 'NO_STORIES'
  | 'SPRINT_STATUS_NOT_FOUND'
  | 'CLAUDE_SPAWN_FAILED'
  | 'PHASE_TIMEOUT'
  | 'YAML_PARSE_ERROR'
  | 'CONFIG_INVALID'
  | 'INVALID_EPIC_NUMBER'
  | 'FILE_WRITE_ERROR'
  | 'FILE_READ_ERROR'

/**
 * Custom error class for the orchestrator with typed error codes
 */
export class OrchestratorError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public context?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'OrchestratorError'
  }
}
