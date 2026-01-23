import { describe, test, expect, mock, beforeEach } from 'bun:test'
import { OrchestratorError } from '@/errors'
import type { SDKMessage, SDKSystemMessage, SDKAssistantMessage, SDKResultMessage } from '@/sdk/types'

// Create mock messages for testing
function createMockSystemMessage(): SDKSystemMessage {
  return {
    type: 'system',
    subtype: 'init',
    session_id: 'skill-test-session',
    cwd: '/test',
    model: 'claude-sonnet-4-20250514',
    permissionMode: 'default',
    tools: ['Skill', 'Read'],
  }
}

function createMockSkillToolUseMessage(): SDKAssistantMessage {
  return {
    type: 'assistant',
    message: {
      content: [
        {
          type: 'tool_use',
          name: 'Skill',
          input: { skill: 'bmad:bmm:workflows:research', args: 'test topic' },
          id: 'toolu_skill_1',
        },
      ],
    },
  }
}

function createMockAgentToolUseMessage(): SDKAssistantMessage {
  return {
    type: 'assistant',
    message: {
      content: [
        {
          type: 'tool_use',
          name: 'Skill',
          input: { skill: 'bmad:bmm:agents:analyst' },
          id: 'toolu_agent_1',
        },
      ],
    },
  }
}

function createMockTextResponseMessage(text: string): SDKAssistantMessage {
  return {
    type: 'assistant',
    message: {
      content: [{ type: 'text', text }],
    },
  }
}

function createMockResultMessage(options?: Partial<SDKResultMessage>): SDKResultMessage {
  return {
    type: 'result',
    subtype: 'success',
    is_error: false,
    total_cost_usd: 0.002,
    usage: { input_tokens: 100, output_tokens: 50 },
    duration_ms: 2000,
    num_turns: 2,
    ...options,
  }
}

// Store the mock function reference
let mockExecuteQuery: ReturnType<typeof mock>

// Create default message sequence for workflow skill
function createWorkflowSkillMessages(): SDKMessage[] {
  return [
    createMockSystemMessage(),
    createMockSkillToolUseMessage(),
    createMockTextResponseMessage('Research completed successfully. Here are the findings...'),
    createMockResultMessage(),
  ]
}

// Create message sequence for agent skill
function createAgentSkillMessages(): SDKMessage[] {
  return [
    createMockSystemMessage(),
    createMockAgentToolUseMessage(),
    createMockTextResponseMessage('Analysis complete. The analyst has provided insights...'),
    createMockResultMessage(),
  ]
}

// Mock async generator factory
function createMockQueryGenerator(messages: SDKMessage[]) {
  return async function* () {
    for (const message of messages) {
      yield message
    }
    // Return the QueryResult
    return {
      messages,
      sessionId: 'skill-test-session',
      metrics: {
        sessionId: 'skill-test-session',
        startTime: new Date(),
        toolCalls: [],
        errors: [],
        totalCostUsd: 0.002,
        tokenUsage: { input: 100, output: 50 },
      },
    }
  }
}

// Setup mock before imports
mockExecuteQuery = mock(() => createMockQueryGenerator(createWorkflowSkillMessages())())

mock.module('@/sdk/query', () => ({
  executeQuery: mockExecuteQuery,
}))

// Import after mocking
const skillsModule = await import('@/sdk/skills')
const { getSkillsOptions, executeSkill, isSkillToolUse, BMAD_SKILLS_OPTIONS } = skillsModule

// Import type separately
import type { SDKSkillToolUse } from '@/sdk/skills'

describe('BMAD_SKILLS_OPTIONS constant', () => {
  test('includes settingSources with project (AC #1)', () => {
    expect(BMAD_SKILLS_OPTIONS.settingSources).toBeDefined()
    expect(BMAD_SKILLS_OPTIONS.settingSources).toContain('project')
  })

  test('includes cwd set to process.cwd() (AC #2)', () => {
    expect(BMAD_SKILLS_OPTIONS.cwd).toBeDefined()
    expect(BMAD_SKILLS_OPTIONS.cwd).toBe(process.cwd())
  })

  test('includes Skill in allowedTools array (AC #3)', () => {
    expect(BMAD_SKILLS_OPTIONS.allowedTools).toBeDefined()
    expect(BMAD_SKILLS_OPTIONS.allowedTools).toContain('Skill')
  })

  test('enables partial messages for streaming', () => {
    expect(BMAD_SKILLS_OPTIONS.includePartialMessages).toBe(true)
  })
})

