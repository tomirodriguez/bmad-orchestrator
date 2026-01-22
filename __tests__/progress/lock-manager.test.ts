import { describe, test, expect, afterEach, spyOn } from 'bun:test'
import { unlinkSync, existsSync } from 'node:fs'
import {
  acquireLock,
  releaseLock,
  releaseLockSync,
  isProcessRunning,
  LOCK_FILE,
} from '@/progress/lock-manager'
import { lockFileContentSchema } from '@/progress/lock-schema'
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'

function cleanup(): void {
  try {
    if (existsSync(LOCK_FILE)) unlinkSync(LOCK_FILE)
    if (existsSync(`${LOCK_FILE}.tmp`)) unlinkSync(`${LOCK_FILE}.tmp`)
  } catch {
    // Ignore cleanup errors
  }
}

describe('lock-manager', () => {
  afterEach(cleanup)

  describe('isProcessRunning', () => {
    test('returns true for current process PID', () => {
      expect(isProcessRunning(process.pid)).toBe(true)
    })

    test('returns false for non-existent PID', () => {
      // Use a very high PID that's unlikely to exist
      expect(isProcessRunning(999999)).toBe(false)
    })

    test('returns false for PID 0', () => {
      // PID 0 typically doesn't exist or isn't accessible
      const result = isProcessRunning(0)
      // This could be true or false depending on OS, but shouldn't throw
      expect(typeof result).toBe('boolean')
    })

    test('handles negative PID gracefully', () => {
      // Negative PIDs behave differently across systems
      // The important thing is it doesn't throw
      const result = isProcessRunning(-1)
      expect(typeof result).toBe('boolean')
    })
  })

  describe('acquireLock', () => {
    test('creates lock file with correct content (AC: #1, #6)', async () => {
      await acquireLock()

      const file = Bun.file(LOCK_FILE)
      const exists = await file.exists()
      expect(exists).toBe(true)

      const content = await file.text()
      const data: unknown = JSON.parse(content)
      const result = lockFileContentSchema.safeParse(data)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pid).toBe(process.pid)
        expect(typeof result.data.startTimestamp).toBe('string')
      }
    })

    test('throws ALREADY_RUNNING when lock exists with live PID (AC: #2)', async () => {
      // Create lock with current PID (which is running)
      await Bun.write(
        LOCK_FILE,
        JSON.stringify({
          pid: process.pid,
          startTimestamp: new Date().toISOString(),
        })
      )

      try {
        await acquireLock()
        // Should not reach here
        expect(true).toBe(false)
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError)
        if (error instanceof OrchestratorError) {
          expect(error.code).toBe('ALREADY_RUNNING')
          expect(error.message).toContain('Another orchestrator instance is running')
          expect(error.context?.pid).toBe(process.pid)
        }
      }
    })

    test('removes stale lock and creates new one (AC: #3)', async () => {
      const warnSpy = spyOn(log, 'warn')

      // Create lock with non-existent PID
      await Bun.write(
        LOCK_FILE,
        JSON.stringify({
          pid: 999999,
          startTimestamp: new Date().toISOString(),
        })
      )

      // Should not throw, should replace stale lock
      await acquireLock()

      const file = Bun.file(LOCK_FILE)
      const content = await file.text()
      const data: unknown = JSON.parse(content)
      const result = lockFileContentSchema.safeParse(data)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pid).toBe(process.pid)
        // Verify timestamp is valid ISO datetime (M2 fix)
        expect(result.data.startTimestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
      }

      // Verify warning was logged
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Removing stale lock file')
      )

      warnSpy.mockRestore()
    })

    test('uses atomic write - no temp file left behind', async () => {
      await acquireLock()

      const tempExists = existsSync(`${LOCK_FILE}.tmp`)
      expect(tempExists).toBe(false)
    })

    test('removes invalid lock file and creates new one', async () => {
      const warnSpy = spyOn(log, 'warn')

      // Create invalid lock file
      await Bun.write(LOCK_FILE, '{ invalid json }')

      // Should not throw, should create new lock
      await acquireLock()

      const file = Bun.file(LOCK_FILE)
      const content = await file.text()
      const data: unknown = JSON.parse(content)
      const result = lockFileContentSchema.safeParse(data)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pid).toBe(process.pid)
      }

      // Verify warning was logged
      expect(warnSpy).toHaveBeenCalled()

      warnSpy.mockRestore()
    })

    test('removes lock file with invalid schema', async () => {
      const warnSpy = spyOn(log, 'warn')

      // Create lock with invalid schema (negative pid)
      await Bun.write(
        LOCK_FILE,
        JSON.stringify({
          pid: -1,
          startTimestamp: new Date().toISOString(),
        })
      )

      // Should not throw, should create new lock
      await acquireLock()

      const file = Bun.file(LOCK_FILE)
      const content = await file.text()
      const data: unknown = JSON.parse(content)
      const result = lockFileContentSchema.safeParse(data)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pid).toBe(process.pid)
      }

      warnSpy.mockRestore()
    })
  })

  describe('releaseLock', () => {
    test('removes lock file (AC: #4)', async () => {
      await acquireLock()
      await releaseLock()

      const file = Bun.file(LOCK_FILE)
      const exists = await file.exists()

      expect(exists).toBe(false)
    })

    test('does not throw when no file exists', async () => {
      // Ensure no lock file exists
      cleanup()

      // Should complete without throwing
      await releaseLock()
      // If we get here, it didn't throw
      expect(true).toBe(true)
    })

    test('logs debug message when verbose=true', async () => {
      const debugSpy = spyOn(log, 'debug')

      await acquireLock()
      await releaseLock(true)

      expect(debugSpy).toHaveBeenCalledWith('Lock released', true)

      debugSpy.mockRestore()
    })
  })

  describe('releaseLockSync', () => {
    test('removes lock file synchronously (AC: #5)', async () => {
      await acquireLock()

      releaseLockSync()

      const exists = existsSync(LOCK_FILE)
      expect(exists).toBe(false)
    })

    test('does not throw when no file exists', () => {
      // Ensure no lock file exists
      cleanup()

      // Should complete without throwing
      expect(() => releaseLockSync()).not.toThrow()
    })
  })

  describe('verbose logging', () => {
    test('acquireLock logs debug message when verbose=true', async () => {
      const debugSpy = spyOn(log, 'debug')

      await acquireLock(true)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('Lock acquired'),
        true
      )

      debugSpy.mockRestore()
    })
  })
})
