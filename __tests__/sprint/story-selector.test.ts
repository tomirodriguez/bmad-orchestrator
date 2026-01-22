import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { getNextStory, parseStoryKey } from '@/sprint/story-selector'
import { log } from '@/logger'
import type { SprintStatus } from '@/sprint/types'

describe('sprint/story-selector', () => {
  describe('parseStoryKey', () => {
    test('parses valid story key with single digit numbers', () => {
      const result = parseStoryKey('1-1-project-scaffolding')
      expect(result).toEqual({
        epicNumber: 1,
        storyNumber: 1,
        title: 'project-scaffolding',
      })
    })

    test('parses valid story key with multi-digit numbers', () => {
      const result = parseStoryKey('12-34-some-feature')
      expect(result).toEqual({
        epicNumber: 12,
        storyNumber: 34,
        title: 'some-feature',
      })
    })

    test('parses story key with simple title', () => {
      const result = parseStoryKey('2-3-selector')
      expect(result).toEqual({
        epicNumber: 2,
        storyNumber: 3,
        title: 'selector',
      })
    })

    test('parses story key with complex title containing hyphens', () => {
      const result = parseStoryKey('1-2-core-error-logging-infrastructure')
      expect(result).toEqual({
        epicNumber: 1,
        storyNumber: 2,
        title: 'core-error-logging-infrastructure',
      })
    })

    test('returns null for epic key', () => {
      expect(parseStoryKey('epic-1')).toBeNull()
      expect(parseStoryKey('epic-12')).toBeNull()
    })

    test('returns null for retrospective key', () => {
      expect(parseStoryKey('epic-1-retrospective')).toBeNull()
      expect(parseStoryKey('epic-12-retrospective')).toBeNull()
    })

    test('returns null for invalid format - no hyphens', () => {
      expect(parseStoryKey('invalid')).toBeNull()
    })

    test('returns null for invalid format - single segment', () => {
      expect(parseStoryKey('123')).toBeNull()
    })

    test('returns null for invalid format - two segments', () => {
      expect(parseStoryKey('1-2')).toBeNull()
    })

    test('returns null for invalid format - non-numeric epic', () => {
      expect(parseStoryKey('abc-1-title')).toBeNull()
    })

    test('returns null for invalid format - non-numeric story', () => {
      expect(parseStoryKey('1-abc-title')).toBeNull()
    })

    test('returns null for empty string', () => {
      expect(parseStoryKey('')).toBeNull()
    })
  })

  describe('getNextStory', () => {
    let infoSpy: ReturnType<typeof spyOn>
    let debugSpy: ReturnType<typeof spyOn>

    const mockStatus: SprintStatus = {
      generated: '2026-01-22',
      project: 'test-project',
      tracking_system: 'file-system',
      story_location: '_bmad-output/implementation-artifacts',
      development_status: {
        'epic-1': 'in-progress',
        '1-1-setup': 'done',
        '1-2-config': 'backlog',
        '1-3-logger': 'backlog',
        'epic-1-retrospective': 'optional',
        'epic-2': 'backlog',
        '2-1-cli': 'done',
        '2-2-reader': 'done',
        '2-3-selector': 'backlog',
        'epic-2-retrospective': 'optional',
      },
    }

    beforeEach(() => {
      infoSpy = spyOn(log, 'info')
      debugSpy = spyOn(log, 'debug')
    })

    afterEach(() => {
      infoSpy.mockRestore()
      debugSpy.mockRestore()
    })

    test('returns first backlog story in specified epic', () => {
      const story = getNextStory(mockStatus, 1)

      expect(story).toMatchObject({
        key: '1-2-config',
        epicNumber: 1,
        storyNumber: 2,
        title: 'config',
        status: 'backlog',
      })
    })

    test('filters by epic number correctly', () => {
      const story = getNextStory(mockStatus, 2)

      expect(story).toMatchObject({
        key: '2-3-selector',
        epicNumber: 2,
      })
    })

    test('returns null when no backlog stories in specified epic', () => {
      const statusNoBacklog: SprintStatus = {
        ...mockStatus,
        development_status: {
          'epic-3': 'backlog',
          '3-1-feature': 'done',
          '3-2-another': 'in-progress',
          '3-3-third': 'review',
        },
      }
      const story = getNextStory(statusNoBacklog, 3)

      expect(story).toBeNull()
    })

    test('returns null when epic has no stories', () => {
      const statusEmptyEpic: SprintStatus = {
        ...mockStatus,
        development_status: {
          'epic-5': 'backlog',
          'epic-5-retrospective': 'optional',
        },
      }
      const story = getNextStory(statusEmptyEpic, 5)

      expect(story).toBeNull()
    })

    test('preserves order - returns first backlog story', () => {
      const statusMultipleBacklog: SprintStatus = {
        ...mockStatus,
        development_status: {
          '1-1-first': 'done',
          '1-2-second': 'backlog',
          '1-3-third': 'backlog',
          '1-4-fourth': 'backlog',
        },
      }
      const story = getNextStory(statusMultipleBacklog, 1)

      expect(story).toMatchObject({ key: '1-2-second' })
    })

    test('skips epic entries when selecting stories', () => {
      const story = getNextStory(mockStatus, 1)

      // Should return 1-2-config, not 'epic-1'
      expect(story).toMatchObject({ key: '1-2-config' })
      expect(story?.key).not.toMatch(/^epic-/)
    })

    test('skips retrospective entries when selecting stories', () => {
      const statusWithRetro: SprintStatus = {
        ...mockStatus,
        development_status: {
          'epic-1': 'in-progress',
          'epic-1-retrospective': 'optional',
          '1-1-story': 'backlog',
        },
      }
      const story = getNextStory(statusWithRetro, 1)

      expect(story).toMatchObject({ key: '1-1-story' })
    })

    test('logs selected story with log.info', () => {
      getNextStory(mockStatus, 2)

      expect(infoSpy).toHaveBeenCalledWith('Selected story: 2-3-selector')
    })

    test('logs when no backlog stories found with log.info', () => {
      const statusNone: SprintStatus = {
        ...mockStatus,
        development_status: {
          '9-1-only': 'done',
        },
      }
      getNextStory(statusNone, 9)

      expect(infoSpy).toHaveBeenCalledWith('No backlog stories found in Epic 9')
    })

    test('logs debug info when verbose is true', () => {
      getNextStory(mockStatus, 1, true)

      expect(debugSpy).toHaveBeenCalledWith(
        'Scanning for next backlog story in Epic 1',
        true
      )
      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringMatching(/Found \d+ entries in development_status/),
        true
      )
    })

    test('does not log debug info when verbose is false', () => {
      getNextStory(mockStatus, 1, false)

      // Debug should be called with verbose=false, which won't output
      expect(debugSpy).toHaveBeenCalledWith(
        'Scanning for next backlog story in Epic 1',
        false
      )
    })

    test('handles empty development_status', () => {
      const emptyStatus: SprintStatus = {
        ...mockStatus,
        development_status: {},
      }
      const story = getNextStory(emptyStatus, 1)

      expect(story).toBeNull()
    })

    test('skips stories not in backlog status', () => {
      const statusVariousStates: SprintStatus = {
        ...mockStatus,
        development_status: {
          '4-1-done': 'done',
          '4-2-in-progress': 'in-progress',
          '4-3-review': 'review',
          '4-4-ready-for-dev': 'ready-for-dev',
          '4-5-backlog': 'backlog',
        },
      }
      const story = getNextStory(statusVariousStates, 4)

      expect(story).toMatchObject({ key: '4-5-backlog' })
    })

    test('handles mixed epic and story entries in order', () => {
      const mixedStatus: SprintStatus = {
        ...mockStatus,
        development_status: {
          'epic-1': 'in-progress',
          '1-1-first': 'done',
          'epic-1-retrospective': 'optional',
          '1-2-second': 'backlog',
          '1-3-third': 'backlog',
        },
      }
      const story = getNextStory(mixedStatus, 1)

      expect(story).toMatchObject({ key: '1-2-second' })
    })
  })
})
