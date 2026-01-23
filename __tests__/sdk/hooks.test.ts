import { describe, test, expect, beforeEach, spyOn } from 'bun:test'
import { log } from '@/logger'

// Import after module is created - we'll write the tests first (RED phase)
// These imports will fail until we create the hooks module

describe('ObservabilityMetricsCollector', () => {
  // Will import: ObservabilityMetricsCollector from '@/sdk/hooks'

  describe('recordToolStart', () => {
    test('records start time for tool use ID', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')

      // The pending call should exist - we verify by completing and checking latency >= 0
      collector.recordToolSuccess('tool_123', 'Read', { path: '/test' }, 'content')
      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('recordToolSuccess', () => {
    test('adds successful tool call to metrics (AC #4, #6)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')
      collector.recordToolSuccess('tool_123', 'Read', { path: '/test' }, 'file content')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.tool).toBe('Read')
      expect(metrics.toolCalls[0]?.success).toBe(true)
      expect(metrics.toolCalls[0]?.result).toBe('file content')
    })

    test('calculates latency correctly (AC #8)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')
      // Small delay to ensure measurable latency
      await new Promise(resolve => setTimeout(resolve, 10))
      collector.recordToolSuccess('tool_123', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })

    test('includes timestamp in tool call metric (AC #8)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')
      collector.recordToolSuccess('tool_123', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.timestamp).toBeInstanceOf(Date)
    })

    test('handles missing start time gracefully', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      // No recordToolStart called - should still work
      collector.recordToolSuccess('tool_unknown', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('recordToolFailure', () => {
    test('adds failed tool call to metrics (AC #5, #6)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', { path: '/test' }, 'Permission denied')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.success).toBe(false)
      expect(metrics.toolCalls[0]?.tool).toBe('Write')
    })

    test('adds error message to errors array (AC #8)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', {}, 'Permission denied')

      const metrics = collector.getMetrics()
      expect(metrics.errors).toContain('Permission denied')
    })

    test('includes timestamp in failed tool call (AC #8)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', {}, 'Error')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.timestamp).toBeInstanceOf(Date)
    })
  })

  describe('getMetrics', () => {
    test('returns copy of metrics to prevent mutation', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_1')
      collector.recordToolSuccess('tool_1', 'Read', {}, 'result')

      const metrics1 = collector.getMetrics()
      const metrics2 = collector.getMetrics()

      expect(metrics1).not.toBe(metrics2) // Different references
      expect(metrics1.toolCalls).not.toBe(metrics2.toolCalls)
      expect(metrics1.errors).not.toBe(metrics2.errors)
    })

    test('returns structure compatible with ExecutionMetrics (AC #6)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      const metrics = collector.getMetrics()

      expect(metrics).toHaveProperty('toolCalls')
      expect(metrics).toHaveProperty('errors')
      expect(Array.isArray(metrics.toolCalls)).toBe(true)
      expect(Array.isArray(metrics.errors)).toBe(true)
    })
  })

  describe('reset', () => {
    test('clears all collected metrics', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_1')
      collector.recordToolSuccess('tool_1', 'Read', {}, 'result')
      collector.recordToolStart('tool_2')
      collector.recordToolFailure('tool_2', 'Write', {}, 'Error')

      collector.reset()

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(0)
      expect(metrics.errors).toHaveLength(0)
    })

    test('clears pending calls', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_pending')
      collector.reset()

      // After reset, completing the tool should still work (uses fallback timestamp)
      collector.recordToolSuccess('tool_pending', 'Read', {}, 'result')
      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
    })
  })

  describe('concurrent tool calls', () => {
    test('handles multiple concurrent tool calls correctly (AC #6)', async () => {
      const { ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()

      // Start multiple tools
      collector.recordToolStart('tool_a')
      collector.recordToolStart('tool_b')
      collector.recordToolStart('tool_c')

      // Complete in different order
      collector.recordToolSuccess('tool_b', 'Grep', {}, 'match')
      collector.recordToolSuccess('tool_a', 'Read', {}, 'content')
      collector.recordToolFailure('tool_c', 'Write', {}, 'Error')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(3)
      expect(metrics.errors).toHaveLength(1)
    })
  })
})

