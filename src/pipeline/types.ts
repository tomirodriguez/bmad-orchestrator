/**
 * Pipeline phases in execution order
 */
export type Phase = 'create-story' | 'dev-story' | 'code-review'

/**
 * Result from executing a pipeline phase
 */
export interface PhaseResult {
  /** The phase that was executed */
  phase: Phase
  /** Whether the phase completed successfully */
  success: boolean
  /** Output from Claude Code (stdout) */
  output: string
  /** Duration in milliseconds (optional) */
  durationMs?: number
}

/**
 * Options for executing a pipeline phase
 */
export interface PhaseOptions {
  /** Enable verbose output */
  verbose?: boolean
  /** Working directory for Claude Code */
  cwd?: string
}
