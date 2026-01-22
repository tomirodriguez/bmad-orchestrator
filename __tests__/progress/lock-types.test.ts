import { describe, test, expect } from 'bun:test'
import type { LockFileContent } from '@/progress/lock-types'

describe('lock-types', () => {
  describe('LockFileContent interface', () => {
    test('accepts valid lock file content', () => {
      const validContent: LockFileContent = {
        pid: 12345,
        startTimestamp: new Date().toISOString(),
      }

      expect(validContent.pid).toBe(12345)
      expect(typeof validContent.startTimestamp).toBe('string')
    })

    test('requires pid to be a number', () => {
      const content: LockFileContent = {
        pid: process.pid,
        startTimestamp: new Date().toISOString(),
      }

      expect(typeof content.pid).toBe('number')
    })

    test('requires startTimestamp to be a string', () => {
      const content: LockFileContent = {
        pid: 1,
        startTimestamp: '2026-01-22T12:00:00.000Z',
      }

      expect(typeof content.startTimestamp).toBe('string')
    })
  })
})
