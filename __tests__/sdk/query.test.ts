import { describe, test, expect, mock, beforeEach, afterEach } from 'bun:test'
import { OrchestratorError } from '@/errors'
import type { SDKMessage, SDKSystemMessage, SDKAssistantMessage, SDKResultMessage } from '@/sdk/types'

// Create mock messages for testing
function createMockSystemMessage(): SDKSystemMessage {
  return {
    type: 'system',
    subtype: 'init',
    session_id: 'test-session-123',
    cwd: '/test',
    model: 'claude-sonnet-4-20250514',
    permissionMode: 'default',
    tools: ['Read', 'Edit'],
  }
}

function createMockAssistantMessage(): SDKAssistantMessage {
  return {
    type: 'assistant',
    message: { content: [{ type: 'text', text: 'Hello!' }] },
  }
}

function createMockResultMessage(options?: Partial<SDKResultMessage>): SDKResultMessage {
  return {
    type: 'result',
    subtype: 'success',
    is_error: false,
    total_cost_usd: 0.001,
    usage: { input_tokens: 10, output_tokens: 5 },
    duration_ms: 1000,
    num_turns: 1,
    ...options,
  }
}

// Mock async generator for SDK query
function createMockQueryGenerator(messages: SDKMessage[]) {
  return async function* () {
    for (const message of messages) {
      yield message
    }
  }
}

// Mock SDK module
const mockQuery = mock(() => {
  return createMockQueryGenerator([
    createMockSystemMessage(),
    createMockAssistantMessage(),
    createMockResultMessage(),
  ])()
})

mock.module('@anthropic-ai/claude-agent-sdk', () => ({
  query: mockQuery,
}))

// Import after mocking
const { executeQuery, executeQueryFull } = await import('@/sdk/query')
type QueryResult = Awaited<ReturnType<typeof executeQueryFull>>