describe('getSkillsOptions', () => {
  test('returns base options when no overrides provided', () => {
    const options = getSkillsOptions()

    expect(options.settingSources).toContain('project')
    expect(options.cwd).toBe(process.cwd())
    expect(options.allowedTools).toContain('Skill')
  })

  test('merges allowedTools arrays without duplicates', () => {
    const options = getSkillsOptions({ allowedTools: ['Read', 'Write', 'Skill'] })

    expect(options.allowedTools).toContain('Skill')
    expect(options.allowedTools).toContain('Read')
    expect(options.allowedTools).toContain('Write')
    // Should not have duplicates
    const skillCount = options.allowedTools?.filter(t => t === 'Skill').length ?? 0
    expect(skillCount).toBe(1)
  })

  test('overrides non-array options', () => {
    const options = getSkillsOptions({ maxTurns: 5, verbose: true })

    expect(options.maxTurns).toBe(5)
    expect(options.verbose).toBe(true)
    // Base options should still be present
    expect(options.settingSources).toContain('project')
  })

  test('allows overriding cwd', () => {
    const options = getSkillsOptions({ cwd: '/custom/path' })

    expect(options.cwd).toBe('/custom/path')
  })
})

describe('isSkillToolUse type guard', () => {
  test('returns true for Skill tool use content block', () => {
    const block: SDKSkillToolUse = {
      type: 'tool_use',
      name: 'Skill',
      input: { skill: 'bmad:bmm:agents:analyst' },
      id: 'toolu_1',
    }

    expect(isSkillToolUse(block)).toBe(true)
  })

  test('returns false for other tool use (e.g., Read)', () => {
    const block = {
      type: 'tool_use' as const,
      name: 'Read',
      input: { file_path: '/test.ts' },
      id: 'toolu_2',
    }

    expect(isSkillToolUse(block)).toBe(false)
  })

  test('returns false for text content block', () => {
    const block = { type: 'text' as const, text: 'Hello world' }

    expect(isSkillToolUse(block)).toBe(false)
  })

  test('returns false for tool_use without name field', () => {
    const block = { type: 'tool_use' as const, input: {}, id: 'toolu_3' }

    expect(isSkillToolUse(block)).toBe(false)
  })
})

