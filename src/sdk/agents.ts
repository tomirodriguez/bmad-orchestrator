/**
 * BMAD Agent Definitions
 *
 * Provides typed definitions and metadata for all BMAD agents
 * that can be invoked via the SDK orchestrator.
 */

import { OrchestratorError } from "@/errors";
import { log } from "@/logger";

/**
 * Valid BMAD agent names
 */
export const BMAD_AGENT_NAMES = [
	"analyst",
	"architect",
	"pm",
	"dev",
	"sm",
	"ux-designer",
	"tea",
	"tech-writer",
] as const;

/**
 * Type for valid BMAD agent names
 */
export type BmadAgentName = (typeof BMAD_AGENT_NAMES)[number];

/**
 * Model options for agents
 */
export type AgentModel = "default" | "sonnet" | "opus" | "haiku";

/**
 * Definition for a BMAD agent that can be invoked via SDK
 */
export interface AgentDefinition {
	/** Agent identifier (matches filename without .md) */
	name: BmadAgentName;
	/** Human-readable description */
	description: string;
	/** Path to agent prompt file relative to project root */
	promptPath: string;
	/** Tools the agent is allowed to use */
	tools: readonly string[];
	/** Model to use (default inherits from orchestrator) */
	model: AgentModel;
}

/**
 * Options for loading agent definitions
 */
export interface LoadAgentOptions {
	/** Enable verbose logging */
	verbose?: boolean;
	/** Base path for agent files (default: _bmad/bmm/agents) */
	basePath?: string;
}

/**
 * Agent definition with loaded prompt content
 */
export interface LoadedAgentDefinition extends AgentDefinition {
	/** The loaded prompt content from the agent file */
	prompt: string;
}

// Tool sets per agent role
const ANALYST_TOOLS = [
	"WebSearch",
	"WebFetch",
	"Read",
	"Glob",
	"Grep",
	"Skill",
] as const;
const ARCHITECT_TOOLS = [
	"WebSearch",
	"WebFetch",
	"Read",
	"Glob",
	"Grep",
	"Skill",
] as const;
const PM_TOOLS = ["Read", "Glob", "Grep", "Skill", "Write", "Edit"] as const;
const DEV_TOOLS = [
	"Read",
	"Write",
	"Edit",
	"Bash",
	"Glob",
	"Grep",
	"Skill",
] as const;
const SM_TOOLS = ["Read", "Write", "Edit", "Glob", "Grep", "Skill"] as const;
const UX_DESIGNER_TOOLS = [
	"WebSearch",
	"WebFetch",
	"Read",
	"Glob",
	"Grep",
	"Skill",
	"Write",
] as const;
const TEA_TOOLS = [
	"Read",
	"Write",
	"Edit",
	"Bash",
	"Glob",
	"Grep",
	"Skill",
] as const;
const TECH_WRITER_TOOLS = [
	"Read",
	"Write",
	"Edit",
	"Glob",
	"Grep",
	"Skill",
] as const;

/**
 * Mapping of agent names to their tool sets
 */
const AGENT_TOOLS_MAP: Record<BmadAgentName, readonly string[]> = {
	analyst: ANALYST_TOOLS,
	architect: ARCHITECT_TOOLS,
	pm: PM_TOOLS,
	dev: DEV_TOOLS,
	sm: SM_TOOLS,
	"ux-designer": UX_DESIGNER_TOOLS,
	tea: TEA_TOOLS,
	"tech-writer": TECH_WRITER_TOOLS,
};

/**
 * Agent descriptions
 */
const AGENT_DESCRIPTIONS: Record<BmadAgentName, string> = {
	analyst:
		"Business Analyst - Market research, requirements gathering, stakeholder analysis",
	architect:
		"Software Architect - System design, technical decisions, architecture patterns",
	pm: "Product Manager - Product strategy, roadmap planning, feature prioritization",
	dev: "Developer Agent - Code implementation, testing, technical execution",
	sm: "Scrum Master - Sprint planning, story management, team coordination",
	"ux-designer":
		"UX Designer - User experience design, interface patterns, usability",
	tea: "Test Engineer Agent - Test strategy, automation, quality assurance",
	"tech-writer": "Technical Writer - Documentation, guides, API references",
};

