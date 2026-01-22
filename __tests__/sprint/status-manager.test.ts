import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { readSprintStatus } from '@/sprint/status-manager'
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'

describe('sprint/status-manager', () => {
  describe('readSprintStatus', () => {
    let debugSpy: ReturnType<typeof spyOn>

    beforeEach(() => {
      debugSpy = spyOn(log, 'debug')
    })

    afterEach(() => {
      debugSpy.mockRestore()
    })

    test('parses valid sprint-status.yaml fixture', async () => {
      const status = await readSprintStatus('__tests__/fixtures/sprint-status.yaml')

      expect(status.project).toBe('test-project')
      expect(status.generated).toBe('2026-01-22')
      expect(status.tracking_system).toBe('file-system')
      expect(status.story_location).toBe('_bmad-output/implementation-artifacts')
      expect(status.development_status).toBeDefined()
      expect(status.development_status['epic-1']).toBe('in-progress')
      expect(status.development_status['1-1-setup']).toBe('done')
    })

    test('logs file path using debug', async () => {
      await readSprintStatus('__tests__/fixtures/sprint-status.yaml', true)

      expect(debugSpy).toHaveBeenCalledWith(
        'Reading sprint status from: __tests__/fixtures/sprint-status.yaml',
        true
      )
    })

    test('throws SPRINT_STATUS_NOT_FOUND for missing file', async () => {
      const error = await readSprintStatus('nonexistent/path/to/file.yaml').catch(
        (e: unknown) => e
      )

      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('SPRINT_STATUS_NOT_FOUND')
      expect(orchError.message).toContain('nonexistent/path/to/file.yaml')
      expect(orchError.context?.filePath).toBe('nonexistent/path/to/file.yaml')
    })

    test('throws YAML_PARSE_ERROR for malformed YAML', async () => {
      const error = await readSprintStatus('__tests__/fixtures/invalid-yaml.yaml').catch(
        (e: unknown) => e
      )

      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('YAML_PARSE_ERROR')
      expect(orchError.message).toContain('Failed to parse')
    })

    test('throws YAML_PARSE_ERROR for invalid schema', async () => {
      const error = await readSprintStatus('__tests__/fixtures/invalid-schema.yaml').catch(
        (e: unknown) => e
      )

      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('YAML_PARSE_ERROR')
      expect(orchError.message).toContain('invalid structure')
      expect(orchError.context?.validationErrors).toBeDefined()
    })

    test('uses default path when not provided', async () => {
      // Call without arguments and verify debug log shows default path
      await readSprintStatus(undefined, true).catch(() => {
        // Ignore error - we're testing the path, not the result
      })

      expect(debugSpy).toHaveBeenCalledWith(
        'Reading sprint status from: _bmad-output/implementation-artifacts/sprint-status.yaml',
        true
      )
    })
  })
})