describe('executeSkill', () => {
  beforeEach(() => {
    mockExecuteQuery.mockClear()
    mockExecuteQuery.mockImplementation(() =>
      createMockQueryGenerator(createWorkflowSkillMessages())()
    )
  })

  describe('workflow skill execution (AC #4, #7)', () => {
    test('invokes workflow skill successfully', async () => {
      const result = await executeSkill('/bmad:bmm:workflows:research', 'test topic')

      expect(result.success).toBe(true)
      expect(result.skillPath).toBe('/bmad:bmm:workflows:research')
    })

    test('captures session ID from execution', async () => {
      const result = await executeSkill('/bmad:bmm:workflows:research')

      expect(result.sessionId).toBe('skill-test-session')
    })

    test('builds prompt with skill path and args', async () => {
      await executeSkill('/bmad:bmm:workflows:research', 'market analysis')

      expect(mockExecuteQuery).toHaveBeenCalledWith(
        '/bmad:bmm:workflows:research market analysis',
        expect.any(Object)
      )
    })

    test('builds prompt with skill path only when no args', async () => {
      await executeSkill('/bmad:bmm:workflows:research')

      expect(mockExecuteQuery).toHaveBeenCalledWith(
        '/bmad:bmm:workflows:research',
        expect.any(Object)
      )
    })
  })

  describe('agent skill execution (AC #7)', () => {
    beforeEach(() => {
      mockExecuteQuery.mockImplementation(() =>
        createMockQueryGenerator(createAgentSkillMessages())()
      )
    })

    test('invokes agent skill successfully', async () => {
      const result = await executeSkill('/bmad:bmm:agents:analyst')

      expect(result.success).toBe(true)
      expect(result.skillPath).toBe('/bmad:bmm:agents:analyst')
    })

    test('captures agent response in output', async () => {
      const result = await executeSkill('/bmad:bmm:agents:analyst')

      expect(result.output).toContain('Analysis complete')
    })
  })

  describe('skill output capture (AC #5)', () => {
    test('captures skill output from assistant text messages', async () => {
      const result = await executeSkill('/bmad:bmm:workflows:research')

      expect(result.output).toContain('Research completed successfully')
    })

    test('collects all streaming messages', async () => {
      const result = await executeSkill('/bmad:bmm:workflows:research')

      expect(result.messages.length).toBeGreaterThan(0)
    })

    test('extracts metrics from execution', async () => {
      const result = await executeSkill('/bmad:bmm:workflows:research')

      expect(result.metrics.totalCostUsd).toBeGreaterThan(0)
      expect(result.metrics.tokenUsage.input).toBeGreaterThan(0)
      expect(result.metrics.tokenUsage.output).toBeGreaterThan(0)
    })
  })

  describe('options handling', () => {
    test('uses getSkillsOptions for configuration', async () => {
      await executeSkill('/bmad:bmm:workflows:research', undefined, { verbose: true })

      expect(mockExecuteQuery).toHaveBeenCalled()
      const callArgs = mockExecuteQuery.mock.calls[0]
      expect(callArgs).toBeDefined()
      if (callArgs) {
        const options = callArgs[1]
        expect(options.settingSources).toContain('project')
        expect(options.allowedTools).toContain('Skill')
      }
    })

    test('merges custom options with skill defaults', async () => {
      await executeSkill('/bmad:bmm:workflows:research', undefined, {
        maxTurns: 3,
        allowedTools: ['Read'],
      })

      // Verify the function was called and check all calls
      expect(mockExecuteQuery).toHaveBeenCalled()
      const lastCallIndex = mockExecuteQuery.mock.calls.length - 1
      const callArgs = mockExecuteQuery.mock.calls[lastCallIndex]
      if (callArgs) {
        const options = callArgs[1]
        expect(options?.maxTurns).toBe(3)
        expect(options?.allowedTools).toContain('Skill')
        expect(options?.allowedTools).toContain('Read')
      }
    })
  })

  describe('error handling', () => {
    test('throws OrchestratorError on SDK failure', async () => {
      mockExecuteQuery.mockImplementation(() => {
        throw new Error('SDK connection failed')
      })

      await expect(executeSkill('/bmad:bmm:workflows:research')).rejects.toThrow(OrchestratorError)
    })

    test('includes skill path in error context', async () => {
      mockExecuteQuery.mockImplementation(() => {
        throw new Error('SDK failed')
      })

      try {
        await executeSkill('/bmad:bmm:workflows:research', 'args')
        throw new Error('Expected executeSkill to throw')
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError)
        if (error instanceof OrchestratorError) {
          expect(error.code).toBe('SDK_QUERY_FAILED')
          expect(error.context?.skillPath).toBe('/bmad:bmm:workflows:research')
        }
      }
    })

    test('preserves OrchestratorError when re-thrown', async () => {
      const originalError = new OrchestratorError('SDK_QUERY_FAILED', 'Original error')
      mockExecuteQuery.mockImplementation(() => {
        throw originalError
      })

      try {
        await executeSkill('/bmad:bmm:workflows:research')
        expect(true).toBe(false)
      } catch (error) {
        expect(error).toBe(originalError)
      }
    })
  })
})