describe('executeQuery', () => {
  beforeEach(() => {
    mockQuery.mockClear()
    mockQuery.mockImplementation(() =>
      createMockQueryGenerator([
        createMockSystemMessage(),
        createMockAssistantMessage(),
        createMockResultMessage(),
      ])()
    )
  })

  describe('message streaming', () => {
    test('yields messages as they arrive', async () => {
      const messages: SDKMessage[] = []
      const generator = executeQuery('test prompt')

      for await (const message of generator) {
        messages.push(message)
      }

      expect(messages.length).toBe(3)
      expect(messages[0].type).toBe('system')
      expect(messages[1].type).toBe('assistant')
      expect(messages[2].type).toBe('result')
    })

    test('returns QueryResult when generator completes', async () => {
      const generator = executeQuery('test prompt')
      let result: IteratorResult<SDKMessage, QueryResult>

      do {
        result = await generator.next()
      } while (!result.done)

      expect(result.value).toBeDefined()
      expect(result.value.messages).toHaveLength(3)
      expect(result.value.sessionId).toBe('test-session-123')
    })

    test('yields each message type in order', async () => {
      const types: string[] = []
      const generator = executeQuery('test prompt')

      for await (const message of generator) {
        types.push(message.type)
      }

      expect(types).toEqual(['system', 'assistant', 'result'])
    })
  })

  describe('session tracking', () => {
    test('captures session_id from init message', async () => {
      const generator = executeQuery('test prompt')
      let result: IteratorResult<SDKMessage, QueryResult>

      do {
        result = await generator.next()
      } while (!result.done)

      expect(result.value.sessionId).toBe('test-session-123')
    })

    test('session_id is empty if no init message', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockAssistantMessage(),
          createMockResultMessage(),
        ])()
      )

      const generator = executeQuery('test prompt')
      let result: IteratorResult<SDKMessage, QueryResult>

      do {
        result = await generator.next()
      } while (!result.done)

      expect(result.value.sessionId).toBe('')
    })
  })

  describe('metrics capture', () => {
    test('captures metrics from result message', async () => {
      const result = await executeQueryFull('test prompt')

      expect(result.metrics.totalCostUsd).toBe(0.001)
      expect(result.metrics.tokenUsage.input).toBe(10)
      expect(result.metrics.tokenUsage.output).toBe(5)
      expect(result.metrics.durationMs).toBe(1000)
    })

    test('initializes metrics with start time', async () => {
      const beforeStart = new Date()
      const result = await executeQueryFull('test prompt')
      const afterStart = new Date()

      expect(result.metrics.startTime.getTime()).toBeGreaterThanOrEqual(beforeStart.getTime())
      expect(result.metrics.startTime.getTime()).toBeLessThanOrEqual(afterStart.getTime())
    })

    test('sets end time when result message arrives', async () => {
      const result = await executeQueryFull('test prompt')

      expect(result.metrics.endTime).toBeDefined()
      if (result.metrics.endTime) {
        expect(result.metrics.endTime.getTime()).toBeGreaterThanOrEqual(
          result.metrics.startTime.getTime()
        )
      }
    })

    test('captures errors from result message', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockSystemMessage(),
          createMockResultMessage({
            is_error: false,
            errors: ['Warning: some issue occurred'],
          }),
        ])()
      )

      const result = await executeQueryFull('test prompt')

      expect(result.metrics.errors).toContain('Warning: some issue occurred')
    })

    test('metrics default to zero when no result message', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockSystemMessage(),
          createMockAssistantMessage(),
        ])()
      )

      const result = await executeQueryFull('test prompt')

      expect(result.metrics.totalCostUsd).toBe(0)
      expect(result.metrics.tokenUsage.input).toBe(0)
      expect(result.metrics.tokenUsage.output).toBe(0)
    })
  })

  describe('options handling', () => {
    test('passes includePartialMessages: true by default', async () => {
      await executeQueryFull('test prompt')

      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            includePartialMessages: true,
          }),
        })
      )
    })

    test('merges custom options with defaults', async () => {
      await executeQueryFull('test prompt', {
        maxTurns: 5,
        permissionMode: 'acceptEdits',
      })

      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: 'test prompt',
          options: expect.objectContaining({
            includePartialMessages: true,
            maxTurns: 5,
            permissionMode: 'acceptEdits',
          }),
        })
      )
    })

    test('allows overriding includePartialMessages', async () => {
      await executeQueryFull('test prompt', {
        includePartialMessages: false,
      })

      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            includePartialMessages: false,
          }),
        })
      )
    })

    test('sets default cwd to process.cwd()', async () => {
      await executeQueryFull('test prompt')

      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            cwd: process.cwd(),
          }),
        })
      )
    })

    test('sets default settingSources to project', async () => {
      await executeQueryFull('test prompt')

      expect(mockQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            settingSources: ['project'],
          }),
        })
      )
    })
  })

  describe('error handling', () => {
    test('throws OrchestratorError when result.is_error is true', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockSystemMessage(),
          createMockResultMessage({
            is_error: true,
            subtype: 'error_during_execution',
            errors: ['Execution failed'],
          }),
        ])()
      )

      const generator = executeQuery('test prompt')

      await expect(async () => {
        for await (const _ of generator) {
          // consume generator
        }
      }).toThrow(OrchestratorError)
    })

    test('OrchestratorError has SDK_QUERY_FAILED code', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockResultMessage({
            is_error: true,
            subtype: 'error_during_execution',
            errors: ['Test error'],
          }),
        ])()
      )

      try {
        await executeQueryFull('test prompt')
        expect(true).toBe(false) // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError)
        if (error instanceof OrchestratorError) {
          expect(error.code).toBe('SDK_QUERY_FAILED')
        }
      }
    })

    test('wraps non-OrchestratorError in OrchestratorError', async () => {
      mockQuery.mockImplementation(() => {
        throw new Error('Network error')
      })

      try {
        await executeQueryFull('test prompt')
        expect(true).toBe(false) // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError)
        if (error instanceof OrchestratorError) {
          expect(error.code).toBe('SDK_QUERY_FAILED')
          expect(error.message).toContain('Network error')
        }
      }
    })

    test('preserves OrchestratorError when thrown', async () => {
      const originalError = new OrchestratorError('SDK_QUERY_FAILED', 'Custom error', {
        test: true,
      })
      mockQuery.mockImplementation(() => {
        throw originalError
      })

      try {
        await executeQueryFull('test prompt')
        expect(true).toBe(false) // Should not reach here
      } catch (error) {
        expect(error).toBe(originalError)
      }
    })

    test('includes prompt snippet in error context', async () => {
      mockQuery.mockImplementation(() => {
        throw new Error('SDK failed')
      })

      try {
        await executeQueryFull('This is a test prompt for error handling')
        expect(true).toBe(false) // Should not reach here
      } catch (error) {
        if (error instanceof OrchestratorError) {
          expect(error.context?.prompt).toBe('This is a test prompt for error handling')
        }
      }
    })

    test('handles unknown error types', async () => {
      mockQuery.mockImplementation(() => {
        throw 'string error' // eslint-disable-line
      })

      try {
        await executeQueryFull('test prompt')
        expect(true).toBe(false) // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError)
        if (error instanceof OrchestratorError) {
          expect(error.message).toContain('Unknown error')
        }
      }
    })
  })

  describe('message validation', () => {
    test('skips invalid messages without type property', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockSystemMessage(),
          { invalid: 'message' } as unknown as SDKMessage,
          createMockResultMessage(),
        ])()
      )

      const messages: SDKMessage[] = []
      const generator = executeQuery('test prompt')

      for await (const message of generator) {
        messages.push(message)
      }

      // Should skip the invalid message
      expect(messages.length).toBe(2)
    })

    test('skips null messages', async () => {
      mockQuery.mockImplementation(() =>
        createMockQueryGenerator([
          createMockSystemMessage(),
          null as unknown as SDKMessage,
          createMockResultMessage(),
        ])()
      )

      const messages: SDKMessage[] = []
      const generator = executeQuery('test prompt')

      for await (const message of generator) {
        messages.push(message)
      }

      expect(messages.length).toBe(2)
    })
  })
})

