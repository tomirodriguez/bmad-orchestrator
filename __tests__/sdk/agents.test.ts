/**
 * Unit tests for BMAD Agent Definitions
 *
 * Tests agent type definitions, constants, and utility functions
 * for the SDK agent module.
 */

import { describe, test, expect } from 'bun:test'
import {
  BMAD_AGENT_NAMES,
  isValidAgentName,
  getAgentDefinition,
  loadAgentDefinition,
  listAgents,
  getAgentTools,
  bmadAgents,
  BMAD_AGENT_DEFINITIONS,
  type BmadAgentName,
  type AgentDefinition,
} from '@/sdk/agents'
import { OrchestratorError } from '@/errors'

describe('BMAD_AGENT_NAMES', () => {
  test('contains expected 8 agents', () => {
    expect(BMAD_AGENT_NAMES).toHaveLength(8)
    expect(BMAD_AGENT_NAMES).toContain('analyst')
    expect(BMAD_AGENT_NAMES).toContain('architect')
    expect(BMAD_AGENT_NAMES).toContain('pm')
    expect(BMAD_AGENT_NAMES).toContain('dev')
    expect(BMAD_AGENT_NAMES).toContain('sm')
    expect(BMAD_AGENT_NAMES).toContain('ux-designer')
    expect(BMAD_AGENT_NAMES).toContain('tea')
    expect(BMAD_AGENT_NAMES).toContain('tech-writer')
  })

  test('is readonly array', () => {
    // TypeScript should prevent mutation, but we verify the array content
    expect(Array.isArray(BMAD_AGENT_NAMES)).toBe(true)
  })
})

describe('isValidAgentName', () => {
  test('returns true for valid agent names', () => {
    expect(isValidAgentName('analyst')).toBe(true)
    expect(isValidAgentName('architect')).toBe(true)
    expect(isValidAgentName('pm')).toBe(true)
    expect(isValidAgentName('dev')).toBe(true)
    expect(isValidAgentName('sm')).toBe(true)
    expect(isValidAgentName('ux-designer')).toBe(true)
    expect(isValidAgentName('tea')).toBe(true)
    expect(isValidAgentName('tech-writer')).toBe(true)
  })

  test('returns false for invalid agent names', () => {
    expect(isValidAgentName('invalid')).toBe(false)
    expect(isValidAgentName('')).toBe(false)
    expect(isValidAgentName('ANALYST')).toBe(false) // case sensitive
    expect(isValidAgentName('Dev')).toBe(false) // case sensitive
    expect(isValidAgentName('ux_designer')).toBe(false) // underscore vs hyphen
    expect(isValidAgentName('tech_writer')).toBe(false) // underscore vs hyphen
  })

  test('returns false for null and undefined', () => {
    // @ts-expect-error - testing runtime behavior
    expect(isValidAgentName(null)).toBe(false)
    // @ts-expect-error - testing runtime behavior
    expect(isValidAgentName(undefined)).toBe(false)
  })
})

describe('getAgentDefinition', () => {
  test('returns correct definition for analyst', () => {
    const def = getAgentDefinition('analyst')
    expect(def.name).toBe('analyst')
    expect(def.description).toContain('Business Analyst')
    expect(def.promptPath).toBe('_bmad/bmm/agents/analyst.md')
    expect(def.tools).toContain('WebSearch')
    expect(def.model).toBe('default')
  })

  test('returns correct definition for architect', () => {
    const def = getAgentDefinition('architect')
    expect(def.name).toBe('architect')
    expect(def.description).toContain('Architect')
    expect(def.promptPath).toBe('_bmad/bmm/agents/architect.md')
    expect(def.tools).toContain('WebSearch')
    expect(def.tools).toContain('Read')
  })

  test('returns correct definition for pm', () => {
    const def = getAgentDefinition('pm')
    expect(def.name).toBe('pm')
    expect(def.description).toContain('Product Manager')
    expect(def.promptPath).toBe('_bmad/bmm/agents/pm.md')
    expect(def.tools).toContain('Write')
    expect(def.tools).toContain('Edit')
  })

  test('returns correct definition for dev', () => {
    const def = getAgentDefinition('dev')
    expect(def.name).toBe('dev')
    expect(def.description).toContain('Developer')
    expect(def.promptPath).toBe('_bmad/bmm/agents/dev.md')
    expect(def.tools).toContain('Write')
    expect(def.tools).toContain('Edit')
    expect(def.tools).toContain('Bash')
  })

  test('returns correct definition for sm', () => {
    const def = getAgentDefinition('sm')
    expect(def.name).toBe('sm')
    expect(def.description).toContain('Scrum Master')
    expect(def.promptPath).toBe('_bmad/bmm/agents/sm.md')
    expect(def.tools).toContain('Write')
    expect(def.tools).not.toContain('Bash')
  })

  test('returns correct definition for ux-designer', () => {
    const def = getAgentDefinition('ux-designer')
    expect(def.name).toBe('ux-designer')
    expect(def.description).toContain('UX')
    expect(def.promptPath).toBe('_bmad/bmm/agents/ux-designer.md')
    expect(def.tools).toContain('WebSearch')
    expect(def.tools).toContain('Write')
  })

  test('returns correct definition for tea', () => {
    const def = getAgentDefinition('tea')
    expect(def.name).toBe('tea')
    expect(def.description).toContain('Test')
    expect(def.promptPath).toBe('_bmad/bmm/agents/tea.md')
    expect(def.tools).toContain('Bash')
    expect(def.tools).toContain('Write')
  })

  test('returns correct definition for tech-writer', () => {
    const def = getAgentDefinition('tech-writer')
    expect(def.name).toBe('tech-writer')
    expect(def.description).toContain('Technical Writer')
    expect(def.promptPath).toBe('_bmad/bmm/agents/tech-writer.md')
    expect(def.tools).toContain('Write')
    expect(def.tools).not.toContain('Bash')
  })

  test('all definitions have required fields', () => {
    for (const name of BMAD_AGENT_NAMES) {
      const def = getAgentDefinition(name)
      expect(def.name).toBe(name)
      expect(def.description).toBeTruthy()
      expect(def.promptPath).toMatch(/^_bmad\/bmm\/agents\/.*\.md$/)
      expect(Array.isArray(def.tools)).toBe(true)
      expect(def.tools.length).toBeGreaterThan(0)
      expect(['default', 'sonnet', 'opus', 'haiku']).toContain(def.model)
    }
  })
})