describe('SkillExecutionResult interface', () => {
  beforeEach(() => {
    mockExecuteQuery.mockClear()
    mockExecuteQuery.mockImplementation(() =>
      createMockQueryGenerator(createWorkflowSkillMessages())()
    )
  })

  test('includes all required fields', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(result).toHaveProperty('skillPath')
    expect(result).toHaveProperty('success')
    expect(result).toHaveProperty('output')
    expect(result).toHaveProperty('messages')
    expect(result).toHaveProperty('metrics')
    expect(result).toHaveProperty('sessionId')
  })

  test('skillPath matches invoked skill', async () => {
    const result = await executeSkill('/bmad:bmm:agents:dev')

    expect(result.skillPath).toBe('/bmad:bmm:agents:dev')
  })

  test('success is true on successful execution', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(result.success).toBe(true)
  })

  test('output is trimmed string', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(typeof result.output).toBe('string')
    expect(result.output).toBe(result.output.trim())
  })

  test('messages is array of SDK messages', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(Array.isArray(result.messages)).toBe(true)
  })

  test('metrics contains execution data', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(result.metrics.sessionId).toBe('skill-test-session')
    expect(typeof result.metrics.totalCostUsd).toBe('number')
    expect(typeof result.metrics.tokenUsage.input).toBe('number')
    expect(typeof result.metrics.tokenUsage.output).toBe('number')
  })
})

describe('Integration: options flow (AC #1, #2, #3)', () => {
  beforeEach(() => {
    mockExecuteQuery.mockClear()
    mockExecuteQuery.mockImplementation(() =>
      createMockQueryGenerator(createWorkflowSkillMessages())()
    )
  })

  test('getSkillsOptions returns correct settingSources (AC #1)', () => {
    const options = getSkillsOptions()
    expect(options.settingSources).toEqual(['project'])
  })

  test('getSkillsOptions returns correct cwd (AC #2)', () => {
    const options = getSkillsOptions()
    expect(options.cwd).toBe(process.cwd())
  })

  test("getSkillsOptions includes 'Skill' in allowedTools (AC #3)", () => {
    const options = getSkillsOptions()
    expect(options.allowedTools).toContain('Skill')
  })

  test('options merge correctly with executeQuery defaults', async () => {
    await executeSkill('/bmad:bmm:workflows:research', undefined, {
      verbose: true,
      maxTurns: 10,
    })

    const callArgs = mockExecuteQuery.mock.calls[0]
    if (callArgs) {
      const options = callArgs[1]
      // Base skill options
      expect(options.settingSources).toContain('project')
      expect(options.cwd).toBe(process.cwd())
      expect(options.allowedTools).toContain('Skill')
      // Custom options
      expect(options.verbose).toBe(true)
      expect(options.maxTurns).toBe(10)
    }
  })
})

// Import validateSkillCompatibility for testing
const { validateSkillCompatibility } = skillsModule

describe('validateSkillCompatibility', () => {
  beforeEach(() => {
    mockExecuteQuery.mockClear()
    mockExecuteQuery.mockImplementation(() =>
      createMockQueryGenerator(createWorkflowSkillMessages())()
    )
  })

  test('returns true when skill executes successfully', async () => {
    const result = await validateSkillCompatibility('/bmad:bmm:workflows:research')

    expect(result).toBe(true)
  })

  test('returns false when skill execution fails', async () => {
    mockExecuteQuery.mockImplementation(() => {
      throw new Error('SDK failed')
    })

    const result = await validateSkillCompatibility('/bmad:bmm:workflows:research')

    expect(result).toBe(false)
  })

  test('passes maxTurns: 1 to limit execution', async () => {
    await validateSkillCompatibility('/bmad:bmm:workflows:research')

    const callArgs = mockExecuteQuery.mock.calls[0]
    if (callArgs) {
      const options = callArgs[1]
      expect(options.maxTurns).toBe(1)
    }
  })

  test('merges custom options with defaults', async () => {
    await validateSkillCompatibility('/bmad:bmm:workflows:research', { verbose: true })

    const callArgs = mockExecuteQuery.mock.calls[0]
    if (callArgs) {
      const options = callArgs[1]
      expect(options.verbose).toBe(true)
      expect(options.maxTurns).toBe(1)
      expect(options.allowedTools).toContain('Skill')
    }
  })
})
