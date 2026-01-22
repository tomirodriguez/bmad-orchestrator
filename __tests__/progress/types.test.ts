import { describe, test, expect } from 'bun:test'
import type { ProgressState } from '@/progress/types'
import type { Phase } from '@/pipeline/types'

describe('ProgressState type', () => {
  test('accepts valid progress state object', () => {
    const state: ProgressState = {
      epicNumber: 1,
      lastCompletedStoryKey: '1-1-project-scaffolding',
      currentPhase: null,
      timestamp: new Date().toISOString(),
      storiesCompleted: 1,
    }

    expect(state.epicNumber).toBe(1)
    expect(state.lastCompletedStoryKey).toBe('1-1-project-scaffolding')
    expect(state.currentPhase).toBeNull()
    expect(state.storiesCompleted).toBe(1)
  })

  test('accepts valid phase values', () => {
    const phases: Phase[] = ['create-story', 'dev-story', 'code-review']

    for (const phase of phases) {
      const state: ProgressState = {
        epicNumber: 1,
        lastCompletedStoryKey: '1-1-test',
        currentPhase: phase,
        timestamp: new Date().toISOString(),
        storiesCompleted: 0,
      }

      expect(state.currentPhase).toBe(phase)
    }
  })

  test('accepts null for currentPhase (between stories)', () => {
    const state: ProgressState = {
      epicNumber: 2,
      lastCompletedStoryKey: '2-3-feature',
      currentPhase: null,
      timestamp: '2026-01-22T10:00:00.000Z',
      storiesCompleted: 5,
    }

    expect(state.currentPhase).toBeNull()
  })
})
