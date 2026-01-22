import { describe, test, expect } from 'bun:test'
import { SprintStatusSchema, type SprintStatus } from '@/sprint/types'

describe('sprint/types', () => {
  describe('SprintStatusSchema', () => {
    test('validates valid sprint-status structure', () => {
      const validData = {
        generated: '2026-01-22',
        project: 'test-project',
        tracking_system: 'file-system',
        story_location: '_bmad-output/implementation-artifacts',
        development_status: {
          'epic-1': 'in-progress',
          '1-1-setup': 'done',
          '1-2-config': 'backlog',
          'epic-1-retrospective': 'optional',
        },
      }

      const result = SprintStatusSchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.project).toBe('test-project')
        expect(result.data.development_status['epic-1']).toBe('in-progress')
      }
    })

    test('rejects object missing required fields', () => {
      const invalidData = {
        project: 'test-project',
        // missing generated, tracking_system, story_location, development_status
      }

      const result = SprintStatusSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })

    test('rejects non-object development_status', () => {
      const invalidData = {
        generated: '2026-01-22',
        project: 'test-project',
        tracking_system: 'file-system',
        story_location: '_bmad-output',
        development_status: 'not-an-object',
      }

      const result = SprintStatusSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })

    test('accepts empty development_status', () => {
      const validData = {
        generated: '2026-01-22',
        project: 'test-project',
        tracking_system: 'file-system',
        story_location: '_bmad-output',
        development_status: {},
      }

      const result = SprintStatusSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })

    test('inferred type matches SprintStatus', () => {
      const validData = {
        generated: '2026-01-22',
        project: 'test-project',
        tracking_system: 'file-system',
        story_location: '_bmad-output',
        development_status: { 'epic-1': 'backlog' },
      }

      const result = SprintStatusSchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        // TypeScript type check - this line compiles correctly
        const status: SprintStatus = result.data
        expect(status.project).toBe('test-project')
      }
    })
  })
})
