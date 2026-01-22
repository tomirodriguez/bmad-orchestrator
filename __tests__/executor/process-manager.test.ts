import { describe, test, expect, beforeEach, afterEach, spyOn } from 'bun:test'
import {
  registerProcess,
  unregisterProcess,
  cleanup,
  getRegisteredPids,
  getRegisteredCount,
  clearRegisteredPids,
} from '@/executor/process-manager'
import { log } from '@/logger'

describe('executor/process-manager', () => {
  let infoSpy: ReturnType<typeof spyOn>
  let warnSpy: ReturnType<typeof spyOn>
  let errorSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    clearRegisteredPids()
    infoSpy = spyOn(log, 'info')
    warnSpy = spyOn(log, 'warn')
    errorSpy = spyOn(log, 'error')
  })

  afterEach(() => {
    clearRegisteredPids()
    infoSpy.mockRestore()
    warnSpy.mockRestore()
    errorSpy.mockRestore()
  })

  describe('registerProcess', () => {
    test('adds PID to tracking set', () => {
      registerProcess(12345)
      expect(getRegisteredPids().has(12345)).toBe(true)
      expect(getRegisteredCount()).toBe(1)
    })

    test('adds multiple PIDs to tracking set', () => {
      registerProcess(111)
      registerProcess(222)
      registerProcess(333)
      expect(getRegisteredCount()).toBe(3)
      expect(getRegisteredPids().has(111)).toBe(true)
      expect(getRegisteredPids().has(222)).toBe(true)
      expect(getRegisteredPids().has(333)).toBe(true)
    })

    test('ignores duplicate PIDs', () => {
      registerProcess(12345)
      registerProcess(12345)
      expect(getRegisteredCount()).toBe(1)
    })

    test('ignores zero PID', () => {
      registerProcess(0)
      expect(getRegisteredCount()).toBe(0)
      expect(warnSpy).toHaveBeenCalledWith('Attempted to register invalid PID: 0')
    })

    test('ignores negative PID', () => {
      registerProcess(-1)
      expect(getRegisteredCount()).toBe(0)
      expect(warnSpy).toHaveBeenCalledWith('Attempted to register invalid PID: -1')
    })
  })

  describe('unregisterProcess', () => {
    test('removes PID from tracking set', () => {
      registerProcess(12345)
      expect(getRegisteredPids().has(12345)).toBe(true)

      unregisterProcess(12345)
      expect(getRegisteredPids().has(12345)).toBe(false)
      expect(getRegisteredCount()).toBe(0)
    })

    test('handles non-existent PID gracefully', () => {
      // Should not throw
      expect(() => unregisterProcess(99999)).not.toThrow()
      expect(getRegisteredCount()).toBe(0)
    })

    test('removes only specified PID', () => {
      registerProcess(111)
      registerProcess(222)
      registerProcess(333)

      unregisterProcess(222)

      expect(getRegisteredCount()).toBe(2)
      expect(getRegisteredPids().has(111)).toBe(true)
      expect(getRegisteredPids().has(222)).toBe(false)
      expect(getRegisteredPids().has(333)).toBe(true)
    })
  })

  describe('getRegisteredPids', () => {
    test('returns empty set initially', () => {
      const pids = getRegisteredPids()
      expect(pids.size).toBe(0)
    })

    test('returns readonly set', () => {
      registerProcess(12345)
      const pids = getRegisteredPids()
      // Should return the PIDs but be readonly
      expect(pids.has(12345)).toBe(true)
    })
  })

  describe('getRegisteredCount', () => {
    test('returns 0 when no PIDs registered', () => {
      expect(getRegisteredCount()).toBe(0)
    })

    test('returns correct count', () => {
      registerProcess(111)
      expect(getRegisteredCount()).toBe(1)

      registerProcess(222)
      expect(getRegisteredCount()).toBe(2)
    })
  })

  describe('clearRegisteredPids', () => {
    test('clears all registered PIDs', () => {
      registerProcess(111)
      registerProcess(222)
      expect(getRegisteredCount()).toBe(2)

      clearRegisteredPids()
      expect(getRegisteredCount()).toBe(0)
    })
  })

  describe('cleanup', () => {
    test('logs message when no PIDs registered', () => {
      cleanup()

      expect(infoSpy).toHaveBeenCalledWith('No child processes to clean up')
    })

    test('sends SIGTERM to all registered PIDs', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => true)

      registerProcess(111)
      registerProcess(222)
      cleanup()

      expect(killSpy).toHaveBeenCalledWith(111, 'SIGTERM')
      expect(killSpy).toHaveBeenCalledWith(222, 'SIGTERM')
      killSpy.mockRestore()
    })

    test('logs cleanup activity', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => true)

      registerProcess(111)
      registerProcess(222)
      cleanup()

      expect(infoSpy).toHaveBeenCalledWith('Cleaning up 2 child process(es)...')
      expect(infoSpy).toHaveBeenCalledWith('Sent SIGTERM to PID 111')
      expect(infoSpy).toHaveBeenCalledWith('Sent SIGTERM to PID 222')
      expect(infoSpy).toHaveBeenCalledWith('Cleanup complete')
      killSpy.mockRestore()
    })

    test('clears PID set after cleanup', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => true)

      registerProcess(111)
      registerProcess(222)
      expect(getRegisteredCount()).toBe(2)

      cleanup()

      expect(getRegisteredCount()).toBe(0)
      killSpy.mockRestore()
    })

    test('handles ESRCH error gracefully', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => {
        const error = new Error('No such process') as Error & { code: string }
        error.code = 'ESRCH'
        throw error
      })

      registerProcess(111)
      // Should not throw
      expect(() => cleanup()).not.toThrow()
      expect(warnSpy).toHaveBeenCalledWith('Process 111 already terminated (ESRCH)')
      killSpy.mockRestore()
    })

    test('handles EPERM error and continues cleanup', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => {
        const error = new Error('Operation not permitted') as Error & { code: string }
        error.code = 'EPERM'
        throw error
      })

      registerProcess(111)
      // Should not throw
      expect(() => cleanup()).not.toThrow()
      expect(errorSpy).toHaveBeenCalledWith('No permission to terminate PID 111 (EPERM)')
      killSpy.mockRestore()
    })

    test('handles unknown error and logs message', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => {
        const error = new Error('Unknown error') as Error & { code: string }
        error.code = 'UNKNOWN'
        throw error
      })

      registerProcess(111)
      // Should not throw
      expect(() => cleanup()).not.toThrow()
      expect(errorSpy).toHaveBeenCalledWith('Failed to terminate PID 111: Unknown error')
      killSpy.mockRestore()
    })

    test('handles non-Error thrown value', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => {
        throw 'string error'
      })

      registerProcess(111)
      // Should not throw
      expect(() => cleanup()).not.toThrow()
      expect(errorSpy).toHaveBeenCalledWith('Failed to terminate PID 111: string error')
      killSpy.mockRestore()
    })

    test('is idempotent - second call does nothing', () => {
      const killSpy = spyOn(process, 'kill').mockImplementation(() => true)

      registerProcess(111)
      cleanup()
      const callCountAfterFirst = infoSpy.mock.calls.length

      // Second cleanup should just log "No child processes" since set is cleared
      cleanup()

      expect(infoSpy).toHaveBeenLastCalledWith('No child processes to clean up')
      killSpy.mockRestore()
    })

    test('continues cleanup even if some processes fail', () => {
      let callCount = 0
      const killSpy = spyOn(process, 'kill').mockImplementation((pid: number) => {
        callCount++
        if (pid === 111) {
          const error = new Error('No such process') as Error & { code: string }
          error.code = 'ESRCH'
          throw error
        }
        return true
      })

      registerProcess(111)
      registerProcess(222)
      cleanup()

      // Both processes should be attempted
      expect(callCount).toBe(2)
      expect(warnSpy).toHaveBeenCalledWith('Process 111 already terminated (ESRCH)')
      expect(infoSpy).toHaveBeenCalledWith('Sent SIGTERM to PID 222')
      killSpy.mockRestore()
    })
  })

  describe('signal handlers', () => {
    test('SIGINT handler is installed', () => {
      const listeners = process.listeners('SIGINT')
      expect(listeners.length).toBeGreaterThan(0)
    })

    test('SIGTERM handler is installed', () => {
      const listeners = process.listeners('SIGTERM')
      expect(listeners.length).toBeGreaterThan(0)
    })
  })
})
