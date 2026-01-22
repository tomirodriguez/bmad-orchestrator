import { describe, test, expect } from 'bun:test'
import {
  ErrorModeSchema,
  PipelineConfigSchema,
  StoryConfigSchema,
  type ErrorMode,
  type PipelineConfig,
  type StoryConfig,
} from '@/config/schema'

describe('ErrorModeSchema', () => {
  test('accepts valid error modes', () => {
    expect(ErrorModeSchema.parse('abort')).toBe('abort')
    expect(ErrorModeSchema.parse('retry')).toBe('retry')
    expect(ErrorModeSchema.parse('skip')).toBe('skip')
  })

  test('rejects invalid error modes', () => {
    expect(() => ErrorModeSchema.parse('invalid')).toThrow()
    expect(() => ErrorModeSchema.parse('')).toThrow()
    expect(() => ErrorModeSchema.parse(123)).toThrow()
    expect(() => ErrorModeSchema.parse(null)).toThrow()
  })

  test('safeParse returns success for valid values', () => {
    const result = ErrorModeSchema.safeParse('abort')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toBe('abort')
    }
  })

  test('safeParse returns error for invalid values', () => {
    const result = ErrorModeSchema.safeParse('invalid')
    expect(result.success).toBe(false)
  })
})

describe('PipelineConfigSchema', () => {
  test('accepts valid complete config', () => {
    const config = {
      epicNumber: 1,
      verbose: true,
      onError: 'abort',
      fromStory: '1-1',
      withEpicPrep: true,
    }
    const result = PipelineConfigSchema.safeParse(config)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.epicNumber).toBe(1)
      expect(result.data.verbose).toBe(true)
      expect(result.data.onError).toBe('abort')
      expect(result.data.fromStory).toBe('1-1')
      expect(result.data.withEpicPrep).toBe(true)
    }
  })

  test('applies defaults for optional fields', () => {
    const config = { epicNumber: 1 }
    const result = PipelineConfigSchema.parse(config)
    expect(result.verbose).toBe(false)
    expect(result.onError).toBe('abort')
    expect(result.fromStory).toBeUndefined()
    expect(result.withEpicPrep).toBeUndefined()
  })

  test('validates epicNumber is positive integer', () => {
    // Valid positive integers
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1 }).success).toBe(true)
    expect(PipelineConfigSchema.safeParse({ epicNumber: 100 }).success).toBe(true)

    // Invalid: zero
    expect(PipelineConfigSchema.safeParse({ epicNumber: 0 }).success).toBe(false)

    // Invalid: negative
    expect(PipelineConfigSchema.safeParse({ epicNumber: -1 }).success).toBe(false)

    // Invalid: float
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1.5 }).success).toBe(false)
  })

  test('validates onError enum values', () => {
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1, onError: 'abort' }).success).toBe(true)
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1, onError: 'retry' }).success).toBe(true)
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1, onError: 'skip' }).success).toBe(true)
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1, onError: 'invalid' }).success).toBe(false)
  })

  test('rejects invalid config missing epicNumber', () => {
    const result = PipelineConfigSchema.safeParse({})
    expect(result.success).toBe(false)
  })

  test('rejects config with wrong types', () => {
    expect(PipelineConfigSchema.safeParse({ epicNumber: 'one' }).success).toBe(false)
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1, verbose: 'yes' }).success).toBe(false)
    expect(PipelineConfigSchema.safeParse({ epicNumber: 1, fromStory: 123 }).success).toBe(false)
  })
})

describe('StoryConfigSchema', () => {
  test('accepts valid story config', () => {
    const config = {
      storyPath: '/path/to/story.md',
      skipTests: true,
    }
    const result = StoryConfigSchema.safeParse(config)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.storyPath).toBe('/path/to/story.md')
      expect(result.data.skipTests).toBe(true)
    }
  })

  test('accepts empty config (all fields optional)', () => {
    const result = StoryConfigSchema.safeParse({})
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.storyPath).toBeUndefined()
      expect(result.data.skipTests).toBeUndefined()
    }
  })
})

describe('Type exports', () => {
  test('ErrorMode type is correctly inferred', () => {
    const mode: ErrorMode = 'abort'
    expect(mode).toBe('abort')
  })

  test('PipelineConfig type is correctly inferred', () => {
    const config: PipelineConfig = {
      epicNumber: 1,
      verbose: false,
      onError: 'abort',
    }
    expect(config.epicNumber).toBe(1)
  })

  test('StoryConfig type is correctly inferred', () => {
    const config: StoryConfig = {
      storyPath: '/test',
    }
    expect(config.storyPath).toBe('/test')
  })
})
