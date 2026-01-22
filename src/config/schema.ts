import { z } from 'zod'

/**
 * Error mode schema - defines how the orchestrator handles errors
 */
export const ErrorModeSchema = z.enum(['abort', 'retry', 'skip'])

/**
 * Pipeline configuration schema - validates pipeline execution settings
 */
export const PipelineConfigSchema = z.object({
  epicNumber: z.number().int().positive(),
  verbose: z.boolean().default(false),
  onError: ErrorModeSchema.default('abort'),
  fromStory: z.string().optional(),
  withEpicPrep: z.boolean().optional(),
})

/**
 * Story-specific configuration schema
 */
export const StoryConfigSchema = z.object({
  storyPath: z.string().optional(),
  skipTests: z.boolean().optional(),
})

// Inferred types from schemas
export type ErrorMode = z.infer<typeof ErrorModeSchema>
export type PipelineConfig = z.infer<typeof PipelineConfigSchema>
export type StoryConfig = z.infer<typeof StoryConfigSchema>
