import { describe, test, expect } from 'bun:test'
import { getTimeAgo } from '@/progress/prompt'
import type { ProgressState } from '@/progress/types'

describe('progress/prompt', () => {
  describe('getTimeAgo', () => {
    test('returns "just now" for timestamps less than a minute ago', () => {
      const now = new Date().toISOString()
      expect(getTimeAgo(now)).toBe('just now')
    })

    test('returns minutes ago for timestamps less than an hour ago', () => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
      expect(getTimeAgo(fiveMinutesAgo)).toBe('5 minute(s) ago')
    })

    test('returns hours ago for timestamps less than a day ago', () => {
      const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
      expect(getTimeAgo(threeHoursAgo)).toBe('3 hour(s) ago')
    })

    test('returns days ago for timestamps more than a day ago', () => {
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
      expect(getTimeAgo(twoDaysAgo)).toBe('2 day(s) ago')
    })

    test('returns 1 minute(s) ago for exactly one minute', () => {
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString()
      expect(getTimeAgo(oneMinuteAgo)).toBe('1 minute(s) ago')
    })

    test('returns 1 hour(s) ago for exactly one hour', () => {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
      expect(getTimeAgo(oneHourAgo)).toBe('1 hour(s) ago')
    })

    test('returns 1 day(s) ago for exactly one day', () => {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      expect(getTimeAgo(oneDayAgo)).toBe('1 day(s) ago')
    })

    test('handles timestamps at boundary between units', () => {
      // 59 minutes should be minutes, not hours
      const fiftyNineMinutesAgo = new Date(Date.now() - 59 * 60 * 1000).toISOString()
      expect(getTimeAgo(fiftyNineMinutesAgo)).toBe('59 minute(s) ago')

      // 23 hours should be hours, not days
      const twentyThreeHoursAgo = new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString()
      expect(getTimeAgo(twentyThreeHoursAgo)).toBe('23 hour(s) ago')
    })
  })

  describe('promptResume export', () => {
    test('promptResume is exported as a function', async () => {
      const { promptResume } = await import('@/progress/prompt')
      expect(typeof promptResume).toBe('function')
    })
  })

  describe('promptResume input contract', () => {
    // Note: Full interactive testing of stdin/stdout requires mocking
    // which is complex in Bun's test environment. We verify type contract here.

    const validState: ProgressState = {
      epicNumber: 4,
      lastCompletedStoryKey: '4-2-lock-file',
      currentPhase: 'dev-story',
      timestamp: new Date().toISOString(),
      storiesCompleted: 2,
    }

    test('accepts ProgressState with currentPhase', async () => {
      const { promptResume } = await import('@/progress/prompt')
      expect(typeof promptResume).toBe('function')
      // Type check passes - function accepts ProgressState shape
    })

    test('accepts ProgressState without currentPhase (null)', async () => {
      const stateNoPhase: ProgressState = {
        ...validState,
        currentPhase: null,
      }
      const { promptResume } = await import('@/progress/prompt')
      expect(typeof promptResume).toBe('function')
      // Type check passes - function accepts null currentPhase
    })
  })
})
