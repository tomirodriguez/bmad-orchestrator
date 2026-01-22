import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { readSprintStatus, checkEpicCompletion } from '@/sprint/status-manager'
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'
import type { SprintStatus } from '@/sprint/types'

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

  describe('checkEpicCompletion', () => {
    /**
     * Helper to create a valid SprintStatus object for testing
     */
    function createStatus(developmentStatus: Record<string, string>): SprintStatus {
      return {
        generated: '2026-01-22',
        project: 'test',
        tracking_system: 'file-system',
        story_location: 'test',
        development_status: developmentStatus,
      }
    }

    test('returns true when all stories are done', () => {
      const status = createStatus({
        'epic-1': 'in-progress',
        '1-1-first-story': 'done',
        '1-2-second-story': 'done',
        'epic-1-retrospective': 'optional',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(true)
    })

    test('returns false when any story is backlog', () => {
      const status = createStatus({
        'epic-1': 'in-progress',
        '1-1-first-story': 'done',
        '1-2-second-story': 'backlog',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(false)
    })

    test('returns false when any story is ready-for-dev', () => {
      const status = createStatus({
        'epic-1': 'in-progress',
        '1-1-first-story': 'done',
        '1-2-second-story': 'ready-for-dev',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(false)
    })

    test('returns false when any story is in-progress', () => {
      const status = createStatus({
        '1-1-first-story': 'done',
        '1-2-second-story': 'in-progress',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(false)
    })

    test('returns false when any story is review', () => {
      const status = createStatus({
        '1-1-first-story': 'done',
        '1-2-second-story': 'review',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(false)
    })

    test('returns true when epic has no stories', () => {
      const status = createStatus({
        'epic-1': 'backlog',
        'epic-1-retrospective': 'optional',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(true)
    })

    test('ignores stories from other epics', () => {
      const status = createStatus({
        '1-1-first-story': 'done',
        '2-1-other-epic-story': 'backlog',
      })

      expect(checkEpicCompletion(status, 1, false)).toBe(true)
    })

    test('ignores epic entries (epic-N)', () => {
      const status = createStatus({
        'epic-1': 'in-progress',
        '1-1-first-story': 'done',
      })

      // Epic entry should be ignored, only story status matters
      expect(checkEpicCompletion(status, 1, false)).toBe(true)
    })

    test('ignores retrospective entries', () => {
      const status = createStatus({
        '1-1-first-story': 'done',
        'epic-1-retrospective': 'optional',
      })

      // Retrospective entry should be ignored
      expect(checkEpicCompletion(status, 1, false)).toBe(true)
    })

    test('handles mixed status stories correctly', () => {
      const status = createStatus({
        'epic-1': 'in-progress',
        '1-1-first-story': 'done',
        '1-2-second-story': 'done',
        '1-3-third-story': 'backlog',
        'epic-1-retrospective': 'optional',
      })

      // Should return false because 1-3-third-story is backlog
      expect(checkEpicCompletion(status, 1, false)).toBe(false)
    })

    test('returns true for epic with all done stories even if other epics have incomplete', () => {
      const status = createStatus({
        // Epic 1 - all done
        'epic-1': 'done',
        '1-1-first-story': 'done',
        '1-2-second-story': 'done',
        // Epic 2 - incomplete
        'epic-2': 'in-progress',
        '2-1-third-story': 'in-progress',
      })

      // Epic 1 is complete (all stories done)
      expect(checkEpicCompletion(status, 1, false)).toBe(true)
      // Epic 2 is not complete
      expect(checkEpicCompletion(status, 2, false)).toBe(false)
    })

    test('returns true for invalid epicNumber (0)', () => {
      const status = createStatus({
        '1-1-first-story': 'backlog',
      })

      // Invalid epicNumber should return true (no valid stories can match)
      expect(checkEpicCompletion(status, 0, false)).toBe(true)
    })

    test('returns true for invalid epicNumber (negative)', () => {
      const status = createStatus({
        '1-1-first-story': 'backlog',
      })

      // Negative epicNumber should return true (no valid stories can match)
      expect(checkEpicCompletion(status, -1, false)).toBe(true)
    })

    test('returns true for invalid epicNumber (NaN)', () => {
      const status = createStatus({
        '1-1-first-story': 'backlog',
      })

      // NaN epicNumber should return true (no valid stories can match)
      expect(checkEpicCompletion(status, NaN, false)).toBe(true)
    })

    test('returns true for invalid epicNumber (Infinity)', () => {
      const status = createStatus({
        '1-1-first-story': 'backlog',
      })

      // Infinity epicNumber should return true (no valid stories can match)
      expect(checkEpicCompletion(status, Infinity, false)).toBe(true)
    })
  })
})
