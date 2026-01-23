import { z } from "zod";
import { OrchestratorError } from "@/errors";

/**
 * Error mode schema - defines how the orchestrator handles errors
 */
export const ErrorModeSchema = z.enum(["abort", "retry", "skip"]);

/**
 * Pipeline configuration schema - validates pipeline execution settings
 */
export const PipelineConfigSchema = z.object({
	epicNumber: z.number().int().positive(),
	verbose: z.boolean().default(false),
	onError: ErrorModeSchema.default("abort"),
	fromStory: z.string().optional(),
	withEpicPrep: z.boolean().optional(),
});

/**
 * Story-specific configuration schema
 */
export const StoryConfigSchema = z.object({
	storyPath: z.string().optional(),
	skipTests: z.boolean().optional(),
});

/**
 * Config file schema - validates the JSON config file structure
 * Used for the new config-based workflow (distinct from CLI-based PipelineConfigSchema)
 */
/**
 * Default timeout for Claude execution in milliseconds (10 minutes)
 */
export const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;

export const ConfigFileSchema = z.object({
	/** Epic number to process, null means process all epics */
	epic: z.number().int().positive().nullable().default(null),
	/** Start from specific story identifier */
	fromStory: z.string().nullable().default(null),
	/** Enable verbose logging */
	verbose: z.boolean().default(false),
	/** Error handling mode */
	onError: ErrorModeSchema.default("abort"),
	/** Auto-commit after story completion */
	autoCommit: z.boolean().default(true),
	/** Resume from previous state */
	resume: z.boolean().default(false),
	/** Use Anthropic SDK instead of Claude Code CLI (SDK has API costs) */
	useSDK: z.boolean().default(false),
	/** Timeout for Claude execution in milliseconds */
	timeout: z.number().int().positive().default(DEFAULT_TIMEOUT_MS),
	/** Enable TUI mode for visual dashboard */
	tui: z.boolean().default(false),
});

/**
 * Default config file values matching schema defaults
 */
export const DEFAULT_CONFIG_FILE = {
	epic: null,
	fromStory: null,
	verbose: false,
	onError: "abort" as const,
	autoCommit: true,
	resume: false,
	useSDK: false,
	timeout: DEFAULT_TIMEOUT_MS,
	tui: false,
} satisfies ConfigFile;

// Inferred types from schemas
export type ErrorMode = z.infer<typeof ErrorModeSchema>;
export type PipelineConfig = z.infer<typeof PipelineConfigSchema>;
export type StoryConfig = z.infer<typeof StoryConfigSchema>;
export type ConfigFile = z.infer<typeof ConfigFileSchema>;

/**
 * Validates config file data and returns parsed result.
 * Throws OrchestratorError with CONFIG_INVALID code on validation failure (AC7).
 *
 * @param data - Raw config file data to validate
 * @returns Validated ConfigFile with defaults applied
 * @throws OrchestratorError with code CONFIG_INVALID if validation fails
 */
export function parseConfigFile(data: unknown): ConfigFile {
	const result = ConfigFileSchema.safeParse(data);
	if (!result.success) {
		const firstIssue = result.error.issues[0];
		const fieldPath = firstIssue?.path.join(".") ?? "unknown";
		const message = firstIssue?.message ?? "Validation failed";
		throw new OrchestratorError("CONFIG_INVALID", `Invalid config field '${fieldPath}': ${message}`, {
			field: fieldPath,
			issues: result.error.issues,
		});
	}
	return result.data;
}
