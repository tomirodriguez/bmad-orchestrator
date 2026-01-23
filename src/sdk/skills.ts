/**
 * BMAD Skills Configuration and Execution
 *
 * Provides configuration and execution for BMAD skills via the SDK.
 * Enables workflow and agent skills to be invoked programmatically.
 */

import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeQuery, type QueryResult } from '@/sdk/query'
import {
  type SDKQueryOptions,
  type SDKMessage,
  type SDKContentBlock,
  type ExecutionMetrics,
  isAssistantMessage,
} from '@/sdk/types'

/**
 * Skill tool use content block
 *
 * Represents a Skill tool invocation in an assistant message.
 * Used when Claude invokes a BMAD skill.
 */
export interface SDKSkillToolUse {
  type: 'tool_use'
  name: 'Skill'
  input: {
    skill: string
    args?: string
  }
  id: string
}

/**
 * Type guard to check if a content block is a Skill tool use
 *
 * @param block - Content block from an assistant message
 * @returns True if the block is a Skill tool use
 */
export function isSkillToolUse(block: SDKContentBlock): block is SDKSkillToolUse {
  return block.type === 'tool_use' && block.name === 'Skill'
}

/**
 * Result of a skill execution
 */
export interface SkillExecutionResult {
  /** The skill path that was invoked */
  skillPath: string
  /** Whether the skill executed successfully */
  success: boolean
  /** Skill output (from assistant messages after tool use) */
  output: string
  /** All messages from the execution */
  messages: SDKMessage[]
  /** Execution metrics */
  metrics: ExecutionMetrics
  /** Session ID */
  sessionId: string
}

/**
 * Default SDK options for BMAD skills execution
 *
 * These options configure the SDK to:
 * - Load project settings (CLAUDE.md and skills) via settingSources: ['project']
 * - Use the current working directory for correct project context
 * - Enable the Skill tool for invoking BMAD skills
 * - Include partial messages for streaming
 */
export const BMAD_SKILLS_OPTIONS: Partial<SDKQueryOptions> = {
  settingSources: ['project'],
  cwd: process.cwd(),
  allowedTools: ['Skill'],
  includePartialMessages: true,
}

/**
 * Get SDK options configured for BMAD skills
 *
 * Merges the base BMAD skills options with any provided overrides.
 * Special handling for allowedTools to combine arrays without duplicates.
 *
 * @param overrides - Options to merge with defaults
 * @returns Complete SDK options for skills execution
 *
 * @example
 * ```typescript
 * const options = getSkillsOptions({ maxTurns: 5 })
 * // Returns: { settingSources: ['project'], cwd: '...', allowedTools: ['Skill'], maxTurns: 5, ... }
 * ```
 */
export function getSkillsOptions(
  overrides?: Partial<SDKQueryOptions>
): Partial<SDKQueryOptions> {
  const baseOptions = { ...BMAD_SKILLS_OPTIONS }

  if (overrides) {
    // Merge allowedTools arrays if both present, removing duplicates
    let mergedAllowedTools: string[] | undefined
    if (overrides.allowedTools && baseOptions.allowedTools) {
      const combined = new Set([
        ...baseOptions.allowedTools,
        ...overrides.allowedTools,
      ])
      mergedAllowedTools = [...combined]
    }

    const result = { ...baseOptions, ...overrides }

    // Restore merged allowedTools if we did the merge
    if (mergedAllowedTools) {
      result.allowedTools = mergedAllowedTools
    }

    return result
  }

  return baseOptions
}

/**
 * Execute a BMAD skill via the SDK
 *
 * Invokes a BMAD skill (workflow or agent) and captures the output.
 * The skill is invoked by sending a prompt with the skill path.
 *
 * @param skillPath - The skill path (e.g., '/bmad:bmm:workflows:research')
 * @param args - Optional arguments to pass to the skill
 * @param options - Additional SDK options
 * @returns SkillExecutionResult with output and metrics
 *
 * @example
 * ```typescript
 * // Invoke a workflow skill
 * const result = await executeSkill('/bmad:bmm:workflows:research', 'market analysis')
 * console.log(result.output)
 *
 * // Invoke an agent skill
 * const agentResult = await executeSkill('/bmad:bmm:agents:analyst')
 * console.log(agentResult.output)
 * ```
 */
export async function executeSkill(
  skillPath: string,
  args?: string,
  options?: Partial<SDKQueryOptions>
): Promise<SkillExecutionResult> {
  const verbose = options?.verbose ?? false

  // Build the prompt to invoke the skill
  const prompt = args ? `${skillPath} ${args}` : skillPath

  log.info(`Invoking BMAD skill: ${skillPath}`)
  log.debug(`Skill prompt: ${prompt}`, verbose)

  const mergedOptions = getSkillsOptions(options)

  const messages: SDKMessage[] = []
  let sessionId = ''
  let metrics: ExecutionMetrics = {
    sessionId: '',
    startTime: new Date(),
    toolCalls: [],
    errors: [],
    totalCostUsd: 0,
    tokenUsage: { input: 0, output: 0 },
  }
  let output = ''

  try {
    const generator = executeQuery(prompt, mergedOptions)
    let result: IteratorResult<SDKMessage, QueryResult>

    do {
      result = await generator.next()

      if (!result.done) {
        const message = result.value
        messages.push(message)

        // Detect skill tool use and text output in assistant messages
        if (isAssistantMessage(message)) {
          for (const block of message.message.content) {
            if (isSkillToolUse(block)) {
              log.debug(`Skill tool use detected: ${block.input.skill}`, verbose)
            } else if (block.type === 'text' && block.text) {
              // Capture text output from assistant
              output += block.text
            }
          }
        }
      }
    } while (!result.done)

    // Extract final values from query result
    sessionId = result.value.sessionId
    metrics = result.value.metrics

    log.info(`BMAD skill completed: ${skillPath}`)

    return {
      skillPath,
      success: true,
      output: output.trim(),
      messages,
      metrics,
      sessionId,
    }
  } catch (error) {
    if (error instanceof OrchestratorError) {
      log.error(`Skill execution failed: ${error.message}`)
      throw error
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error(`Skill execution failed: ${errorMessage}`)
    throw new OrchestratorError('SDK_QUERY_FAILED', `Skill execution failed: ${errorMessage}`, {
      skillPath,
      args,
    })
  }
}

/**
 * Validate that BMAD skills can be invoked via SDK
 *
 * This function is used for integration testing to verify
 * skills compatibility with the SDK.
 *
 * @param skillPath - The skill to validate
 * @param options - SDK options
 * @returns True if skill can be invoked
 */
export async function validateSkillCompatibility(
  skillPath: string,
  options?: Partial<SDKQueryOptions>
): Promise<boolean> {
  try {
    const result = await executeSkill(skillPath, undefined, {
      ...options,
      maxTurns: 1, // Limit turns for validation
    })

    return result.success
  } catch {
    return false
  }
}
