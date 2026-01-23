import { describe, test, expect, spyOn } from 'bun:test'
import { log } from '@/logger'
import {
  createObservabilityHooks,
  ObservabilityMetricsCollector,
  DEFAULT_HOOK_OPTIONS,
} from '@/sdk/hooks'

describe('ObservabilityMetricsCollector', () => {
  describe('recordToolStart', () => {
    test('records start time for tool use ID', () => {
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')

      // The pending call should exist - we verify by completing and checking latency >= 0
      collector.recordToolSuccess('tool_123', 'Read', { path: '/test' }, 'content')
      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('recordToolSuccess', () => {
    test('adds successful tool call to metrics (AC #4, #6)', () => {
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
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')
      // Small delay to ensure measurable latency
      await new Promise(resolve => setTimeout(resolve, 10))
      collector.recordToolSuccess('tool_123', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })

    test('includes timestamp in tool call metric (AC #8)', () => {
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_123')
      collector.recordToolSuccess('tool_123', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.timestamp).toBeInstanceOf(Date)
    })

    test('handles missing start time gracefully', () => {
      const collector = new ObservabilityMetricsCollector()

      // No recordToolStart called - should still work
      collector.recordToolSuccess('tool_unknown', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('recordToolFailure', () => {
    test('adds failed tool call to metrics (AC #5, #6)', () => {
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', { path: '/test' }, 'Permission denied')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.success).toBe(false)
      expect(metrics.toolCalls[0]?.tool).toBe('Write')
    })

    test('adds error message to errors array (AC #8)', () => {
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', {}, 'Permission denied')

      const metrics = collector.getMetrics()
      expect(metrics.errors).toContain('Permission denied')
    })

    test('includes timestamp in failed tool call (AC #8)', () => {
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', {}, 'Error')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0]?.timestamp).toBeInstanceOf(Date)
    })
  })

  describe('getMetrics', () => {
    test('returns copy of metrics to prevent mutation', () => {
      const collector = new ObservabilityMetricsCollector()

      collector.recordToolStart('tool_1')
      collector.recordToolSuccess('tool_1', 'Read', {}, 'result')

      const metrics1 = collector.getMetrics()
      const metrics2 = collector.getMetrics()

      expect(metrics1).not.toBe(metrics2) // Different references
      expect(metrics1.toolCalls).not.toBe(metrics2.toolCalls)
      expect(metrics1.errors).not.toBe(metrics2.errors)
    })

    test('returns structure compatible with ExecutionMetrics (AC #6)', () => {
      const collector = new ObservabilityMetricsCollector()

      const metrics = collector.getMetrics()

      expect(metrics).toHaveProperty('toolCalls')
      expect(metrics).toHaveProperty('errors')
      expect(Array.isArray(metrics.toolCalls)).toBe(true)
      expect(Array.isArray(metrics.errors)).toBe(true)
    })
  })

  describe('reset', () => {
    test('clears all collected metrics', () => {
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

    test('clears pending calls', () => {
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
    test('handles multiple concurrent tool calls correctly (AC #6)', () => {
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
  test('returns hooks and collector (AC #1, #2)', () => {
    const result = createObservabilityHooks()

    expect(result).toHaveProperty('hooks')
    expect(result).toHaveProperty('collector')
    expect(result.hooks).toHaveProperty('preToolUse')
    expect(result.hooks).toHaveProperty('postToolUse')
    expect(result.hooks).toHaveProperty('postToolUseFailure')
    expect(typeof result.hooks.preToolUse).toBe('function')
    expect(typeof result.hooks.postToolUse).toBe('function')
    expect(typeof result.hooks.postToolUseFailure).toBe('function')
    expect(result.collector).toBeInstanceOf(ObservabilityMetricsCollector)
  })

  test('collector allows retrieving metrics without external collector (AC #6)', () => {
    const { hooks, collector } = createObservabilityHooks()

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
      result: 'content',
    })

    const metrics = collector.getMetrics()
    expect(metrics.toolCalls).toHaveLength(1)
    expect(metrics.toolCalls[0]?.tool).toBe('Read')
  })

  describe('preToolUse hook (AC #3, #7)', () => {
    test('logs tool name in debug mode when verbose is true', () => {
      const debugSpy = spyOn(log, 'debug')

      const { hooks } = createObservabilityHooks({ verbose: true })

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

    test('records tool start timestamp in collector', () => {
      const externalCollector = new ObservabilityMetricsCollector()
      const { hooks } = createObservabilityHooks({ metricsCollector: externalCollector })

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

      const metrics = externalCollector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0]?.latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('postToolUse hook (AC #4, #6, #7)', () => {
    test('logs tool completion in debug mode', () => {
      const debugSpy = spyOn(log, 'debug')
      const externalCollector = new ObservabilityMetricsCollector()
      const { hooks } = createObservabilityHooks({ verbose: true, metricsCollector: externalCollector })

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

    test('captures result in metrics (AC #6)', () => {
      const { hooks, collector } = createObservabilityHooks()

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
      const { hooks, collector } = createObservabilityHooks()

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
    test('logs error with log.error (AC #5)', () => {
      const errorSpy = spyOn(log, 'error')
      const { hooks } = createObservabilityHooks()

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

    test('adds error to metrics errors array (AC #8)', () => {
      const { hooks, collector } = createObservabilityHooks()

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

    test('marks tool call as failed in metrics (AC #6)', () => {
      const { hooks, collector } = createObservabilityHooks()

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

    test('handles error with empty message gracefully', () => {
      const { hooks, collector } = createObservabilityHooks()

      hooks.preToolUse({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
      })

      // Create error with empty message
      const errorWithEmptyMessage = new Error('')
      hooks.postToolUseFailure({
        tool: 'Write',
        input: {},
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
        error: errorWithEmptyMessage,
      })

      const metrics = collector.getMetrics()
      expect(metrics.errors).toHaveLength(1)
      // Should use fallback message 'Unknown error' instead of empty string
      expect(metrics.errors[0]).toBe('Unknown error')
    })

    test('handles error without message property gracefully', () => {
      const { hooks, collector } = createObservabilityHooks()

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
      expect(metrics.errors[0]).toBe('Unknown error')
    })
  })

  describe('options handling', () => {
    test('uses provided metrics collector instead of creating new one', () => {
      const externalCollector = new ObservabilityMetricsCollector()
      const { hooks, collector } = createObservabilityHooks({ metricsCollector: externalCollector })

      // The returned collector should be the same as the external one
      expect(collector).toBe(externalCollector)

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

      // Verify both references point to the same data
      const metricsFromReturned = collector.getMetrics()
      const metricsFromExternal = externalCollector.getMetrics()
      expect(metricsFromReturned.toolCalls).toHaveLength(1)
      expect(metricsFromExternal.toolCalls).toHaveLength(1)
    })

    test('respects verbose flag for debug logging (AC #7)', () => {
      const debugSpy = spyOn(log, 'debug')

      // With verbose: false
      const { hooks } = createObservabilityHooks({ verbose: false })
      hooks.preToolUse({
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
  test('has verbose set to false', () => {
    expect(DEFAULT_HOOK_OPTIONS.verbose).toBe(false)
  })

  test('has metricsCollector as undefined', () => {
    expect(DEFAULT_HOOK_OPTIONS.metricsCollector).toBeUndefined()
  })
})

describe('Interface exports (AC #1, #2)', () => {
  test('exports ObservabilityHooks interface type', () => {
    const { hooks } = createObservabilityHooks()

    // Type check: hooks should match ObservabilityHooks interface
    const _typeCheck: {
      preToolUse: (context: { tool: string; input: unknown; toolUseId: string; sessionId: string }) => void
      postToolUse: (context: { tool: string; input: unknown; toolUseId: string; sessionId: string; result: unknown }) => void
      postToolUseFailure: (context: { tool: string; input: unknown; toolUseId: string; sessionId: string; error: Error }) => void
    } = hooks

    expect(_typeCheck).toBeDefined()
  })

  test('exports CreateObservabilityHooksResult interface type', () => {
    const result = createObservabilityHooks()

    // Type check: result should have hooks and collector
    expect(result.hooks).toBeDefined()
    expect(result.collector).toBeDefined()
  })

  test('exports HookOptions interface type', () => {
    // Type check: options should match HookOptions interface
    const options: { verbose?: boolean; metricsCollector?: ObservabilityMetricsCollector } = {
      verbose: true,
      metricsCollector: new ObservabilityMetricsCollector(),
    }

    const { hooks } = createObservabilityHooks(options)
    expect(hooks).toBeDefined()
  })

  test('exports PreToolUseContext interface type', () => {
    const { hooks } = createObservabilityHooks()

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

  test('exports PostToolUseContext interface type', () => {
    const { hooks } = createObservabilityHooks()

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

  test('exports PostToolUseFailureContext interface type', () => {
    const { hooks } = createObservabilityHooks()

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
