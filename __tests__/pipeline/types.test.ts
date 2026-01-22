import { describe, test, expect } from 'bun:test'
import type {
  Phase,
  PhaseResult,
  PhaseOptions,
  ErrorMode,
  PipelineOptions,
  StoryError,
  PipelineResult,
} from '@/pipeline/types'

describe('pipeline/types', () => {
  describe('Phase type', () => {
    test('accepts create-story value', () => {
      const phase: Phase = 'create-story'
      expect(phase).toBe('create-story')
    })

    test('accepts dev-story value', () => {
      const phase: Phase = 'dev-story'
      expect(phase).toBe('dev-story')
    })

    test('accepts code-review value', () => {
      const phase: Phase = 'code-review'
      expect(phase).toBe('code-review')
    })
  })

  describe('PhaseResult interface', () => {
    test('can be instantiated with required fields', () => {
      const result: PhaseResult = {
        phase: 'create-story',
        success: true,
        output: 'test output',
      }

      expect(result.phase).toBe('create-story')
      expect(result.success).toBe(true)
      expect(result.output).toBe('test output')
    })

    test('can include optional durationMs', () => {
      const result: PhaseResult = {
        phase: 'dev-story',
        success: true,
        output: 'output',
        durationMs: 1500,
      }

      expect(result.durationMs).toBe(1500)
    })

    test('works with all phase types', () => {
      const phases: Phase[] = ['create-story', 'dev-story', 'code-review']

      for (const phase of phases) {
        const result: PhaseResult = {
          phase,
          success: true,
          output: '',
        }
        expect(result.phase).toBe(phase)
      }
    })
  })

  describe('PhaseOptions interface', () => {
    test('can be empty (all optional)', () => {
      const options: PhaseOptions = {}
      expect(options.verbose).toBeUndefined()
      expect(options.cwd).toBeUndefined()
    })

    test('can include verbose option', () => {
      const options: PhaseOptions = { verbose: true }
      expect(options.verbose).toBe(true)
    })

    test('can include cwd option', () => {
      const options: PhaseOptions = { cwd: '/custom/path' }
      expect(options.cwd).toBe('/custom/path')
    })

    test('can include all options', () => {
      const options: PhaseOptions = {
        verbose: true,
        cwd: '/custom/path',
      }

      expect(options.verbose).toBe(true)
      expect(options.cwd).toBe('/custom/path')
    })
  })

  describe('ErrorMode type', () => {
    test('accepts abort value', () => {
      const mode: ErrorMode = 'abort'
      expect(mode).toBe('abort')
    })

    test('accepts retry value', () => {
      const mode: ErrorMode = 'retry'
      expect(mode).toBe('retry')
    })

    test('accepts skip value', () => {
      const mode: ErrorMode = 'skip'
      expect(mode).toBe('skip')
    })
  })

  describe('PipelineOptions interface', () => {
    test('can be empty (all optional)', () => {
      const options: PipelineOptions = {}
      expect(options.verbose).toBeUndefined()
      expect(options.onError).toBeUndefined()
      expect(options.cwd).toBeUndefined()
    })

    test('can include verbose option', () => {
      const options: PipelineOptions = { verbose: true }
      expect(options.verbose).toBe(true)
    })

    test('can include onError option', () => {
      const options: PipelineOptions = { onError: 'retry' }
      expect(options.onError).toBe('retry')
    })

    test('can include cwd option', () => {
      const options: PipelineOptions = { cwd: '/custom/path' }
      expect(options.cwd).toBe('/custom/path')
    })

    test('can include all options', () => {
      const options: PipelineOptions = {
        verbose: true,
        onError: 'abort',
        cwd: '/project/root',
      }

      expect(options.verbose).toBe(true)
      expect(options.onError).toBe('abort')
      expect(options.cwd).toBe('/project/root')
    })

    test('can include fromStory option', () => {
      const options: PipelineOptions = { fromStory: '1-3' }
      expect(options.fromStory).toBe('1-3')
    })

    test('can include all options including fromStory', () => {
      const options: PipelineOptions = {
        verbose: true,
        onError: 'abort',
        cwd: '/project/root',
        resume: false,
        noCommit: true,
        fromStory: '2-1-cli-setup',
      }

      expect(options.verbose).toBe(true)
      expect(options.onError).toBe('abort')
      expect(options.cwd).toBe('/project/root')
      expect(options.resume).toBe(false)
      expect(options.noCommit).toBe(true)
      expect(options.fromStory).toBe('2-1-cli-setup')
    })
  })

  describe('StoryError interface', () => {
    test('can be instantiated with all required fields', () => {
      const error: StoryError = {
        storyKey: '1-1-project-scaffolding',
        phase: 'create-story',
        message: 'Failed to create story',
      }

      expect(error.storyKey).toBe('1-1-project-scaffolding')
      expect(error.phase).toBe('create-story')
      expect(error.message).toBe('Failed to create story')
    })

    test('works with all phase types', () => {
      const phases: Phase[] = ['create-story', 'dev-story', 'code-review']

      for (const phase of phases) {
        const error: StoryError = {
          storyKey: '2-3-story-selector',
          phase,
          message: `Failed at ${phase}`,
        }
        expect(error.phase).toBe(phase)
      }
    })
  })

  describe('PipelineResult interface', () => {
    test('can be instantiated with all required fields', () => {
      const result: PipelineResult = {
        storiesProcessed: 5,
        success: true,
        errors: [],
        durationMs: 120000,
      }

      expect(result.storiesProcessed).toBe(5)
      expect(result.success).toBe(true)
      expect(result.errors).toEqual([])
      expect(result.durationMs).toBe(120000)
    })

    test('can include story errors', () => {
      const result: PipelineResult = {
        storiesProcessed: 3,
        success: false,
        errors: [
          {
            storyKey: '1-2-core-error-logging',
            phase: 'dev-story',
            message: 'Timeout exceeded',
          },
        ],
        durationMs: 60000,
      }

      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]?.storyKey).toBe('1-2-core-error-logging')
      expect(result.errors[0]?.phase).toBe('dev-story')
    })

    test('can have multiple errors', () => {
      const result: PipelineResult = {
        storiesProcessed: 2,
        success: false,
        errors: [
          {
            storyKey: '1-1-setup',
            phase: 'create-story',
            message: 'Error 1',
          },
          {
            storyKey: '1-2-infra',
            phase: 'code-review',
            message: 'Error 2',
          },
        ],
        durationMs: 30000,
      }

      expect(result.errors).toHaveLength(2)
    })
  })
})
