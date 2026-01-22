import { z } from 'zod'

/**
 * Valid status values for stories in sprint-status.yaml
 *
 * Status transitions:
 *   backlog -> ready-for-dev (via create-story workflow)
 *   ready-for-dev -> in-progress (via orchestrator)
 *   in-progress -> review (manual or via workflow)
 *   review -> done (via code-review workflow)
 *   in-progress -> done (direct, via orchestrator after all phases)
 */
export const StoryStatusValueSchema = z.enum([
  'backlog',
  'ready-for-dev',
  'in-progress',
  'review',
  'done',
])

export type StoryStatusValue = z.infer<typeof StoryStatusValueSchema>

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

/**
 * Regex pattern for parsing story keys in format: {epicNum}-{storyNum}-{title}
 *
 * Groups:
 * - [1]: Epic number (digits)
 * - [2]: Story number (digits)
 * - [3]: Title (kebab-case string)
 *
 * Examples of valid keys:
 * - "1-1-project-scaffolding"
 * - "2-3-story-selector"
 *
 * Examples of invalid keys (won't match):
 * - "epic-1" (epic entry)
 * - "epic-1-retrospective" (retrospective entry)
 */
export const STORY_KEY_PATTERN = /^(\d+)-(\d+)-(.+)$/

/**
 * Represents a parsed story from sprint-status.yaml
 */
export interface Story {
  /** Full key from sprint-status.yaml, e.g., "2-3-story-selector" */
  key: string
  /** Epic number extracted from key */
  epicNumber: number
  /** Story number within epic */
  storyNumber: number
  /** Story title in kebab-case */
  title: string
  /** Current status value */
  status: string
}

/**
 * Parsed components from a story key
 */
export interface ParsedStoryKey {
  /** Epic number extracted from key */
  epicNumber: number
  /** Story number within epic */
  storyNumber: number
  /** Story title in kebab-case */
  title: string
}
