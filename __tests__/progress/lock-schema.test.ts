import { describe, test, expect } from 'bun:test'
import { lockFileContentSchema } from '@/progress/lock-schema'

describe('lock-schema', () => {
  describe('lockFileContentSchema', () => {
    test('validates valid lock file content', () => {
      const validContent = {
        pid: 12345,
        startTimestamp: new Date().toISOString(),
      }

      const result = lockFileContentSchema.safeParse(validContent)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pid).toBe(12345)
        expect(typeof result.data.startTimestamp).toBe('string')
      }
    })

    test('rejects negative pid', () => {
      const invalidContent = {
        pid: -1,
        startTimestamp: new Date().toISOString(),
      }

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('rejects zero pid', () => {
      const invalidContent = {
        pid: 0,
        startTimestamp: new Date().toISOString(),
      }

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('rejects non-integer pid', () => {
      const invalidContent = {
        pid: 12.5,
        startTimestamp: new Date().toISOString(),
      }

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('rejects invalid timestamp format', () => {
      const invalidContent = {
        pid: 12345,
        startTimestamp: 'not-a-datetime',
      }

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('rejects missing pid', () => {
      const invalidContent = {
        startTimestamp: new Date().toISOString(),
      }

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('rejects missing startTimestamp', () => {
      const invalidContent = {
        pid: 12345,
      }

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('rejects empty object', () => {
      const invalidContent = {}

      const result = lockFileContentSchema.safeParse(invalidContent)

      expect(result.success).toBe(false)
    })

    test('accepts valid ISO datetime string', () => {
      const validContent = {
        pid: 1,
        startTimestamp: '2026-01-22T12:00:00.000Z',
      }

      const result = lockFileContentSchema.safeParse(validContent)

      expect(result.success).toBe(true)
    })
  })
})