describe('loadAgentDefinition', () => {
  test('throws INVALID_AGENT_NAME for unknown agent', async () => {
    try {
      await loadAgentDefinition('unknown')
      expect.unreachable('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(OrchestratorError)
      expect((error as OrchestratorError).code).toBe('INVALID_AGENT_NAME')
    }
  })

  test('throws INVALID_AGENT_NAME for empty string', async () => {
    try {
      await loadAgentDefinition('')
      expect.unreachable('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(OrchestratorError)
      expect((error as OrchestratorError).code).toBe('INVALID_AGENT_NAME')
    }
  })

  test('throws INVALID_AGENT_NAME for case-mismatched name', async () => {
    try {
      await loadAgentDefinition('ANALYST')
      expect.unreachable('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(OrchestratorError)
      expect((error as OrchestratorError).code).toBe('INVALID_AGENT_NAME')
    }
  })

  test('loads valid agent and returns definition with prompt', async () => {
    const def = await loadAgentDefinition('dev')
    expect(def.name).toBe('dev')
    expect(def.description).toContain('Developer')
    expect(def.promptPath).toBe('_bmad/bmm/agents/dev.md')
    expect(def.prompt).toBeTruthy()
    expect(typeof def.prompt).toBe('string')
    expect(def.prompt.length).toBeGreaterThan(100)
  })

  test('loads ux-designer agent with hyphen in name', async () => {
    const def = await loadAgentDefinition('ux-designer')
    expect(def.name).toBe('ux-designer')
    expect(def.prompt).toBeTruthy()
  })

  test('respects custom basePath option', async () => {
    // This should fail with FILE_READ_ERROR since the path doesn't exist
    try {
      await loadAgentDefinition('dev', { basePath: '/nonexistent/path' })
      expect.unreachable('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(OrchestratorError)
      expect((error as OrchestratorError).code).toBe('FILE_READ_ERROR')
    }
  })
})

describe('listAgents', () => {
  test('returns all 8 agents with descriptions', () => {
    const agents = listAgents()
    expect(agents).toHaveLength(8)

    const names = agents.map((a) => a.name)
    expect(names).toContain('analyst')
    expect(names).toContain('architect')
    expect(names).toContain('pm')
    expect(names).toContain('dev')
    expect(names).toContain('sm')
    expect(names).toContain('ux-designer')
    expect(names).toContain('tea')
    expect(names).toContain('tech-writer')
  })

  test('each agent has a non-empty description', () => {
    const agents = listAgents()
    for (const agent of agents) {
      expect(agent.description).toBeTruthy()
      expect(typeof agent.description).toBe('string')
      expect(agent.description.length).toBeGreaterThan(10)
    }
  })

  test('returns correct structure', () => {
    const agents = listAgents()
    const analyst = agents.find((a) => a.name === 'analyst')
    expect(analyst).toBeDefined()
    expect(analyst?.description).toContain('Business Analyst')
  })
})

describe('getAgentTools', () => {
  test('returns correct tools for dev agent', () => {
    const tools = getAgentTools('dev')
    expect(tools).toContain('Write')
    expect(tools).toContain('Edit')
    expect(tools).toContain('Bash')
    expect(tools).toContain('Skill')
    expect(tools).toContain('Read')
    expect(tools).toContain('Glob')
    expect(tools).toContain('Grep')
  })

  test('returns correct tools for analyst agent', () => {
    const tools = getAgentTools('analyst')
    expect(tools).toContain('WebSearch')
    expect(tools).toContain('WebFetch')
    expect(tools).toContain('Read')
    expect(tools).toContain('Skill')
    expect(tools).not.toContain('Write')
    expect(tools).not.toContain('Bash')
  })

  test('throws INVALID_AGENT_NAME for invalid agent', () => {
    expect(() => getAgentTools('invalid')).toThrow(OrchestratorError)
    try {
      getAgentTools('invalid')
    } catch (error) {
      expect((error as OrchestratorError).code).toBe('INVALID_AGENT_NAME')
    }
  })
})

describe('bmadAgents export', () => {
  test('is same as BMAD_AGENT_DEFINITIONS', () => {
    expect(bmadAgents).toBe(BMAD_AGENT_DEFINITIONS)
  })

  test('has all 8 agents', () => {
    expect(Object.keys(bmadAgents)).toHaveLength(8)
    expect(bmadAgents.analyst).toBeDefined()
    expect(bmadAgents.architect).toBeDefined()
    expect(bmadAgents.pm).toBeDefined()
    expect(bmadAgents.dev).toBeDefined()
    expect(bmadAgents.sm).toBeDefined()
    expect(bmadAgents['ux-designer']).toBeDefined()
    expect(bmadAgents.tea).toBeDefined()
    expect(bmadAgents['tech-writer']).toBeDefined()
  })
})

describe('Agent tools are role-appropriate', () => {
  test('analyst has research tools but no Write/Bash', () => {
    const tools = getAgentTools('analyst')
    expect(tools).toContain('WebSearch')
    expect(tools).toContain('WebFetch')
    expect(tools).toContain('Read')
    expect(tools).not.toContain('Write')
    expect(tools).not.toContain('Edit')
    expect(tools).not.toContain('Bash')
  })

  test('architect has research tools but no Write/Bash', () => {
    const tools = getAgentTools('architect')
    expect(tools).toContain('WebSearch')
    expect(tools).toContain('WebFetch')
    expect(tools).toContain('Read')
    expect(tools).not.toContain('Write')
    expect(tools).not.toContain('Edit')
    expect(tools).not.toContain('Bash')
  })

  test('pm has document tools but no Bash', () => {
    const tools = getAgentTools('pm')
    expect(tools).toContain('Write')
    expect(tools).toContain('Edit')
    expect(tools).toContain('Read')
    expect(tools).not.toContain('Bash')
    expect(tools).not.toContain('WebSearch')
  })

  test('dev has full implementation tools', () => {
    const tools = getAgentTools('dev')
    expect(tools).toContain('Write')
    expect(tools).toContain('Edit')
    expect(tools).toContain('Bash')
    expect(tools).toContain('Read')
    expect(tools).toContain('Skill')
  })

  test('sm has coordination tools but no Bash', () => {
    const tools = getAgentTools('sm')
    expect(tools).toContain('Write')
    expect(tools).toContain('Edit')
    expect(tools).toContain('Read')
    expect(tools).not.toContain('Bash')
    expect(tools).not.toContain('WebSearch')
  })

  test('ux-designer has design and research tools', () => {
    const tools = getAgentTools('ux-designer')
    expect(tools).toContain('WebSearch')
    expect(tools).toContain('WebFetch')
    expect(tools).toContain('Read')
    expect(tools).toContain('Write')
    expect(tools).not.toContain('Bash')
  })

  test('tea has testing tools including Bash', () => {
    const tools = getAgentTools('tea')
    expect(tools).toContain('Write')
    expect(tools).toContain('Edit')
    expect(tools).toContain('Bash')
    expect(tools).toContain('Read')
    expect(tools).not.toContain('WebSearch')
  })

  test('tech-writer has documentation tools but no Bash', () => {
    const tools = getAgentTools('tech-writer')
    expect(tools).toContain('Write')
    expect(tools).toContain('Edit')
    expect(tools).toContain('Read')
    expect(tools).not.toContain('Bash')
    expect(tools).not.toContain('WebSearch')
  })
})

describe('AgentDefinition interface', () => {
  test('all definitions match AgentDefinition interface', () => {
    for (const name of BMAD_AGENT_NAMES) {
      const def: AgentDefinition = getAgentDefinition(name)
      // Type checking ensures interface compliance
      expect(def.name).toBe(name)
      expect(typeof def.description).toBe('string')
      expect(typeof def.promptPath).toBe('string')
      expect(Array.isArray(def.tools)).toBe(true)
      expect(['default', 'sonnet', 'opus', 'haiku']).toContain(def.model)
    }
  })
})
