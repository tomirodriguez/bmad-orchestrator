/**
 * Default timeout for Claude Code execution (10 minutes)
 */
export const DEFAULT_CLAUDE_TIMEOUT_MS = 10 * 60 * 1000

/**
 * Options for executing Claude Code
 */
export interface ClaudeExecuteOptions {
  /** Working directory for Claude Code (defaults to process.cwd()) */
  cwd?: string
  /** Enable verbose logging */
  verbose?: boolean
  /** Timeout in milliseconds (defaults to 10 minutes) */
  timeout?: number
}

/**
 * Result from Claude Code execution
 */
export interface ClaudeExecuteResult {
  /** Whether the execution completed successfully */
  success: boolean
  /** Captured stdout from Claude Code */
  stdout: string
  /** Captured stderr from Claude Code */
  stderr: string
  /** Process exit code */
  exitCode: number
  /** Whether the process was killed due to timeout */
  timedOut: boolean
}
