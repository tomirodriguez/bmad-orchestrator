/**
 * Integration tests for BMAD Agent Definitions with Orchestrator
 *
 * Tests that agent definitions work correctly with the SDK orchestrator.
 */

import { beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import {
	BMAD_AGENT_NAMES,
	type BmadAgentName,
	getAgentDefinition,
	isValidAgentName,
} from "@/sdk/agents";
import type { ExecutionMetrics, SDKMessage } from "@/sdk/types";

// Helper to create mock messages
function createMockSystemMessage(sessionId: string): SDKMessage {
	return {
		type: "system",
		subtype: "init",
		session_id: sessionId,
		cwd: "/test",
		model: "claude-sonnet-4-20250514",
		permissionMode: "default",
		tools: ["Read", "Write"],
	};
}

function createMockAssistantMessage(): SDKMessage {
	return {
		type: "assistant",
		message: {
			content: [{ type: "text", text: "Hello from Claude" }],
		},
	};
}

function createMockMetrics(sessionId: string): ExecutionMetrics {
	return {
		sessionId,
		startTime: new Date(),
		endTime: new Date(),
		toolCalls: [],
		errors: [],
		totalCostUsd: 0.01,
		tokenUsage: { input: 100, output: 50 },
	};
}

// Mock the SDK query module before importing orchestrator
const mockSessionId = "agent-test-session";

mock.module("@/sdk/query", () => ({
	executeQuery: async function* () {
		yield createMockSystemMessage(mockSessionId);
		yield createMockAssistantMessage();
		return {
			messages: [
				createMockSystemMessage(mockSessionId),
				createMockAssistantMessage(),
			],
			sessionId: mockSessionId,
			metrics: createMockMetrics(mockSessionId),
		};
	},
}));

// Import after mocking
const { createOrchestrator } = await import("@/sdk/orchestrator");

describe("Agent Definitions with Orchestrator Integration", () => {
	beforeEach(() => {
		// Suppress log output during tests
		spyOn(log, "info").mockImplementation(() => {});
		spyOn(log, "debug").mockImplementation(() => {});
		spyOn(log, "warn").mockImplementation(() => {});
	});

	test("orchestrator.executeWithAgent can be called with valid agent name", () => {
		const orchestrator = createOrchestrator({ verbose: false });

		// Verify that executeWithAgent accepts a valid agent name and returns generator
		const generator = orchestrator.executeWithAgent("dev", "Test prompt");
		expect(generator).toBeDefined();
		expect(typeof generator.next).toBe("function");
	});

	test("agent definition promptPath matches orchestrator agent path format", () => {
		// The orchestrator builds paths like: /bmad:bmm:agents:${agentName}
		// The agent definition has promptPath like: _bmad/bmm/agents/${name}.md
		// These should be consistent in their naming

		for (const name of BMAD_AGENT_NAMES) {
			const def = getAgentDefinition(name);

			// Verify promptPath follows expected pattern
			expect(def.promptPath).toBe(`_bmad/bmm/agents/${name}.md`);

			// The orchestrator would construct: /bmad:bmm:agents:${name}
			// This is the Claude Code skill path format
			const expectedSkillPath = `/bmad:bmm:agents:${name}`;
			expect(expectedSkillPath).toContain(name);
		}
	});

	test("all agent names from BMAD_AGENT_NAMES are valid for orchestrator", () => {
		// Verify all defined agents can be validated
		for (const name of BMAD_AGENT_NAMES) {
			expect(isValidAgentName(name)).toBe(true);
		}
	});

	test("agent tools arrays are compatible with orchestrator allowedTools", () => {
		// The orchestrator accepts allowedTools?: string[]
		// Agent tools should be string arrays that can be passed

		for (const name of BMAD_AGENT_NAMES) {
			const def = getAgentDefinition(name);

			// Verify tools is an array of strings
			expect(Array.isArray(def.tools)).toBe(true);
			for (const tool of def.tools) {
				expect(typeof tool).toBe("string");
			}

			// Verify tools can be spread into a new array (for passing to orchestrator)
			const toolsCopy = [...def.tools];
			expect(toolsCopy).toEqual([...def.tools]);
		}
	});

	test("orchestrator executeWithAgent returns result when consuming generator", async () => {
		const orchestrator = createOrchestrator({ verbose: false });

		// Use executeWithAgent generator pattern
		const generator = orchestrator.executeWithAgent("dev", "Test prompt");
		let result: IteratorResult<
			SDKMessage,
			{ messages: SDKMessage[]; sessionId: string; metrics: ExecutionMetrics }
		>;

		// Consume the generator
		do {
			result = await generator.next();
		} while (!result.done);

		// result.value contains the OrchestratorResult
		expect(result.value).toBeDefined();
		expect(result.value.sessionId).toBe(mockSessionId);
		expect(result.value.messages.length).toBeGreaterThan(0);
	});

	test("agent definitions can be used to get tools for orchestrator options", () => {
		// Pattern for using agent tools with orchestrator
		const agentName: BmadAgentName = "dev";
		const agentDef = getAgentDefinition(agentName);

		// Could pass tools to orchestrator options
		const options = {
			allowedTools: [...agentDef.tools],
		};

		// Verify the pattern works
		expect(options.allowedTools).toContain("Write");
		expect(options.allowedTools).toContain("Edit");
		expect(options.allowedTools).toContain("Bash");
	});

	test('agent model defaults to "default" for orchestrator inheritance', () => {
		// All agents should have model: 'default' to inherit from orchestrator
		for (const name of BMAD_AGENT_NAMES) {
			const def = getAgentDefinition(name);
			expect(def.model).toBe("default");
		}
	});

	test("orchestrator.executeWithAgent throws INVALID_AGENT_NAME for invalid agent", async () => {
		const orchestrator = createOrchestrator({ verbose: false });

		// Try to use an invalid agent name
		const generator = orchestrator.executeWithAgent(
			"nonexistent-agent",
			"Test prompt",
		);

		// The error should be thrown when we try to consume the generator
		try {
			await generator.next();
			expect.unreachable("Should have thrown");
		} catch (error) {
			expect(error).toBeInstanceOf(OrchestratorError);
			expect((error as OrchestratorError).code).toBe("INVALID_AGENT_NAME");
			expect((error as OrchestratorError).context?.agentName).toBe(
				"nonexistent-agent",
			);
		}
	});

	test("orchestrator.executeWithAgent throws INVALID_AGENT_NAME for case-mismatched agent", async () => {
		const orchestrator = createOrchestrator({ verbose: false });

		// Agent names are case-sensitive
		const generator = orchestrator.executeWithAgent("DEV", "Test prompt");

		try {
			await generator.next();
			expect.unreachable("Should have thrown");
		} catch (error) {
			expect(error).toBeInstanceOf(OrchestratorError);
			expect((error as OrchestratorError).code).toBe("INVALID_AGENT_NAME");
		}
	});
});

describe("Agent file paths exist", () => {
	test.each(
		BMAD_AGENT_NAMES.map((n) => [n]),
	)("agent %s file exists", async (name) => {
		const def = getAgentDefinition(name);
		const file = Bun.file(def.promptPath);
		const exists = await file.exists();
		expect(exists).toBe(true);
	});
});
