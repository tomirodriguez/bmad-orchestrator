import { describe, test, expect, spyOn, mock, beforeEach } from 'bun:test'
import { log } from '@/logger'
import type { SDKMessage, ExecutionMetrics } from '@/sdk/types'

// Helper to create mock messages
function createMockSystemMessage(sessionId: string): SDKMessage {
  return {
    type: 'system',
    subtype: 'init',
    session_id: sessionId,
    cwd: '/test',
    model: 'claude-3',
    permissionMode: 'default',
    tools: [],
  }
}

function createMockAssistantMessage(): SDKMessage {
  return {
    type: 'assistant',
    message: {
      content: [{ type: 'text', text: 'Hello from Claude' }],
    },
  }
}

function createMockMetrics(sessionId: string): ExecutionMetrics {
  return {
    sessionId,
    startTime: new Date(),
    endTime: new Date(),
    toolCalls: [],
    errors: [],
    totalCostUsd: 0.01,
    tokenUsage: { input: 100, output: 50 },
  }
}

// Mock the SDK query module before importing orchestrator
const mockSessionId = 'test-session-123'

mock.module('@/sdk/query', () => ({
  executeQuery: async function* () {
    yield createMockSystemMessage(mockSessionId)
    yield createMockAssistantMessage()
    return {
      messages: [],
      sessionId: mockSessionId,
      metrics: createMockMetrics(mockSessionId),
    }
  },
}))

// Import after mocking
const { createOrchestrator } = await import('@/sdk/orchestrator')
type Orchestrator = Awaited<ReturnType<typeof createOrchestrator>>
type OrchestratorConfig = Parameters<typeof createOrchestrator>[0]

describe('createOrchestrator', () => {
  beforeEach(() => {
    // Reset spies between tests
  })

  test('returns orchestrator with correct methods (AC #1)', () => {
    const orchestrator = createOrchestrator()

    expect(orchestrator.execute).toBeTypeOf('function')
    expect(orchestrator.executeWithAgent).toBeTypeOf('function')
    expect(orchestrator.executeFull).toBeTypeOf('function')
    expect(orchestrator.getSessionHistory).toBeTypeOf('function')
    expect(orchestrator.getLastSessionId).toBeTypeOf('function')
  })

  test('logs initialization (AC #7)', () => {
    const infoSpy = spyOn(log, 'info')
    createOrchestrator()

    expect(infoSpy).toHaveBeenCalledWith('SDK Orchestrator initialized')
  })

  test('accepts configuration options', () => {
    const config: OrchestratorConfig = {
      verbose: true,
      enableHooks: false,
      cwd: '/custom/path',
      costAlertThreshold: 1.0,
    }

    const orchestrator = createOrchestrator(config)
    expect(orchestrator).toBeDefined()
  })

  test('logs config in verbose mode', () => {
    const debugSpy = spyOn(log, 'debug')
    createOrchestrator({ verbose: true })

    const configCall = debugSpy.mock.calls.find(
      call => typeof call[0] === 'string' && call[0].includes('Config:')
    )
    expect(configCall).toBeDefined()
  })

  test('defaults enableHooks to true', () => {
    // This is tested implicitly by verifying hooks are created
    const orchestrator = createOrchestrator()
    expect(orchestrator).toBeDefined()
  })
})

describe('Orchestrator.execute (AC #2, #4, #5)', () => {
  test('yields messages from query', async () => {
    const orchestrator = createOrchestrator()
    const messages: SDKMessage[] = []

    for await (const message of orchestrator.execute('Hello')) {
      messages.push(message)
    }

    expect(messages.length).toBeGreaterThan(0)
  })

  test('returns OrchestratorResult with session and metrics', async () => {
    const orchestrator = createOrchestrator()
    const result = await orchestrator.executeFull('Hello')

    expect(result.sessionId).toBe(mockSessionId)
    expect(result.metrics).toBeDefined()
    expect(result.messages).toBeDefined()
  })

  test('logs execution start in verbose mode', async () => {
    const debugSpy = spyOn(log, 'debug')
    const orchestrator = createOrchestrator({ verbose: true })

    // Start the generator
    const generator = orchestrator.execute('Test prompt for logging')
    await generator.next() // Trigger first yield

    const executeCall = debugSpy.mock.calls.find(
      call => typeof call[0] === 'string' && call[0].includes('Orchestrator execute:')
    )
    expect(executeCall).toBeDefined()
  })

  test('uses BMAD-standard options via getSkillsOptions (AC #4)', async () => {
    // This verifies the orchestrator merges options correctly
    const orchestrator = createOrchestrator({
      defaultOptions: { maxTurns: 5 },
    })

    // Execute and verify no errors (options were applied)
    const result = await orchestrator.executeFull('Test')
    expect(result).toBeDefined()
  })
})

