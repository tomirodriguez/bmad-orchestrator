import { describe, test, expect } from 'bun:test'
import { findResumeStartIndex } from '@/sprint/resume-helper'
import type { Story } from '@/sprint/types'

describe('sprint/resume-helper', () => {
  describe('findResumeStartIndex', () => {
    const mockStories: Story[] = [
      {
        key: '4-1-progress-file',
        epicNumber: 4,
        storyNumber: 1,
        title: 'progress-file',
        status: 'done',
      },
      {
        key: '4-2-lock-file',
        epicNumber: 4,
        storyNumber: 2,
        title: 'lock-file',
        status: 'done',
      },
      {
        key: '4-3-resume',
        epicNumber: 4,
        storyNumber: 3,
        title: 'resume',
        status: 'backlog',
      },
    ]

    test('returns index after last completed story', () => {
      const index = findResumeStartIndex(mockStories, '4-2-lock-file')
      expect(index).toBe(2) // Should start from 4-3-resume
    })

    test('returns 0 when last completed key not found', () => {
      const index = findResumeStartIndex(mockStories, 'unknown-key')
      expect(index).toBe(0)
    })

    test('returns 0 for empty stories array', () => {
      const index = findResumeStartIndex([], '4-1-progress-file')
      expect(index).toBe(0)
    })

    test('returns length when last story was completed', () => {
      const index = findResumeStartIndex(mockStories, '4-3-resume')
      expect(index).toBe(3) // Past the end, no more stories
    })

    test('returns 1 when first story was last completed', () => {
      const index = findResumeStartIndex(mockStories, '4-1-progress-file')
      expect(index).toBe(1)
    })

    test('handles single story array - not found', () => {
      const singleStory: Story[] = [
        {
          key: '1-1-only',
          epicNumber: 1,
          storyNumber: 1,
          title: 'only',
          status: 'backlog',
        },
      ]
      const index = findResumeStartIndex(singleStory, 'different-key')
      expect(index).toBe(0)
    })

    test('handles single story array - found', () => {
      const singleStory: Story[] = [
        {
          key: '1-1-only',
          epicNumber: 1,
          storyNumber: 1,
          title: 'only',
          status: 'done',
        },
      ]
      const index = findResumeStartIndex(singleStory, '1-1-only')
      expect(index).toBe(1)
    })

    test('handles empty lastCompletedKey', () => {
      const index = findResumeStartIndex(mockStories, '')
      expect(index).toBe(0)
    })
  })
})
