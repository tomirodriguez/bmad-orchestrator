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
  | 'ALREADY_RUNNING'
  | 'STORY_NOT_FOUND'
  | 'SDK_QUERY_FAILED'
  | 'INVALID_AGENT_NAME'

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

/**
 * Extracts the error code from a Node.js system error
 * Returns undefined if error doesn't have a string code property
 *
 * @param error - The error to extract code from
 * @returns The error code string, or undefined if not available
 */
export function getErrorCode(error: unknown): string | undefined {
  if (!(error instanceof Error)) {
    return undefined
  }
  if (!Object.prototype.hasOwnProperty.call(error, 'code')) {
    return undefined
  }
  const descriptor = Object.getOwnPropertyDescriptor(error, 'code')
  const code = descriptor?.value
  return typeof code === 'string' ? code : undefined
}