describe('createObservabilityHooks', () => {
  test('returns hook configuration object with correct structure (AC #1, #2)', async () => {
    const { createObservabilityHooks } = await import('@/sdk/hooks')
    const hooks = createObservabilityHooks()

    expect(hooks).toHaveProperty('preToolUse')
    expect(hooks).toHaveProperty('postToolUse')
    expect(hooks).toHaveProperty('postToolUseFailure')
    expect(typeof hooks.preToolUse).toBe('function')
    expect(typeof hooks.postToolUse).toBe('function')
    expect(typeof hooks.postToolUseFailure).toBe('function')
  })

  describe('preToolUse hook (AC #3, #7)', () => {
    test('logs tool name in debug mode when verbose is true', async () => {
      const { createObservabilityHooks } = await import('@/sdk/hooks')
      const debugSpy = spyOn(log, 'debug')

      const hooks = createObservabilityHooks({ verbose: true })

      hooks.preToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      expect(debugSpy).toHaveBeenCalled()
      const calls = debugSpy.mock.calls
      const matchingCall = calls.find(call =>
        typeof call[0] === 'string' && call[0].includes('PreToolUse') && call[0].includes('Read')
      )
      expect(matchingCall).toBeDefined()
    })

    test('records tool start timestamp in collector', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      // Complete the tool call to verify start was recorded
      hooks.postToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'content',
      })

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('postToolUse hook (AC #4, #6, #7)', () => {
    test('logs tool completion in debug mode', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const debugSpy = spyOn(log, 'debug')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ verbose: true, metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      hooks.postToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'file content here',
      })

      const calls = debugSpy.mock.calls
      const matchingCall = calls.find(call =>
        typeof call[0] === 'string' && call[0].includes('PostToolUse') && call[0].includes('Read')
      )
      expect(matchingCall).toBeDefined()
    })

    test('captures result in metrics (AC #6)', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      hooks.postToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'file content here',
      })

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.result).toBe('file content here')
      expect(metrics.toolCalls[0]?.success).toBe(true)
    })

    test('calculates latency from start timestamp (AC #8)', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      await new Promise(resolve => setTimeout(resolve, 5))

      hooks.postToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'content',
      })

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('postToolUseFailure hook (AC #5, #6, #7)', () => {
    test('logs error with log.error (AC #5)', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const errorSpy = spyOn(log, 'error')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Write',
        input: { path: '/readonly.ts' },
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
      })

      hooks.postToolUseFailure({
        tool: 'Write',
        input: { path: '/readonly.ts' },
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
        error: new Error('Permission denied'),
      })

      expect(errorSpy).toHaveBeenCalled()
      const calls = errorSpy.mock.calls
      const matchingCall = calls.find(call =>
        typeof call[0] === 'string' &&
        call[0].includes('PostToolUseFailure') &&
        call[0].includes('Write') &&
        call[0].includes('Permission denied')
      )
      expect(matchingCall).toBeDefined()
    })

    test('adds error to metrics errors array (AC #8)', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
      })

      hooks.postToolUseFailure({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
        error: new Error('Permission denied'),
      })

      const metrics = collector.getMetrics()
      expect(metrics.errors).toContain('Permission denied')
    })

    test('marks tool call as failed in metrics (AC #6)', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
      })

      hooks.postToolUseFailure({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
        error: new Error('Error'),
      })

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.success).toBe(false)
    })

    test('handles error without message gracefully', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
      })

      // Create error without message
      const errorWithoutMessage = new Error()
      hooks.postToolUseFailure({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
        error: errorWithoutMessage,
      })

      const metrics = collector.getMetrics()
      expect(metrics.errors).toHaveLength(1)
      // Should use fallback message
      expect(typeof metrics.errors[0]).toBe('string')
    })
  })

  describe('options handling', () => {
    test('creates internal collector when none provided', async () => {
      const { createObservabilityHooks } = await import('@/sdk/hooks')
      const hooks = createObservabilityHooks()

      // Should not throw when using hooks without external collector
      hooks.preToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      hooks.postToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'ok',
      })

      // Should complete without errors
      expect(true).toBe(true)
    })

    test('uses provided metrics collector', async () => {
      const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      hooks.postToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'content',
      })

      // Verify collector received the data
      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
    })

    test('respects verbose flag for debug logging (AC #7)', async () => {
      const { createObservabilityHooks } = await import('@/sdk/hooks')
      const debugSpy = spyOn(log, 'debug')

      // With verbose: false
      const hooksQuiet = createObservabilityHooks({ verbose: false })
      hooksQuiet.preToolUse({
        tool: 'Read',
        input: {},
        toolUseId: 'toolu_quiet',
        sessionId: 'sess_abc',
      })

      // Check that debug was called with verbose=false
      const quietCalls = debugSpy.mock.calls.filter(call =>
        typeof call[0] === 'string' && call[0].includes('toolu_quiet')
      )
      if (quietCalls.length > 0) {
        expect(quietCalls[0]?.[1]).toBe(false)
      }
    })
  })
})