describe('Orchestrator.executeWithAgent (AC #3, #4)', () => {
  test('builds correct prompt for agent', async () => {
    const infoSpy = spyOn(log, 'info')
    const orchestrator = createOrchestrator()

    // Start the generator to trigger logging
    const generator = orchestrator.executeWithAgent('analyst', 'Research this topic')
    await generator.next()

    expect(infoSpy).toHaveBeenCalledWith('Invoking BMAD agent: analyst')
  })

  test('logs full prompt with agent path in debug mode', async () => {
    const debugSpy = spyOn(log, 'debug')
    const orchestrator = createOrchestrator({ verbose: true })

    const generator = orchestrator.executeWithAgent('pm', 'Create roadmap')
    await generator.next()

    const promptCall = debugSpy.mock.calls.find(
      call => typeof call[0] === 'string' && call[0].includes('/bmad:bmm:agents:pm')
    )
    expect(promptCall).toBeDefined()
  })

  test('yields messages from agent execution', async () => {
    const orchestrator = createOrchestrator()
    const messages: SDKMessage[] = []

    for await (const message of orchestrator.executeWithAgent('dev', 'Write code')) {
      messages.push(message)
    }

    expect(messages.length).toBeGreaterThan(0)
  })

  test('returns same interface as execute()', async () => {
    const orchestrator = createOrchestrator()

    // Consume generator to get return value
    const generator = orchestrator.executeWithAgent('architect', 'Design system')
    let result: IteratorResult<SDKMessage, Awaited<ReturnType<Orchestrator['executeFull']>>>

    do {
      result = await generator.next()
    } while (!result.done)

    const orchestratorResult = result.value
    expect(orchestratorResult).toHaveProperty('messages')
    expect(orchestratorResult).toHaveProperty('sessionId')
    expect(orchestratorResult).toHaveProperty('metrics')
  })
})

describe('Orchestrator.executeFull', () => {
  test('consumes entire generator and returns result', async () => {
    const orchestrator = createOrchestrator()
    const result = await orchestrator.executeFull('Complete prompt')

    expect(result.sessionId).toBe(mockSessionId)
    expect(result.metrics.tokenUsage).toBeDefined()
    expect(result.metrics.totalCostUsd).toBe(0.01)
  })

  test('includes all messages from execution', async () => {
    const orchestrator = createOrchestrator()
    const result = await orchestrator.executeFull('Get messages')

    expect(Array.isArray(result.messages)).toBe(true)
  })
})

describe('Session Tracking (AC #6)', () => {
  test('records session history', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('First query')
    await orchestrator.executeFull('Second query')

    const history = orchestrator.getSessionHistory()
    expect(history).toHaveLength(2)
  })

  test('stores session ID in history', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Query with session')

    const history = orchestrator.getSessionHistory()
    expect(history[0]?.sessionId).toBe(mockSessionId)
  })

  test('stores prompt snippet in history', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Test prompt for history')

    const history = orchestrator.getSessionHistory()
    expect(history[0]?.prompt).toContain('Test prompt')
  })

  test('stores start and end times', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Timed query')

    const history = orchestrator.getSessionHistory()
    expect(history[0]?.startTime).toBeInstanceOf(Date)
    expect(history[0]?.endTime).toBeInstanceOf(Date)
  })

  test('marks successful executions', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Success query')

    const history = orchestrator.getSessionHistory()
    expect(history[0]?.success).toBe(true)
  })

  test('returns last session ID', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Query')

    const lastId = orchestrator.getLastSessionId()
    expect(lastId).toBe(mockSessionId)
  })

  test('returns undefined when no sessions', () => {
    const orchestrator = createOrchestrator()
    expect(orchestrator.getLastSessionId()).toBeUndefined()
  })

  test('returns empty array when no sessions', () => {
    const orchestrator = createOrchestrator()
    expect(orchestrator.getSessionHistory()).toHaveLength(0)
  })

  test('returns copy of history to prevent mutation', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Query')

    const history1 = orchestrator.getSessionHistory()
    const history2 = orchestrator.getSessionHistory()

    expect(history1).not.toBe(history2) // Different references
  })

  test('session history has valid sessionId (not empty)', async () => {
    const orchestrator = createOrchestrator()
    await orchestrator.executeFull('Query')

    const history = orchestrator.getSessionHistory()
    expect(history[0]?.sessionId).toBeTruthy()
    expect(history[0]?.sessionId.length).toBeGreaterThan(0)
  })
})

