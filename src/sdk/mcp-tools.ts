/**
 * Custom MCP Tools for BMAD Orchestrator
 *
 * Provides MCP tools for SDK-based orchestration:
 * - update_sprint_status: Update story status in sprint-status.yaml
 * - get_next_story: Get next story to process based on epic filter
 * - save_progress: Persist current execution state
 */

import {
	createSdkMcpServer,
	tool,
	type McpSdkServerConfigWithInstance,
} from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

/**
 * MCP tool result type - matches the MCP SDK's CallToolResult format
 * Defined here to avoid direct dependency on @modelcontextprotocol/sdk
 */
interface McpToolResult {
	content: Array<{
		type: "text";
		text: string;
	}>;
	isError?: boolean;
}
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import {
	readSprintStatus,
	updateStoryStatus,
} from "@/sprint/status-manager";
import { getNextStory } from "@/sprint/story-selector";
import { saveProgress } from "@/progress/progress-manager";
import type { Phase } from "@/pipeline/types";

/**
 * MCP Server name for BMAD tools
 * Tools exposed as: mcp__bmad-tools__<tool_name>
 */
const MCP_SERVER_NAME = "bmad-tools";
const MCP_SERVER_VERSION = "1.0.0";

/**
 * Valid story status values for sprint-status.yaml
 */
const STORY_STATUS_VALUES = [
	"backlog",
	"ready-for-dev",
	"in-progress",
	"review",
	"done",
] as const;

/**
 * Valid phase values for progress tracking
 */
const PHASE_VALUES = ["create-story", "dev-story", "code-review"] as const;

/**
 * Configuration options for the BMAD MCP server
 */
export interface BmadMcpServerConfig {
	/** Enable verbose debug logging */
	verbose?: boolean;
	/** Path to sprint-status.yaml (optional, uses default if not provided) */
	sprintStatusPath?: string;
}

/**
 * Standard MCP tool result format
 */
export interface BmadMcpToolResult {
	content: Array<{
		type: "text";
		text: string;
	}>;
}

// ============================================================================
// Input Schemas (Zod)
// ============================================================================

/**
 * Input schema for update_sprint_status tool
 */
const updateSprintStatusSchema = {
	storyKey: z
		.string()
		.regex(/^\d+-\d+-.+$/)
		.describe(
			"Story key in format 'epicNum-storyNum-title' (e.g., '7-4-custom-mcp-tools')",
		),
	newStatus: z
		.enum(STORY_STATUS_VALUES)
		.describe("New status value for the story"),
};

/**
 * Input schema for get_next_story tool
 */
const getNextStorySchema = {
	epicNumber: z
		.number()
		.int()
		.positive()
		.describe("Epic number to filter stories (e.g., 7)"),
};

/**
 * Input schema for save_progress tool
 */
const saveProgressSchema = {
	epicNumber: z.number().int().positive().describe("Current epic number"),
	currentStoryKey: z.string().describe("Current story key being processed"),
	currentPhase: z
		.enum(PHASE_VALUES)
		.describe("Current pipeline phase"),
	timestamp: z
		.string()
		.datetime()
		.optional()
		.describe("ISO timestamp (defaults to now)"),
};

// ============================================================================
// Tool Result Helpers
// ============================================================================

/**
 * Creates a success result for MCP tools
 */
function createSuccessResult(data: Record<string, unknown>): McpToolResult {
	return {
		content: [
			{
				type: "text",
				text: JSON.stringify({ success: true, ...data }),
			},
		],
	};
}

/**
 * Creates an error result for MCP tools
 */
function createErrorResult(code: string, message: string): McpToolResult {
	return {
		content: [
			{
				type: "text",
				text: JSON.stringify({ error: true, code, message }),
			},
		],
	};
}

// ============================================================================
// Tool Handlers
// ============================================================================

/**
 * Handler for update_sprint_status tool
 */
async function handleUpdateSprintStatus(
	args: { storyKey: string; newStatus: (typeof STORY_STATUS_VALUES)[number] },
	config: BmadMcpServerConfig,
): Promise<McpToolResult> {
	const verbose = config.verbose ?? false;

	log.debug(`MCP tool called: update_sprint_status`, verbose);
	log.debug(`  storyKey: ${args.storyKey}`, verbose);
	log.debug(`  newStatus: ${args.newStatus}`, verbose);

	try {
		// Read current status first to get old value
		const status = await readSprintStatus(config.sprintStatusPath, verbose);
		const oldStatus = status.development_status[args.storyKey];

		if (oldStatus === undefined) {
			return createErrorResult(
				"STORY_NOT_FOUND",
				`Story key '${args.storyKey}' not found in sprint-status.yaml`,
			);
		}

		// Update the status
		await updateStoryStatus(
			args.storyKey,
			args.newStatus,
			verbose,
			config.sprintStatusPath,
		);

		return createSuccessResult({
			storyKey: args.storyKey,
			oldStatus,
			newStatus: args.newStatus,
		});
	} catch (error) {
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		const errorCode =
			error instanceof OrchestratorError ? error.code : "UNKNOWN_ERROR";

		return createErrorResult(errorCode, errorMessage);
	}
}