describe('executeQueryFull', () => {
  beforeEach(() => {
    mockQuery.mockClear()
    mockQuery.mockImplementation(() =>
      createMockQueryGenerator([
        createMockSystemMessage(),
        createMockAssistantMessage(),
        createMockResultMessage(),
      ])()
    )
  })

  test('returns complete QueryResult', async () => {
    const result = await executeQueryFull('test prompt')

    expect(result.messages).toHaveLength(3)
    expect(result.sessionId).toBe('test-session-123')
    expect(result.metrics.totalCostUsd).toBe(0.001)
  })

  test('consumes entire generator', async () => {
    let messageCount = 0
    mockQuery.mockImplementation(() => {
      return (async function* () {
        yield createMockSystemMessage()
        messageCount++
        yield createMockAssistantMessage()
        messageCount++
        yield createMockResultMessage()
        messageCount++
      })()
    })

    await executeQueryFull('test prompt')

    expect(messageCount).toBe(3)
  })

  test('collects all messages in result', async () => {
    mockQuery.mockImplementation(() =>
      createMockQueryGenerator([
        createMockSystemMessage(),
        createMockAssistantMessage(),
        createMockAssistantMessage(),
        createMockAssistantMessage(),
        createMockResultMessage(),
      ])()
    )

    const result = await executeQueryFull('test prompt')

    expect(result.messages).toHaveLength(5)
  })
})

describe('verbose logging', () => {
  // These tests verify the logging behavior indirectly by ensuring
  // the code paths execute without errors

  beforeEach(() => {
    mockQuery.mockClear()
    mockQuery.mockImplementation(() =>
      createMockQueryGenerator([
        createMockSystemMessage(),
        createMockAssistantMessage(),
        createMockResultMessage(),
      ])()
    )
  })

  test('executes without error when verbose is true', async () => {
    const result = await executeQueryFull('test prompt', { verbose: true })
    expect(result.messages).toHaveLength(3)
  })

  test('executes without error when verbose is false', async () => {
    const result = await executeQueryFull('test prompt', { verbose: false })
    expect(result.messages).toHaveLength(3)
  })

  test('executes without error when verbose is not specified', async () => {
    const result = await executeQueryFull('test prompt')
    expect(result.messages).toHaveLength(3)
  })
})

describe('edge cases', () => {
  beforeEach(() => {
    mockQuery.mockClear()
  })

  test('handles empty message stream', async () => {
    mockQuery.mockImplementation(() => createMockQueryGenerator([])())

    const result = await executeQueryFull('test prompt')

    expect(result.messages).toHaveLength(0)
    expect(result.sessionId).toBe('')
    expect(result.metrics.totalCostUsd).toBe(0)
  })

  test('handles very long prompts', async () => {
    mockQuery.mockImplementation(() =>
      createMockQueryGenerator([createMockResultMessage()])()
    )

    const longPrompt = 'a'.repeat(10000)
    const result = await executeQueryFull(longPrompt)

    expect(mockQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: longPrompt,
      })
    )
    expect(result.messages).toHaveLength(1)
  })

  test('handles multiple result messages (takes last one)', async () => {
    mockQuery.mockImplementation(() =>
      createMockQueryGenerator([
        createMockResultMessage({ total_cost_usd: 0.001 }),
        createMockResultMessage({ total_cost_usd: 0.002 }),
      ])()
    )

    const result = await executeQueryFull('test prompt')

    // The metrics should reflect the last result message
    expect(result.metrics.totalCostUsd).toBe(0.002)
  })
})
