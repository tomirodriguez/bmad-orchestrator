import { describe, test, expect } from 'bun:test'
import { OrchestratorError, type ErrorCode } from '@/errors'

describe('OrchestratorError', () => {
  test('creates error with code, message, and context', () => {
    const error = new OrchestratorError('NO_STORIES', 'No stories found', {
      epic: 1,
    })
    expect(error.code).toBe('NO_STORIES')
    expect(error.message).toBe('No stories found')
    expect(error.context).toEqual({ epic: 1 })
    expect(error.name).toBe('OrchestratorError')
    expect(error instanceof Error).toBe(true)
  })

  test('creates error without context', () => {
    const error = new OrchestratorError('YAML_PARSE_ERROR', 'Invalid YAML')
    expect(error.code).toBe('YAML_PARSE_ERROR')
    expect(error.message).toBe('Invalid YAML')
    expect(error.context).toBeUndefined()
    expect(error.name).toBe('OrchestratorError')
  })

  test('is instance of Error', () => {
    const error = new OrchestratorError('PHASE_TIMEOUT', 'Timeout')
    expect(error instanceof Error).toBe(true)
  })
})

describe('ErrorCode with OrchestratorError', () => {
  const errorCodes: ErrorCode[] = [
    'NO_STORIES',
    'SPRINT_STATUS_NOT_FOUND',
    'CLAUDE_SPAWN_FAILED',
    'PHASE_TIMEOUT',
    'YAML_PARSE_ERROR',
    'CONFIG_INVALID',
    'INVALID_EPIC_NUMBER',
  ]

  test('all error codes can be used with OrchestratorError', () => {
    for (const code of errorCodes) {
      const error = new OrchestratorError(code, `Test message for ${code}`)
      expect(error.code).toBe(code)
      expect(error.message).toBe(`Test message for ${code}`)
      expect(error.name).toBe('OrchestratorError')
    }
  })

  test('OrchestratorError can be caught and code inspected', () => {
    const testError = () => {
      throw new OrchestratorError('NO_STORIES', 'No stories found', { epic: 1 })
    }

    try {
      testError()
      throw new Error('Expected testError to throw but it did not')
    } catch (err) {
      if (!(err instanceof OrchestratorError)) throw err
      expect(err.code).toBe('NO_STORIES')
      expect(err.context).toEqual({ epic: 1 })
    }
  })
})