/**
 * Handler for get_next_story tool
 */
async function handleGetNextStory(
	args: { epicNumber: number },
	config: BmadMcpServerConfig,
): Promise<McpToolResult> {
	const verbose = config.verbose ?? false;

	log.debug(`MCP tool called: get_next_story`, verbose);
	log.debug(`  epicNumber: ${args.epicNumber}`, verbose);

	try {
		const status = await readSprintStatus(config.sprintStatusPath, verbose);
		const story = getNextStory(status, args.epicNumber, verbose);

		if (story === null) {
			return createSuccessResult({
				found: false,
				message: `No backlog stories found in Epic ${args.epicNumber}`,
			});
		}

		return createSuccessResult({
			found: true,
			story: {
				key: story.key,
				epicNumber: story.epicNumber,
				storyNumber: story.storyNumber,
				title: story.title,
				status: story.status,
			},
		});
	} catch (error) {
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		const errorCode =
			error instanceof OrchestratorError ? error.code : "UNKNOWN_ERROR";

		return createErrorResult(errorCode, errorMessage);
	}
}

/**
 * Handler for save_progress tool
 */
async function handleSaveProgress(
	args: {
		epicNumber: number;
		currentStoryKey: string;
		currentPhase: (typeof PHASE_VALUES)[number];
		timestamp?: string;
	},
	config: BmadMcpServerConfig,
): Promise<McpToolResult> {
	const verbose = config.verbose ?? false;

	log.debug(`MCP tool called: save_progress`, verbose);
	log.debug(`  epicNumber: ${args.epicNumber}`, verbose);
	log.debug(`  currentStoryKey: ${args.currentStoryKey}`, verbose);
	log.debug(`  currentPhase: ${args.currentPhase}`, verbose);

	try {
		const timestamp = args.timestamp ?? new Date().toISOString();

		await saveProgress(
			{
				epicNumber: args.epicNumber,
				lastCompletedStoryKey: args.currentStoryKey,
				currentPhase: args.currentPhase as Phase,
				timestamp,
				storiesCompleted: 0, // Will be updated by caller if needed
			},
			verbose,
		);

		return createSuccessResult({
			epicNumber: args.epicNumber,
			currentStoryKey: args.currentStoryKey,
			currentPhase: args.currentPhase,
			timestamp,
		});
	} catch (error) {
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		const errorCode =
			error instanceof OrchestratorError ? error.code : "UNKNOWN_ERROR";

		return createErrorResult(errorCode, errorMessage);
	}
}

// ============================================================================
// MCP Server Factory
// ============================================================================

/**
 * Creates an MCP server with BMAD-specific tools
 *
 * Tools are exposed with the naming convention: mcp__bmad-tools__<tool_name>
 *
 * @param config - Optional configuration for the MCP server
 * @returns MCP server configuration with instance for use with SDK
 *
 * @example
 * ```typescript
 * import { createBmadMcpServer } from '@/sdk/mcp-tools'
 *
 * const server = createBmadMcpServer({ verbose: true })
 *
 * // Use with SDK query
 * for await (const message of query({
 *   prompt: 'Update story status',
 *   options: {
 *     mcpServers: {
 *       'bmad-tools': server
 *     },
 *     allowedTools: [
 *       'mcp__bmad-tools__update_sprint_status',
 *       'mcp__bmad-tools__get_next_story',
 *       'mcp__bmad-tools__save_progress'
 *     ]
 *   }
 * })) {
 *   // Process messages
 * }
 * ```
 */
export function createBmadMcpServer(
	config: BmadMcpServerConfig = {},
): McpSdkServerConfigWithInstance {
	const verbose = config.verbose ?? false;

	log.info(`MCP server initialized: ${MCP_SERVER_NAME}`);
	log.debug(`  version: ${MCP_SERVER_VERSION}`, verbose);
	log.debug(`  verbose: ${verbose}`, verbose);

	return createSdkMcpServer({
		name: MCP_SERVER_NAME,
		version: MCP_SERVER_VERSION,
		tools: [
			// update_sprint_status tool
			tool(
				"update_sprint_status",
				"Update a story's status in sprint-status.yaml",
				updateSprintStatusSchema,
				async (args) => handleUpdateSprintStatus(args, config),
			),

			// get_next_story tool
			tool(
				"get_next_story",
				"Get the next story to process based on epic filter",
				getNextStorySchema,
				async (args) => handleGetNextStory(args, config),
			),

			// save_progress tool
			tool(
				"save_progress",
				"Persist current execution state to progress file",
				saveProgressSchema,
				async (args) => handleSaveProgress(args, config),
			),
		],
	});
}

/**
 * Array of tool names exposed by the BMAD MCP server
 * Use this for the allowedTools option in SDK queries
 */
export const BMAD_MCP_TOOL_NAMES = [
	`mcp__${MCP_SERVER_NAME}__update_sprint_status`,
	`mcp__${MCP_SERVER_NAME}__get_next_story`,
	`mcp__${MCP_SERVER_NAME}__save_progress`,
] as const;

/**
 * Type for BMAD MCP tool names
 */
export type BmadMcpToolName = (typeof BMAD_MCP_TOOL_NAMES)[number];