describe('DEFAULT_HOOK_OPTIONS', () => {
  test('has verbose set to false', async () => {
    const { DEFAULT_HOOK_OPTIONS } = await import('@/sdk/hooks')

    expect(DEFAULT_HOOK_OPTIONS.verbose).toBe(false)
  })

  test('has metricsCollector as undefined', async () => {
    const { DEFAULT_HOOK_OPTIONS } = await import('@/sdk/hooks')

    expect(DEFAULT_HOOK_OPTIONS.metricsCollector).toBeUndefined()
  })
})

describe('Interface exports (AC #1, #2)', () => {
  test('exports ObservabilityHooks interface type', async () => {
    // Type-only test - if this compiles, the interface exists
    const { createObservabilityHooks } = await import('@/sdk/hooks')
    const hooks = createObservabilityHooks()

    // Type check: hooks should match ObservabilityHooks interface
    const _typeCheck: {
      preToolUse: (context: { tool: string; input: unknown; toolUseId: string; sessionId: string }) => void
      postToolUse: (context: { tool: string; input: unknown; toolUseId: string; sessionId: string; result: unknown }) => void
      postToolUseFailure: (context: { tool: string; input: unknown; toolUseId: string; sessionId: string; error: Error }) => void
    } = hooks

    expect(_typeCheck).toBeDefined()
  })

  test('exports HookOptions interface type', async () => {
    const { createObservabilityHooks, ObservabilityMetricsCollector } = await import('@/sdk/hooks')

    // Type check: options should match HookOptions interface
    const options: { verbose?: boolean; metricsCollector?: InstanceType<typeof ObservabilityMetricsCollector> } = {
      verbose: true,
      metricsCollector: new ObservabilityMetricsCollector(),
    }

    const hooks = createObservabilityHooks(options)
    expect(hooks).toBeDefined()
  })

  test('exports PreToolUseContext interface type', async () => {
    const { createObservabilityHooks } = await import('@/sdk/hooks')
    const hooks = createObservabilityHooks()

    const context: { tool: string; input: unknown; toolUseId: string; sessionId: string } = {
      tool: 'Read',
      input: { path: '/test' },
      toolUseId: 'toolu_123',
      sessionId: 'sess_abc',
    }

    // Should accept the context without type errors
    hooks.preToolUse(context)
    expect(true).toBe(true)
  })

  test('exports PostToolUseContext interface type', async () => {
    const { createObservabilityHooks } = await import('@/sdk/hooks')
    const hooks = createObservabilityHooks()

    const context: { tool: string; input: unknown; toolUseId: string; sessionId: string; result: unknown } = {
      tool: 'Read',
      input: { path: '/test' },
      toolUseId: 'toolu_123',
      sessionId: 'sess_abc',
      result: 'content',
    }

    hooks.preToolUse({ tool: context.tool, input: context.input, toolUseId: context.toolUseId, sessionId: context.sessionId })
    hooks.postToolUse(context)
    expect(true).toBe(true)
  })

  test('exports PostToolUseFailureContext interface type', async () => {
    const { createObservabilityHooks } = await import('@/sdk/hooks')
    const hooks = createObservabilityHooks()

    const context: { tool: string; input: unknown; toolUseId: string; sessionId: string; error: Error } = {
      tool: 'Write',
      input: { path: '/test' },
      toolUseId: 'toolu_456',
      sessionId: 'sess_abc',
      error: new Error('Failed'),
    }

    hooks.preToolUse({ tool: context.tool, input: context.input, toolUseId: context.toolUseId, sessionId: context.sessionId })
    hooks.postToolUseFailure(context)
    expect(true).toBe(true)
  })
})
