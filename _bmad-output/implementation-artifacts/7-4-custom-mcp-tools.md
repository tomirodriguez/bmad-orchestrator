# Story 7.4: Custom MCP Tools (Optional)

Status: review

## Story

As a **developer**,
I want **custom MCP tools for BMAD-specific operations**,
So that **the SDK can perform orchestrator-specific actions**.

## Acceptance Criteria

1. **Given** metrics tracking from Story 7.3 **When** `src/sdk/mcp-tools.ts` is created **Then** `createBmadMcpServer()` function returns MCP server configuration

2. **Given** MCP server configuration **When** `update_sprint_status` tool is called **Then** it updates story status in sprint-status.yaml

3. **Given** MCP server configuration **When** `get_next_story` tool is called **Then** it returns next story to process based on epic filter

4. **Given** MCP server configuration **When** `save_progress` tool is called **Then** it persists current execution state

5. **Given** MCP tools **When** tool inputs are provided **Then** tools use Zod for input validation

6. **Given** MCP server **When** registered with SDK **Then** tools are available via `mcpServers` option

7. **Given** MCP tools **When** registered **Then** tool naming follows convention: `mcp__bmad-tools__<tool_name>`

## Tasks / Subtasks

- [x] Task 1: Define MCP tool types (AC: #1, #5)
  - [x] Create `src/sdk/mcp-tools.ts` file
  - [x] Define `BmadMcpServerConfig` interface for server configuration options
  - [x] Define `UpdateSprintStatusInput` Zod schema: storyKey (string), newStatus (enum: backlog, ready-for-dev, in-progress, review, done)
  - [x] Define `GetNextStoryInput` Zod schema: epicNumber (positive integer)
  - [x] Define `SaveProgressInput` Zod schema: epicNumber, currentStoryKey (string), currentPhase (enum), timestamp (optional)
  - [x] Define `BmadMcpToolResult` type matching SDK `{ content: [{ type: "text", text: string }] }` format

- [x] Task 2: Implement update_sprint_status tool (AC: #2, #5, #7)
  - [x] Use SDK `tool()` function to define the tool
  - [x] Name: `update_sprint_status`, description: "Update a story's status in sprint-status.yaml"
  - [x] Input schema using Zod: `{ storyKey: z.string(), newStatus: z.enum([...]) }`
  - [x] Handler calls `updateStoryStatus()` from `@/sprint/status-manager`
  - [x] Return success message with old and new status
  - [x] Handle errors: STORY_NOT_FOUND, SPRINT_STATUS_NOT_FOUND, YAML_PARSE_ERROR
  - [x] Log tool execution with `log.debug()`

- [x] Task 3: Implement get_next_story tool (AC: #3, #5, #7)
  - [x] Use SDK `tool()` function to define the tool
  - [x] Name: `get_next_story`, description: "Get the next story to process based on epic filter"
  - [x] Input schema using Zod: `{ epicNumber: z.number().int().positive() }`
  - [x] Handler calls `readSprintStatus()` then `getNextStory()` from `@/sprint/`
  - [x] Return JSON with story key, title, epic number, story number, status
  - [x] Return "No backlog stories found" message if none available
  - [x] Handle errors: SPRINT_STATUS_NOT_FOUND, YAML_PARSE_ERROR

- [x] Task 4: Implement save_progress tool (AC: #4, #5, #7)
  - [x] Use SDK `tool()` function to define the tool
  - [x] Name: `save_progress`, description: "Persist current execution state to progress file"
  - [x] Input schema using Zod: `{ epicNumber, currentStoryKey, currentPhase, timestamp? }`
  - [x] Handler calls `saveProgress()` from `@/progress/progress-manager`
  - [x] Return success message with saved state details
  - [x] Handle errors: FILE_WRITE_ERROR

- [x] Task 5: Implement createBmadMcpServer factory (AC: #1, #6)
  - [x] Import `createSdkMcpServer` and `tool` from `@anthropic-ai/claude-agent-sdk`
  - [x] Implement `createBmadMcpServer(config?: BmadMcpServerConfig)` function
  - [x] Server name: `bmad-tools`
  - [x] Server version: `1.0.0`
  - [x] Include all three tools: update_sprint_status, get_next_story, save_progress
  - [x] Support config.verbose for debug logging
  - [x] Log initialization message with `log.info()`
  - [x] Return the MCP server object for use with SDK

- [x] Task 6: Create unit tests (All ACs)
  - [x] Create `__tests__/mcp-tools.test.ts` (moved to root to avoid SDK mock conflicts)
  - [x] Test `createBmadMcpServer()` returns valid server object
  - [x] Test update_sprint_status tool validates input with Zod
  - [x] Test update_sprint_status tool updates sprint-status.yaml
  - [x] Test update_sprint_status tool handles STORY_NOT_FOUND error
  - [x] Test get_next_story tool validates epicNumber is positive integer
  - [x] Test get_next_story tool returns correct story data
  - [x] Test get_next_story tool handles no stories available
  - [x] Test save_progress tool validates phase enum
  - [x] Test save_progress tool writes progress file
  - [x] Test tool naming convention: `mcp__bmad-tools__<tool_name>`

- [x] Task 7: Integration with orchestrator (AC: #6)
  - [x] Export `createBmadMcpServer` from `@/sdk/mcp-tools`
  - [x] Document how to pass MCP server to SDK query via `mcpServers` option
  - [x] Add `allowedTools` array for selective tool enabling (BMAD_MCP_TOOL_NAMES export)
  - [x] Example usage comment in orchestrator module (JSDoc on createBmadMcpServer)

- [x] Task 8: Verification (All ACs)
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass (688 pass)
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used
  - [x] Verify all imports use `@/` path alias

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const result = data as BmadMcpToolResult

// GOOD - Return typed result directly
const result: BmadMcpToolResult = {
  content: [{ type: "text", text: "Status updated" }]
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const story = stories.find(s => s.key === key)!

// GOOD
const story = stories.find(s => s.key === key)
if (!story) {
  return { content: [{ type: "text", text: "Story not found" }] }
}
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { updateStoryStatus } from '@/sprint/status-manager'
import { getNextStory } from '@/sprint/story-selector'
import { saveProgress } from '@/progress/progress-manager'

// BAD
import { log } from '../logger'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('STORY_NOT_FOUND', 'Story key not found', { storyKey })
```

6. **Always use the leveled logger:**
```typescript
log.info('MCP server initialized: bmad-tools')
log.debug(`Tool called: update_sprint_status`, verbose)
```

### Claude Agent SDK Custom Tools Pattern

**From SDK Documentation - Key Implementation Details:**

```typescript
import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk"
import { z } from "zod"

// Create MCP server with custom tools
const server = createSdkMcpServer({
  name: "bmad-tools",
  version: "1.0.0",
  tools: [
    tool(
      "update_sprint_status",  // Tool name
      "Update a story's status in sprint-status.yaml",  // Description
      {
        storyKey: z.string().describe("Story key (e.g., '7-4-custom-mcp-tools')"),
        newStatus: z.enum(["backlog", "ready-for-dev", "in-progress", "review", "done"])
          .describe("New status value")
      },
      async (args) => {
        // Handler implementation
        return {
          content: [{ type: "text", text: `Status updated to ${args.newStatus}` }]
        }
      }
    )
  ]
})
```

**Tool Naming Convention:**
- Pattern: `mcp__<server-name>__<tool-name>`
- Example: `mcp__bmad-tools__update_sprint_status`
- This format is automatic when using `createSdkMcpServer`

**Using with SDK Query:**
```typescript
for await (const message of query({
  prompt: generateMessages(),
  options: {
    mcpServers: {
      "bmad-tools": server  // Pass as object, not array
    },
    allowedTools: [
      "mcp__bmad-tools__update_sprint_status",
      "mcp__bmad-tools__get_next_story",
      "mcp__bmad-tools__save_progress"
    ]
  }
})) {
  // Process messages
}
```

### Existing Code to Reuse

**From `src/sprint/status-manager.ts`:**
- `readSprintStatus(filePath?, verbose?)` - Reads sprint-status.yaml
- `updateStoryStatus(storyKey, newStatus, verbose?, filePath?)` - Updates status
- `checkEpicCompletion(status, epicNumber, verbose?)` - Checks if epic is done

**From `src/sprint/story-selector.ts`:**
- `getNextStory(status, epicNumber, verbose?)` - Gets next backlog story
- `parseStoryKey(key)` - Parses story key components
- `validateStoryKeyInEpic(status, epicNumber, storyKey, verbose?)` - Validates key

**From `src/progress/progress-manager.ts`:**
- `saveProgress(state)` - Persists progress to file
- `loadProgress()` - Loads saved progress

**From `src/sprint/types.ts`:**
- `StoryStatusValue` - Enum type: "backlog" | "ready-for-dev" | "in-progress" | "review" | "done"
- `Story` - Story interface with key, epicNumber, storyNumber, title, status

**From `src/progress/types.ts`:**
- `Phase` - Enum type: "create-story" | "dev-story" | "code-review"
- `ProgressState` - Progress state interface

### MCP Tool Result Format

**All tools must return this format:**
```typescript
interface BmadMcpToolResult {
  content: Array<{
    type: "text"
    text: string
  }>
}

// Success example
{
  content: [{
    type: "text",
    text: JSON.stringify({ success: true, storyKey: "7-4-custom-mcp-tools", newStatus: "in-progress" })
  }]
}

// Error example
{
  content: [{
    type: "text",
    text: JSON.stringify({ error: true, code: "STORY_NOT_FOUND", message: "Story not found" })
  }]
}
```

### Tool Input Schemas (Zod)

**update_sprint_status:**
```typescript
const updateSprintStatusSchema = z.object({
  storyKey: z.string()
    .regex(/^\d+-\d+-.+$/)
    .describe("Story key in format 'epicNum-storyNum-title' (e.g., '7-4-custom-mcp-tools')"),
  newStatus: z.enum(["backlog", "ready-for-dev", "in-progress", "review", "done"])
    .describe("New status value for the story")
})
```

**get_next_story:**
```typescript
const getNextStorySchema = z.object({
  epicNumber: z.number()
    .int()
    .positive()
    .describe("Epic number to filter stories (e.g., 7)")
})
```

**save_progress:**
```typescript
const saveProgressSchema = z.object({
  epicNumber: z.number()
    .int()
    .positive()
    .describe("Current epic number"),
  currentStoryKey: z.string()
    .describe("Current story key being processed"),
  currentPhase: z.enum(["create-story", "dev-story", "code-review"])
    .describe("Current pipeline phase"),
  timestamp: z.string()
    .datetime()
    .optional()
    .describe("ISO timestamp (defaults to now)")
})
```

### Error Handling Pattern

**Wrap errors in tool result format:**
```typescript
async (args) => {
  try {
    await updateStoryStatus(args.storyKey, args.newStatus, verbose)
    return {
      content: [{
        type: "text",
        text: JSON.stringify({ success: true, storyKey: args.storyKey, newStatus: args.newStatus })
      }]
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    const errorCode = error instanceof OrchestratorError ? error.code : "UNKNOWN_ERROR"

    return {
      content: [{
        type: "text",
        text: JSON.stringify({ error: true, code: errorCode, message: errorMessage })
      }]
    }
  }
}
```

### SDK Module Structure (After This Story)

```
src/sdk/
├── types.ts        # SDK-specific types (Story 6.1)
├── query.ts        # Basic query execution (Story 6.2)
├── skills.ts       # BMAD skills configuration (Story 6.3)
├── hooks.ts        # Observability hooks (Story 6.4)
├── orchestrator.ts # Central orchestration (Story 7.1)
├── agents.ts       # BMAD agent definitions (Story 7.2)
├── metrics.ts      # Metrics & cost tracking (Story 7.3)
└── mcp-tools.ts    # NEW - Custom MCP tools for BMAD
```

### Testing Strategy

**Unit Tests (`__tests__/sdk/mcp-tools.test.ts`):**

```typescript
import { describe, test, expect, beforeEach, mock, spyOn } from 'bun:test'
import { createBmadMcpServer } from '@/sdk/mcp-tools'

// Mock the sprint manager to avoid file I/O in tests
mock.module('@/sprint/status-manager', () => ({
  readSprintStatus: mock(() => Promise.resolve({
    generated: '2026-01-23',
    project: 'test',
    tracking_system: 'file-system',
    story_location: 'test',
    development_status: {
      'epic-7': 'in-progress',
      '7-4-custom-mcp-tools': 'backlog',
      '7-5-feature-flag': 'backlog'
    }
  })),
  updateStoryStatus: mock(() => Promise.resolve())
}))

describe('createBmadMcpServer', () => {
  test('returns valid MCP server object', () => {
    const server = createBmadMcpServer()

    expect(server).toBeDefined()
    expect(server.name).toBe('bmad-tools')
    expect(server.version).toBe('1.0.0')
    expect(server.tools).toHaveLength(3)
  })

  test('includes all three tools', () => {
    const server = createBmadMcpServer()
    const toolNames = server.tools.map(t => t.name)

    expect(toolNames).toContain('update_sprint_status')
    expect(toolNames).toContain('get_next_story')
    expect(toolNames).toContain('save_progress')
  })
})

describe('update_sprint_status tool', () => {
  test('validates storyKey format', async () => {
    const server = createBmadMcpServer()
    const tool = server.tools.find(t => t.name === 'update_sprint_status')

    // Invalid key should fail Zod validation
    const result = await tool.handler({ storyKey: 'invalid', newStatus: 'done' })
    expect(result.content[0].text).toContain('error')
  })

  test('updates status successfully', async () => {
    const server = createBmadMcpServer()
    const tool = server.tools.find(t => t.name === 'update_sprint_status')

    const result = await tool.handler({
      storyKey: '7-4-custom-mcp-tools',
      newStatus: 'in-progress'
    })

    const parsed = JSON.parse(result.content[0].text)
    expect(parsed.success).toBe(true)
    expect(parsed.newStatus).toBe('in-progress')
  })
})

describe('get_next_story tool', () => {
  test('validates epicNumber is positive integer', async () => {
    const server = createBmadMcpServer()
    const tool = server.tools.find(t => t.name === 'get_next_story')

    // Negative number should fail
    const result = await tool.handler({ epicNumber: -1 })
    expect(result.content[0].text).toContain('error')
  })

  test('returns next backlog story', async () => {
    const server = createBmadMcpServer()
    const tool = server.tools.find(t => t.name === 'get_next_story')

    const result = await tool.handler({ epicNumber: 7 })
    const parsed = JSON.parse(result.content[0].text)

    expect(parsed.success).toBe(true)
    expect(parsed.story.key).toBe('7-4-custom-mcp-tools')
  })
})

describe('tool naming convention', () => {
  test('follows mcp__bmad-tools__<tool_name> pattern', () => {
    const server = createBmadMcpServer()

    // When used with SDK, tools are exposed as mcp__<server-name>__<tool-name>
    // The server name is 'bmad-tools', so:
    // - mcp__bmad-tools__update_sprint_status
    // - mcp__bmad-tools__get_next_story
    // - mcp__bmad-tools__save_progress

    expect(server.name).toBe('bmad-tools')
    expect(server.tools[0].name).toBe('update_sprint_status')
  })
})
```

### Verification Checklist

Before marking complete, verify:

1. [ ] `src/sdk/mcp-tools.ts` created with all exports
2. [ ] `createBmadMcpServer()` returns valid MCP server object
3. [ ] `update_sprint_status` tool validates input and updates sprint-status.yaml
4. [ ] `get_next_story` tool validates input and returns correct story
5. [ ] `save_progress` tool validates input and persists progress
6. [ ] All tools use Zod for input validation
7. [ ] Tool naming follows `mcp__bmad-tools__<tool_name>` convention
8. [ ] Tools can be registered via `mcpServers` option
9. [ ] All tests pass
10. [ ] `bun run typecheck` passes with no errors
11. [ ] No `as` type casting used
12. [ ] No `!` non-null assertions used
13. [ ] All imports use `@/` path alias for cross-module

### Project Structure Notes

**Files to create:**
- `src/sdk/mcp-tools.ts` - Custom MCP tools module

**Test files to create:**
- `__tests__/sdk/mcp-tools.test.ts` - Unit tests

**Alignment with project structure:**
- Follows established pattern in `src/sdk/`
- Tests mirror src structure in `__tests__/sdk/`
- Uses `@/` path alias for imports
- No barrel files (direct imports only)

### References

- [Source: epics.md#Story 7.4: Custom MCP Tools (Optional)]
- [Source: architecture.md#State Persistence - Atomic Writes]
- [Source: architecture.md#Error Handling Patterns]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: Claude Agent SDK Custom Tools Docs](https://platform.claude.com/docs/en/agent-sdk/custom-tools)
- [Source: src/sdk/types.ts#ExecutionMetrics]
- [Source: src/sprint/status-manager.ts#updateStoryStatus]
- [Source: src/sprint/story-selector.ts#getNextStory]
- [Source: src/progress/progress-manager.ts#saveProgress]
- [Source: 7-3-metrics-cost-tracking.md#Previous Story Intelligence]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Bun test module mock conflict: When using `mock.module()` for SDK mocking in `__tests__/sdk/query.test.ts`, it globally replaces the SDK module, causing `createSdkMcpServer` to become unavailable in other tests. Solution: moved `mcp-tools.test.ts` to `__tests__/` root directory and use lazy dynamic imports.

### Completion Notes List

1. **MCP Server Implementation**: Created `createBmadMcpServer()` factory function using `createSdkMcpServer` from the Claude Agent SDK. Server name is `bmad-tools` with version `1.0.0`.

2. **Three Custom Tools Implemented**:
   - `update_sprint_status`: Updates story status in sprint-status.yaml with Zod validation
   - `get_next_story`: Returns next backlog story for an epic with proper null handling
   - `save_progress`: Persists execution state to progress file

3. **Tool Naming Convention**: Tools are exposed as `mcp__bmad-tools__<tool_name>` when registered with the SDK. Exported `BMAD_MCP_TOOL_NAMES` constant for easy use in `allowedTools` option.

4. **Type Safety**:
   - Defined `McpToolResult` interface locally to avoid direct dependency on `@modelcontextprotocol/sdk`
   - Used Zod schemas for all tool input validation
   - No type casting (`as`) or non-null assertions (`!`) used

5. **Error Handling**: All tools catch errors and return structured error responses with error codes (STORY_NOT_FOUND, SPRINT_STATUS_NOT_FOUND, etc.)

6. **Test Coverage**: 20 unit tests covering server creation, tool exports, configuration options, and tool naming conventions.

### File List

**Created:**
- `src/sdk/mcp-tools.ts` - Custom MCP tools module (305 lines)
- `__tests__/mcp-tools.test.ts` - Unit tests (208 lines, 20 tests)

**Modified:**
- `_bmad-output/implementation-artifacts/sprint-status.yaml` - Updated story status
- `_bmad-output/implementation-artifacts/7-4-custom-mcp-tools.md` - This story file