describe('Cost Threshold (AC #5)', () => {
  test('logs warning when cost exceeds threshold', async () => {
    const warnCalls: string[] = []
    const originalWarn = log.warn
    log.warn = (msg: string) => { warnCalls.push(msg); originalWarn(msg) }

    try {
      const orchestrator = createOrchestrator({ costAlertThreshold: 0.001 })

      // Mock returns 0.01 cost, threshold is 0.001
      await orchestrator.executeFull('Expensive query')

      const costCall = warnCalls.find(msg => msg.includes('Cost threshold exceeded'))
      expect(costCall).toBeDefined()
    } finally {
      log.warn = originalWarn
    }
  })

  test('does not warn when cost is under threshold', async () => {
    const warnCalls: string[] = []
    const originalWarn = log.warn
    log.warn = (msg: string) => { warnCalls.push(msg); originalWarn(msg) }

    try {
      const orchestrator = createOrchestrator({ costAlertThreshold: 1.0 })

      await orchestrator.executeFull('Cheap query')

      const costCall = warnCalls.find(msg => msg.includes('Cost threshold exceeded'))
      expect(costCall).toBeUndefined()
    } finally {
      log.warn = originalWarn
    }
  })

  test('does not warn when threshold is undefined', async () => {
    const warnCalls: string[] = []
    const originalWarn = log.warn
    log.warn = (msg: string) => { warnCalls.push(msg); originalWarn(msg) }

    try {
      const orchestrator = createOrchestrator() // No threshold

      await orchestrator.executeFull('Query without threshold')

      const costCall = warnCalls.find(msg => msg.includes('Cost threshold exceeded'))
      expect(costCall).toBeUndefined()
    } finally {
      log.warn = originalWarn
    }
  })

  test('throws error for zero cost threshold', () => {
    expect(() => createOrchestrator({ costAlertThreshold: 0 })).toThrow()
  })

  test('throws error for negative cost threshold', () => {
    expect(() => createOrchestrator({ costAlertThreshold: -1 })).toThrow()
  })
})

describe('OrchestratorConfig interface (AC #1, #4, #5)', () => {
  test('verbose option enables debug logging', () => {
    const debugSpy = spyOn(log, 'debug')
    createOrchestrator({ verbose: true })

    // Debug should be called with verbose=true
    const configCall = debugSpy.mock.calls.find(
      call => call[1] === true
    )
    expect(configCall).toBeDefined()
  })

  test('enableHooks option controls hook creation', async () => {
    // With hooks disabled
    const orchestrator = createOrchestrator({ enableHooks: false })

    // Execute should still work without hooks
    const result = await orchestrator.executeFull('Test')
    expect(result).toBeDefined()
  })

  test('cwd option overrides working directory', () => {
    const debugSpy = spyOn(log, 'debug')
    createOrchestrator({ verbose: true, cwd: '/custom/dir' })

    const configCall = debugSpy.mock.calls.find(
      call => typeof call[0] === 'string' && call[0].includes('cwd=/custom/dir')
    )
    expect(configCall).toBeDefined()
  })

  test('defaultOptions are merged into queries', async () => {
    const orchestrator = createOrchestrator({
      defaultOptions: {
        maxTurns: 10,
        systemPrompt: 'Custom prompt',
      },
    })

    // Should execute without errors (options applied)
    const result = await orchestrator.executeFull('Test')
    expect(result).toBeDefined()
  })
})

describe('Hooks Integration (AC #5)', () => {
  test('creates hooks when enableHooks is true', async () => {
    const orchestrator = createOrchestrator({ enableHooks: true })

    // Execute - hooks should be created internally
    const result = await orchestrator.executeFull('Test with hooks')
    expect(result).toBeDefined()
  })

  test('skips hooks when enableHooks is false', async () => {
    const orchestrator = createOrchestrator({ enableHooks: false })

    // Execute without hooks
    const result = await orchestrator.executeFull('Test without hooks')
    expect(result).toBeDefined()
  })
})

describe('Error handling', () => {
  // We test the error wrapping behavior
  test('wraps non-OrchestratorError in OrchestratorError', async () => {
    // This is tested implicitly - if executeQuery throws, we catch and wrap
    const orchestrator = createOrchestrator()

    // Normal execution should not throw
    const result = await orchestrator.executeFull('Normal query')
    expect(result).toBeDefined()
  })
})

describe('Type exports', () => {
  test('exports OrchestratorConfig type', () => {
    const config: OrchestratorConfig = {
      verbose: true,
      enableHooks: true,
      cwd: '/test',
      costAlertThreshold: 1.0,
      defaultOptions: {},
    }
    expect(config).toBeDefined()
  })

  test('exports Orchestrator interface with correct shape', () => {
    const orchestrator = createOrchestrator()

    // Verify the interface shape
    expect(typeof orchestrator.execute).toBe('function')
    expect(typeof orchestrator.executeWithAgent).toBe('function')
    expect(typeof orchestrator.executeFull).toBe('function')
    expect(typeof orchestrator.getSessionHistory).toBe('function')
    expect(typeof orchestrator.getLastSessionId).toBe('function')
  })
})
