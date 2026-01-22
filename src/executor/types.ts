/**
 * Options for executing Claude Code
 */
export interface ClaudeExecuteOptions {
  /** Working directory for Claude Code (defaults to process.cwd()) */
  cwd?: string
  /** Enable verbose output streaming */
  verbose?: boolean
  /** Timeout in milliseconds (optional, for future use) */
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
}
