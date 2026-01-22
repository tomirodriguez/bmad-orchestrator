import { describe, test, expect } from 'bun:test'
import type { Phase, StoryStatus, Story } from '@/types'
import type { PipelineConfig } from '@/config/schema'

describe('types', () => {
  test('Story interface can be instantiated with required fields', () => {
    const story: Story = {
      key: '1-2-core-error-logging',
      title: 'Core Error & Logging Infrastructure',
      epicNumber: 1,
      storyNumber: 2,
      status: 'in-progress',
    }

    expect(story.key).toBe('1-2-core-error-logging')
    expect(story.epicNumber).toBe(1)
    expect(story.storyNumber).toBe(2)
    expect(story.status).toBe('in-progress')
  })

  test('PipelineConfig interface supports all options', () => {
    const config: PipelineConfig = {
      epicNumber: 1,
      verbose: true,
      onError: 'retry',
      fromStory: '1-3',
      withEpicPrep: true,
    }

    expect(config.epicNumber).toBe(1)
    expect(config.verbose).toBe(true)
    expect(config.onError).toBe('retry')
    expect(config.fromStory).toBe('1-3')
    expect(config.withEpicPrep).toBe(true)
  })

  test('PipelineConfig works with minimal required fields', () => {
    const config: PipelineConfig = {
      epicNumber: 2,
      verbose: false,
      onError: 'abort',
    }

    expect(config.epicNumber).toBe(2)
    expect(config.fromStory).toBeUndefined()
    expect(config.withEpicPrep).toBeUndefined()
  })

  test('Phase type accepts valid values', () => {
    const phases: Phase[] = ['create-story', 'dev-story', 'code-review']
    expect(phases.length).toBe(3)
    expect(phases).toContain('create-story')
    expect(phases).toContain('dev-story')
    expect(phases).toContain('code-review')
  })

  test('StoryStatus type accepts all valid statuses', () => {
    const statuses: StoryStatus[] = [
      'backlog',
      'ready-for-dev',
      'in-progress',
      'review',
      'done',
    ]
    expect(statuses.length).toBe(5)
  })
})
