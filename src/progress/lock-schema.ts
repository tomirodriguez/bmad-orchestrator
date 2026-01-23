import { z } from "zod";

/**
 * Zod schema for validating lock file content
 */
export const lockFileContentSchema = z.object({
	pid: z.number().int().positive(),
	startTimestamp: z.string().datetime(),
});

export type LockFileContentFromSchema = z.infer<typeof lockFileContentSchema>;
