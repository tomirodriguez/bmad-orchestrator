import { describe, test, expect } from 'bun:test'
import { progressStateSchema } from '@/progress/schema'

describe('progressStateSchema', () => {
  const validState = {
    epicNumber: 1,
    lastCompletedStoryKey: '1-1-project-scaffolding',
    currentPhase: null,
    timestamp: '2026-01-22T10:00:00.000Z',
    storiesCompleted: 1,
  }

  test('accepts valid progress state', () => {
    const result = progressStateSchema.safeParse(validState)
    expect(result.success).toBe(true)
  })

  test('accepts valid phase values', () => {
    const phases = ['create-story', 'dev-story', 'code-review']

    for (const phase of phases) {
      const result = progressStateSchema.safeParse({
        ...validState,
        currentPhase: phase,
      })
      expect(result.success).toBe(true)
    }
  })

  test('accepts null for currentPhase', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      currentPhase: null,
    })
    expect(result.success).toBe(true)
  })

  test('rejects negative epicNumber', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      epicNumber: -1,
    })
    expect(result.success).toBe(false)
  })

  test('rejects zero epicNumber', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      epicNumber: 0,
    })
    expect(result.success).toBe(false)
  })

  test('rejects non-integer epicNumber', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      epicNumber: 1.5,
    })
    expect(result.success).toBe(false)
  })

  test('rejects empty lastCompletedStoryKey', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      lastCompletedStoryKey: '',
    })
    expect(result.success).toBe(false)
  })

  test('rejects invalid phase value', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      currentPhase: 'invalid-phase',
    })
    expect(result.success).toBe(false)
  })

  test('rejects invalid timestamp format', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      timestamp: 'not-a-date',
    })
    expect(result.success).toBe(false)
  })

  test('rejects negative storiesCompleted', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      storiesCompleted: -1,
    })
    expect(result.success).toBe(false)
  })

  test('accepts zero storiesCompleted', () => {
    const result = progressStateSchema.safeParse({
      ...validState,
      storiesCompleted: 0,
    })
    expect(result.success).toBe(true)
  })

  test('rejects missing required fields', () => {
    const result = progressStateSchema.safeParse({
      epicNumber: 1,
      // missing other fields
    })
    expect(result.success).toBe(false)
  })
})
