import { describe, test, expect } from 'bun:test'
import type { Phase, PhaseResult, PhaseOptions } from '@/pipeline/types'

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
})
