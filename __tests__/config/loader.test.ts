import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { loadConfig } from '@/config/loader'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import path from 'path'

const fixturesDir = path.join(import.meta.dir, '..', 'fixtures')

describe('loadConfig', () => {
  let debugSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    debugSpy = spyOn(log, 'debug')
  })

  afterEach(() => {
    debugSpy.mockRestore()
  })

  describe('with no path provided', () => {
    test('returns defaults when no path provided', async () => {
      const config = await loadConfig()
      expect(config.epicNumber).toBe(1)
      expect(config.verbose).toBe(false)
      expect(config.onError).toBe('abort')
      expect(config.fromStory).toBeUndefined()
      expect(config.withEpicPrep).toBeUndefined()
    })

    test('logs debug message about using defaults', async () => {
      await loadConfig(undefined, true)
      expect(debugSpy).toHaveBeenCalledWith('Using default configuration', true)
    })
  })

  describe('with valid config file', () => {
    test('loads config from YAML file', async () => {
      const configPath = path.join(fixturesDir, 'test-config.yaml')
      const config = await loadConfig(configPath)

      expect(config.epicNumber).toBe(3)
      expect(config.verbose).toBe(true)
      expect(config.onError).toBe('retry')
      expect(config.fromStory).toBe('1-2')
      expect(config.withEpicPrep).toBe(false)
    })

    test('logs debug messages when loading from file', async () => {
      const configPath = path.join(fixturesDir, 'test-config.yaml')
      await loadConfig(configPath, true)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('Loading config from'),
        true
      )
      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('Config loaded successfully'),
        true
      )
    })
  })

  describe('with invalid config file', () => {
    test('throws CONFIG_INVALID for non-existent file', async () => {
      const configPath = '/non/existent/path/config.yaml'

      try {
        await loadConfig(configPath)
        throw new Error('Expected loadConfig to throw but it did not')
      } catch (err) {
        if (!(err instanceof OrchestratorError)) throw err
        expect(err.code).toBe('CONFIG_INVALID')
        expect(err.message).toContain('Config file not found')
        expect(err.context?.path).toBe(configPath)
      }
    })

    test('throws CONFIG_INVALID for invalid schema', async () => {
      const configPath = path.join(fixturesDir, 'invalid-config.yaml')

      try {
        await loadConfig(configPath)
        throw new Error('Expected loadConfig to throw but it did not')
      } catch (err) {
        if (!(err instanceof OrchestratorError)) throw err
        expect(err.code).toBe('CONFIG_INVALID')
        expect(err.message).toBe('Config validation failed')
        expect(err.context?.path).toBe(configPath)
        expect(err.context?.issues).toBeDefined()
      }
    })

    test('throws CONFIG_INVALID for malformed YAML', async () => {
      const configPath = path.join(fixturesDir, 'malformed-config.yaml')

      try {
        await loadConfig(configPath)
        throw new Error('Expected loadConfig to throw but it did not')
      } catch (err) {
        if (!(err instanceof OrchestratorError)) throw err
        expect(err.code).toBe('CONFIG_INVALID')
        expect(err.context?.path).toBe(configPath)
      }
    })
  })

  describe('verbose parameter', () => {
    test('passes verbose=false to debug by default', async () => {
      await loadConfig()
      expect(debugSpy).toHaveBeenCalledWith('Using default configuration', false)
    })

    test('passes verbose=true when specified', async () => {
      await loadConfig(undefined, true)
      expect(debugSpy).toHaveBeenCalledWith('Using default configuration', true)
    })
  })
})

describe('loadConfig error handling', () => {
  test('OrchestratorError is catchable and inspectable', async () => {
    let caughtError: OrchestratorError | null = null

    try {
      await loadConfig('/non/existent/path.yaml')
    } catch (err) {
      if (err instanceof OrchestratorError) {
        caughtError = err
      }
    }

    expect(caughtError).not.toBeNull()
    expect(caughtError?.code).toBe('CONFIG_INVALID')
    expect(caughtError?.name).toBe('OrchestratorError')
  })
})
