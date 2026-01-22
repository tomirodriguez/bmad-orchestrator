import { z } from 'zod'

/**
 * Valid phases for progress state
 */
const phaseSchema = z.enum(['create-story', 'dev-story', 'code-review'])

/**
 * Zod schema for validating progress state
 */
export const progressStateSchema = z.object({
  epicNumber: z.number().int().positive(),
  lastCompletedStoryKey: z.string().min(1),
  currentPhase: phaseSchema.nullable(),
  timestamp: z.string().datetime(),
  storiesCompleted: z.number().int().nonnegative(),
})