/**
 * Type guard to check if a string is a valid BMAD agent name
 */
export function isValidAgentName(name: string): name is BmadAgentName {
	if (typeof name !== "string") {
		return false;
	}
	return (BMAD_AGENT_NAMES as readonly string[]).includes(name);
}

/**
 * Create agent definition from name
 */
function createAgentDefinition(name: BmadAgentName): AgentDefinition {
	return {
		name,
		description: AGENT_DESCRIPTIONS[name],
		promptPath: `_bmad/bmm/agents/${name}.md`,
		tools: AGENT_TOOLS_MAP[name],
		model: "default",
	};
}

/**
 * Pre-built agent definitions registry
 */
export const BMAD_AGENT_DEFINITIONS: Record<BmadAgentName, AgentDefinition> = {
	analyst: createAgentDefinition("analyst"),
	architect: createAgentDefinition("architect"),
	pm: createAgentDefinition("pm"),
	dev: createAgentDefinition("dev"),
	sm: createAgentDefinition("sm"),
	"ux-designer": createAgentDefinition("ux-designer"),
	tea: createAgentDefinition("tea"),
	"tech-writer": createAgentDefinition("tech-writer"),
};

/**
 * Alias for BMAD_AGENT_DEFINITIONS
 */
export const bmadAgents = BMAD_AGENT_DEFINITIONS;

/**
 * Get agent definition from registry (no file I/O)
 *
 * @param name - Agent name
 * @returns Agent definition
 */
export function getAgentDefinition(name: BmadAgentName): AgentDefinition {
	return BMAD_AGENT_DEFINITIONS[name];
}

/**
 * Load agent definition with prompt content from file
 *
 * @param name - Agent name to load
 * @param options - Load options
 * @returns Agent definition with prompt content
 *
 * @throws OrchestratorError with INVALID_AGENT_NAME if name is not valid
 * @throws OrchestratorError with FILE_READ_ERROR if file cannot be read
 */
export async function loadAgentDefinition(
	name: string,
	options?: LoadAgentOptions,
): Promise<LoadedAgentDefinition> {
	const verbose = options?.verbose ?? false;
	const basePath = options?.basePath ?? "_bmad/bmm/agents";

	// Validate agent name
	if (!isValidAgentName(name)) {
		throw new OrchestratorError(
			"INVALID_AGENT_NAME",
			`Unknown BMAD agent: ${name}`,
			{
				name,
				validAgents: [...BMAD_AGENT_NAMES],
			},
		);
	}

	const definition = getAgentDefinition(name);
	const filePath = `${basePath}/${name}.md`;

	log.debug(`Loading agent definition: ${name} from ${filePath}`, verbose);

	try {
		const prompt = await Bun.file(filePath).text();
		log.debug(`Agent ${name} loaded (${prompt.length} chars)`, verbose);

		return {
			...definition,
			prompt,
		};
	} catch (error) {
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		throw new OrchestratorError(
			"FILE_READ_ERROR",
			`Failed to load agent file: ${filePath}`,
			{
				filePath,
				error: errorMessage,
			},
		);
	}
}

/**
 * List all available agents
 *
 * @returns Array of agent summaries
 */
export function listAgents(): Array<{
	name: BmadAgentName;
	description: string;
}> {
	return BMAD_AGENT_NAMES.map((name) => ({
		name,
		description: AGENT_DESCRIPTIONS[name],
	}));
}

/**
 * Get tools for a specific agent
 *
 * @param name - Agent name
 * @returns Array of tool names
 *
 * @throws OrchestratorError with INVALID_AGENT_NAME if name is not valid
 */
export function getAgentTools(name: string): readonly string[] {
	if (!isValidAgentName(name)) {
		throw new OrchestratorError(
			"INVALID_AGENT_NAME",
			`Unknown BMAD agent: ${name}`,
			{ name },
		);
	}
	return AGENT_TOOLS_MAP[name];
}
