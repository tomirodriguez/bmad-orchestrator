import { describe, test, expect } from 'bun:test'
import {
  isAssistantMessage,
  isResultMessage,
  isSystemMessage,
  isUserMessage,
  isPartialMessage,
  isStatusMessage,
  type SDKMessage,
  type ExecutionMetrics,
  type SDKQueryOptions,
  type BmadSDKConfig,
  type ToolCallMetric,
  type SDKContentBlock,
  type SDKPermissionMode,
} from '@/sdk/types'

describe('SDK Types', () => {
  describe('Type Guards', () => {
    test('isAssistantMessage returns true for assistant messages', () => {
      const message: SDKMessage = {
        type: 'assistant',
        message: { content: [] },
      }
      expect(isAssistantMessage(message)).toBe(true)
      expect(isResultMessage(message)).toBe(false)
      expect(isSystemMessage(message)).toBe(false)
      expect(isUserMessage(message)).toBe(false)
    })

    test('isResultMessage returns true for result messages', () => {
      const message: SDKMessage = {
        type: 'result',
        subtype: 'success',
        is_error: false,
        total_cost_usd: 0.01,
        usage: { input_tokens: 100, output_tokens: 50 },
        num_turns: 1,
        duration_ms: 1000,
      }
      expect(isResultMessage(message)).toBe(true)
      expect(isAssistantMessage(message)).toBe(false)
      expect(isSystemMessage(message)).toBe(false)
      expect(isUserMessage(message)).toBe(false)
    })

    test('isSystemMessage returns true for system init messages', () => {
      const message: SDKMessage = {
        type: 'system',
        subtype: 'init',
        session_id: 'test-session-123',
        cwd: '/test/dir',
        model: 'claude-sonnet-4-5',
        permissionMode: 'default',
        tools: ['Read', 'Edit'],
      }
      expect(isSystemMessage(message)).toBe(true)
      expect(isAssistantMessage(message)).toBe(false)
      expect(isResultMessage(message)).toBe(false)
      expect(isUserMessage(message)).toBe(false)
    })

    test('isUserMessage returns true for user messages', () => {
      const message: SDKMessage = {
        type: 'user',
        message: {
          role: 'user',
          content: 'Hello, world!',
        },
      }
      expect(isUserMessage(message)).toBe(true)
      expect(isAssistantMessage(message)).toBe(false)
      expect(isResultMessage(message)).toBe(false)
      expect(isSystemMessage(message)).toBe(false)
    })

    test('isPartialMessage returns true for stream events', () => {
      const message: SDKMessage = {
        type: 'stream_event',
        event: { type: 'content_block_delta' },
      }
      expect(isPartialMessage(message)).toBe(true)
      expect(isAssistantMessage(message)).toBe(false)
      expect(isResultMessage(message)).toBe(false)
      expect(isSystemMessage(message)).toBe(false)
      expect(isUserMessage(message)).toBe(false)
      expect(isStatusMessage(message)).toBe(false)
    })

    test('isStatusMessage returns true for status messages', () => {
      const message: SDKMessage = {
        type: 'system',
        subtype: 'status',
        status: 'compacting',
      }
      expect(isStatusMessage(message)).toBe(true)
      expect(isSystemMessage(message)).toBe(false) // init vs status
      expect(isAssistantMessage(message)).toBe(false)
      expect(isResultMessage(message)).toBe(false)
      expect(isUserMessage(message)).toBe(false)
      expect(isPartialMessage(message)).toBe(false)
    })

    test('isSystemMessage returns false for status messages', () => {
      const message: SDKMessage = {
        type: 'system',
        subtype: 'status',
        status: null,
      }
      expect(isSystemMessage(message)).toBe(false)
      expect(isStatusMessage(message)).toBe(true)
    })

    test('isSystemMessage handles edge cases correctly', () => {
      // Test that init message with all required fields works
      const initMessage: SDKMessage = {
        type: 'system',
        subtype: 'init',
        session_id: 'test',
        cwd: '/test',
        model: 'claude-sonnet-4-5',
        permissionMode: 'default',
        tools: [],
      }
      expect(isSystemMessage(initMessage)).toBe(true)

      // Test that status message is not confused with init
      const statusMessage: SDKMessage = {
        type: 'system',
        subtype: 'status',
        status: null,
      }
      expect(isSystemMessage(statusMessage)).toBe(false)
    })
  })

  describe('ExecutionMetrics', () => {
    test('can create valid ExecutionMetrics object', () => {
      const metrics: ExecutionMetrics = {
        sessionId: 'test-session',
        startTime: new Date(),
        toolCalls: [],
        errors: [],
        totalCostUsd: 0,
        tokenUsage: { input: 0, output: 0 },
      }
      expect(metrics.sessionId).toBe('test-session')
      expect(metrics.toolCalls).toEqual([])
      expect(metrics.errors).toEqual([])
      expect(metrics.totalCostUsd).toBe(0)
    })

    test('can create ExecutionMetrics with optional fields', () => {
      const startTime = new Date()
      const endTime = new Date(startTime.getTime() + 1000)
      const metrics: ExecutionMetrics = {
        sessionId: 'test-session',
        startTime,
        endTime,
        durationMs: 1000,
        toolCalls: [],
        errors: ['Test error'],
        totalCostUsd: 0.05,
        tokenUsage: { input: 100, output: 50 },
      }
      expect(metrics.endTime).toBe(endTime)
      expect(metrics.durationMs).toBe(1000)
      expect(metrics.errors).toContain('Test error')
    })
  })

  describe('SDKQueryOptions', () => {
    test('can create valid SDKQueryOptions with required fields only', () => {
      const options: SDKQueryOptions = {
        prompt: 'Test prompt',
      }
      expect(options.prompt).toBe('Test prompt')
      expect(options.allowedTools).toBeUndefined()
    })

    test('can create valid SDKQueryOptions with all optional fields', () => {
      const options: SDKQueryOptions = {
        prompt: 'Test prompt',
        allowedTools: ['Read', 'Edit'],
        permissionMode: 'acceptEdits',
        includePartialMessages: true,
        maxTurns: 10,
        cwd: '/test/dir',
        settingSources: ['user', 'project'],
        systemPrompt: 'Custom system prompt',
        verbose: true,
        maxBudgetUsd: 1.0,
      }
      expect(options.prompt).toBe('Test prompt')
      expect(options.allowedTools).toContain('Read')
      expect(options.permissionMode).toBe('acceptEdits')
      expect(options.maxTurns).toBe(10)
      expect(options.verbose).toBe(true)
      expect(options.maxBudgetUsd).toBe(1.0)
    })

    test('permissionMode accepts all valid values', () => {
      const modes: SDKPermissionMode[] = [
        'acceptEdits',
        'bypassPermissions',
        'default',
        'plan',
        'delegate',
        'dontAsk',
      ]
      for (const mode of modes) {
        const options: SDKQueryOptions = {
          prompt: 'Test',
          permissionMode: mode,
        }
        expect(options.permissionMode).toBe(mode)
      }
    })
  })

  describe('BmadSDKConfig', () => {
    test('can create valid BmadSDKConfig with required fields', () => {
      const config: BmadSDKConfig = {
        enableSkills: true,
      }
      expect(config.enableSkills).toBe(true)
    })

    test('can create BmadSDKConfig with all fields', () => {
      const config: BmadSDKConfig = {
        enableSkills: true,
        workingDirectory: '/test/dir',
        verbose: true,
        costAlertThreshold: 1.0,
      }
      expect(config.workingDirectory).toBe('/test/dir')
      expect(config.costAlertThreshold).toBe(1.0)
    })
  })

  describe('ToolCallMetric', () => {
    test('can create valid ToolCallMetric', () => {
      const metric: ToolCallMetric = {
        tool: 'Read',
        input: { file: 'test.ts' },
        success: true,
        timestamp: new Date(),
      }
      expect(metric.tool).toBe('Read')
      expect(metric.success).toBe(true)
    })

    test('can create ToolCallMetric with optional fields', () => {
      const metric: ToolCallMetric = {
        tool: 'Edit',
        input: { file: 'test.ts', content: 'new content' },
        result: { success: true },
        success: true,
        latencyMs: 150,
        timestamp: new Date(),
      }
      expect(metric.result).toEqual({ success: true })
      expect(metric.latencyMs).toBe(150)
    })
  })

  describe('SDKContentBlock', () => {
    test('can create text content block', () => {
      const block: SDKContentBlock = {
        type: 'text',
        text: 'Hello, world!',
      }
      expect(block.type).toBe('text')
      expect(block.text).toBe('Hello, world!')
    })

    test('can create tool_use content block', () => {
      const block: SDKContentBlock = {
        type: 'tool_use',
        name: 'Read',
        input: { file_path: '/test/file.ts' },
        id: 'tool-use-123',
      }
      expect(block.type).toBe('tool_use')
      expect(block.name).toBe('Read')
      expect(block.input).toEqual({ file_path: '/test/file.ts' })
      expect(block.id).toBe('tool-use-123')
    })
  })

  describe('SDKResultMessage subtypes', () => {
    test('success subtype', () => {
      const message: SDKMessage = {
        type: 'result',
        subtype: 'success',
        is_error: false,
        total_cost_usd: 0.05,
        usage: { input_tokens: 100, output_tokens: 50 },
        num_turns: 2,
        duration_ms: 5000,
        result: 'Task completed',
      }
      expect(isResultMessage(message)).toBe(true)
      if (isResultMessage(message)) {
        expect(message.subtype).toBe('success')
        expect(message.result).toBe('Task completed')
      }
    })

    test('error subtypes', () => {
      const errorSubtypes = [
        'error_during_execution',
        'error_max_turns',
        'error_max_budget_usd',
        'error_max_structured_output_retries',
      ] as const

      for (const subtype of errorSubtypes) {
        const message: SDKMessage = {
          type: 'result',
          subtype,
          is_error: true,
          total_cost_usd: 0.05,
          usage: { input_tokens: 100, output_tokens: 50 },
          num_turns: 1,
          duration_ms: 1000,
          errors: ['Error occurred'],
        }
        expect(isResultMessage(message)).toBe(true)
        if (isResultMessage(message)) {
          expect(message.is_error).toBe(true)
        }
      }
    })
  })
})

describe('SDK Package Import', () => {
  test('can import query function from SDK', async () => {
    // This test verifies the SDK package is properly installed
    const sdk = await import('@anthropic-ai/claude-agent-sdk')
    expect(typeof sdk.query).toBe('function')
  })

  test('SDK exports expected functions', async () => {
    const sdk = await import('@anthropic-ai/claude-agent-sdk')
    // query is the main function for SDK interaction
    expect(sdk.query).toBeDefined()
  })
})
