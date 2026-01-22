import { z } from 'zod'

/**
 * Development status is a flexible record mapping:
 * - Epic keys (epic-N) to epic status values
 * - Story keys (N-N-name) to story status values
 * - Retrospective keys (epic-N-retrospective) to retrospective status values
 *
 * All values are stored as strings to allow the flexible status values
 * per entity type (epic, story, retrospective).
 */
export const DevelopmentStatusSchema = z.record(z.string(), z.string())

/**
 * Schema for sprint-status.yaml file structure
 *
 * Example:
 * ```yaml
 * generated: 2026-01-22
 * project: bmad-orchestrator
 * tracking_system: file-system
 * story_location: _bmad-output/implementation-artifacts
 * development_status:
 *   epic-1: in-progress
 *   1-1-setup: done
 * ```
 */
export const SprintStatusSchema = z.object({
  generated: z.string(),
  project: z.string(),
  tracking_system: z.string(),
  story_location: z.string(),
  development_status: DevelopmentStatusSchema,
})

/**
 * TypeScript type inferred from SprintStatusSchema
 */
export type SprintStatus = z.infer<typeof SprintStatusSchema>

/**
 * TypeScript type for development_status record
 */
export type DevelopmentStatus = z.infer<typeof DevelopmentStatusSchema>
