# Story 6.3: BMAD Skills Compatibility Validation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **developer**,
I want **to validate that BMAD Skills work correctly with the SDK**,
So that **I know existing workflows will function after migration**.

## Acceptance Criteria

1. **Given** basic SDK query from Story 6.2 **When** query options are configured **Then** `settingSources: ['project']` is included to load CLAUDE.md and skills

2. **Given** query options are configured **When** executing a query **Then** `cwd: process.cwd()` is included for correct project context

3. **Given** query options are configured **When** Skills are needed **Then** `'Skill'` is included in `allowedTools` array

4. **Given** the SDK is configured for Skills **When** invoking a BMAD skill (e.g., a research workflow) **Then** the skill executes successfully via SDK

5. **Given** a skill is invoked **When** the skill produces output **Then** skill output is captured in streaming messages

6. **Given** a skill executes successfully **When** logging is enabled **Then** `log.info()` confirms skill was invoked successfully

7. **Given** the test suite **When** all tests pass **Then** at least one workflow skill AND one agent skill are tested

## Tasks / Subtasks

- [x] Task 1: Create skills configuration module (AC: #1, #2, #3)
  - [x] Create `src/sdk/skills.ts` file
  - [x] Define `BmadSkillsConfig` interface for skills options
  - [x] Create `getSkillsOptions()` function that returns SDK options for BMAD skills
  - [x] Ensure `settingSources: ['project']` is included
  - [x] Ensure `cwd: process.cwd()` is included
  - [x] Ensure `'Skill'` is in `allowedTools` array
  - [x] Export `BMAD_SKILLS_OPTIONS` constant with default configuration

- [x] Task 2: Create skill execution function (AC: #4, #5, #6)
  - [x] Create `executeSkill(skillPath: string, options?: Partial<SDKQueryOptions>)` function
  - [x] Build prompt that invokes the skill using `/skillPath` format
  - [x] Use `executeQuery()` from `@/sdk/query` for execution
  - [x] Capture all streaming messages during skill execution
  - [x] Log skill invocation start with `log.info()`
  - [x] Log skill completion with `log.info()` on success

- [x] Task 3: Add skill output detection (AC: #5)
  - [x] Create `isSkillMessage()` type guard to identify Skill tool use
  - [x] Add `SDKSkillToolUse` interface for skill tool call messages
  - [x] Detect `tool_use` content blocks with `name: 'Skill'`
  - [x] Extract skill invocation details from tool input

- [x] Task 4: Implement skill result parsing (AC: #5)
  - [x] Capture skill output from assistant messages following tool use
  - [x] Create `SkillExecutionResult` interface for structured results
  - [x] Include: skillPath, success, output, metrics, messages
  - [x] Add error handling for failed skill invocations

- [x] Task 5: Add workflow skill validation test (AC: #7)
  - [x] Create `__tests__/sdk/skills.test.ts`
  - [x] Create mock that simulates a workflow skill response
  - [x] Test `executeSkill('/bmad:bmm:workflows:research')` mock execution
  - [x] Verify settingSources, cwd, and allowedTools are correct
  - [x] Verify streaming messages are captured
  - [x] Verify skill output is extracted

- [x] Task 6: Add agent skill validation test (AC: #7)
  - [x] Create mock that simulates an agent skill response
  - [x] Test `executeSkill('/bmad:bmm:agents:analyst')` mock execution
  - [x] Verify agent invocation format is correct
  - [x] Verify agent response is captured

- [x] Task 7: Add integration tests for options (AC: #1, #2, #3)
  - [x] Test `getSkillsOptions()` returns correct settingSources
  - [x] Test `getSkillsOptions()` returns correct cwd
  - [x] Test `getSkillsOptions()` includes 'Skill' in allowedTools
  - [x] Test options merge correctly with executeQuery defaults

- [x] Task 8: Verification (All ACs)
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify no `as` type casting used (except documented SDK boundary)
  - [x] Verify no `!` non-null assertions used
  - [x] Verify all imports use `@/` path alias
  - [x] Review log.info() calls for skill invocation/completion

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const skillInput = (message as SDKSkillMessage).input

// GOOD - Use type guard
if (isSkillToolUse(contentBlock)) {
  const skillInput = contentBlock.input
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const skillPath = result.skillPath!

// GOOD
const skillPath = result.skillPath ?? ''
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { executeQuery } from '@/sdk/query'
import { SDKQueryOptions, isAssistantMessage } from '@/sdk/types'

// BAD
import { log } from '../logger'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('SDK_QUERY_FAILED', 'Skill invocation failed', { skillPath })
```

6. **Always use the leveled logger:**
```typescript
log.info(`Skill invoked: ${skillPath}`)
log.debug(`Skill output: ${output.slice(0, 100)}...`, verbose)
```

### Architecture Requirements

**From architecture.md - SDK Module:**

```
src/sdk/
├── types.ts     # SDK-specific types (Story 6.1 - DONE)
├── query.ts     # Basic query execution (Story 6.2 - DONE)
├── skills.ts    # NEW - BMAD skills configuration and execution
```

**File naming:** kebab-case (e.g., `skills.ts`)
**Import pattern:** Use `@/sdk/` for cross-module imports

### SDK Skills Configuration

**From epics.md Story 6.3 Acceptance Criteria:**

The SDK must be configured to enable BMAD Skills:

```typescript
const skillsOptions: Partial<SDKQueryOptions> = {
  settingSources: ['project'],  // Load CLAUDE.md and skills
  cwd: process.cwd(),           // Correct project context
  allowedTools: ['Skill'],      // Enable Skill tool
}
```

### BMAD Skill Invocation Pattern

**Skill path formats:**
- Workflow skills: `/bmad:bmm:workflows:<workflow-name>`
- Agent skills: `/bmad:bmm:agents:<agent-name>`

**Example prompt for skill invocation:**
```typescript
const prompt = `/bmad:bmm:workflows:research "topic here"`
// or
const prompt = `/bmad:bmm:agents:analyst`
```

### SDK Message Flow for Skills

When a skill is invoked, the SDK produces:

1. **System init message** - Session start, tools available
2. **Assistant message with tool_use** - Claude calls Skill tool:
```typescript
{
  type: 'assistant',
  message: {
    content: [{
      type: 'tool_use',
      name: 'Skill',
      input: {
        skill: 'bmad:bmm:workflows:research',
        args: 'topic here'
      },
      id: 'toolu_...'
    }]
  }
}
```
3. **User message (tool result)** - Skill output
4. **Assistant message** - Final response incorporating skill output
5. **Result message** - Metrics and completion status

### Type Guards Implementation

**Add to `src/sdk/types.ts` OR create in `src/sdk/skills.ts`:**

```typescript
/**
 * Type guard to check if a content block is a Skill tool use
 */
export function isSkillToolUse(block: SDKContentBlock): block is SDKSkillToolUse {
  return block.type === 'tool_use' && block.name === 'Skill'
}

/**
 * Skill tool use content block
 */
export interface SDKSkillToolUse extends SDKContentBlock {
  type: 'tool_use'
  name: 'Skill'
  input: {
    skill: string
    args?: string
  }
  id: string
}
```

### Previous Story Intelligence

**From Story 6.2 (completed):**

1. **Query execution works:** `executeQuery()` and `executeQueryFull()` are ready to use
2. **Streaming works:** `for await...of` pattern validated with message type detection
3. **Type guards exist:** `isSystemMessage`, `isResultMessage`, `isAssistantMessage`
4. **Metrics capture:** Session ID, cost, tokens, duration all captured
5. **Verbose logging:** `log.debug()` pattern established

**From Story 6.2 code:**
```typescript
import { executeQuery, executeQueryFull } from '@/sdk/query'
import { isAssistantMessage, isResultMessage } from '@/sdk/types'
```

**Test pattern established:**
- Mock SDK with `mock.module('@anthropic-ai/claude-agent-sdk', ...)`
- Use async generators for mock responses
- Test streaming message capture

### Implementation Reference

**Create `src/sdk/skills.ts`:**

```typescript
/**
 * BMAD Skills Configuration and Execution
 *
 * Provides configuration and execution for BMAD skills via the SDK.
 * Enables workflow and agent skills to be invoked programmatically.
 */

import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeQuery, type QueryResult } from '@/sdk/query'
import {
  type SDKQueryOptions,
  type SDKMessage,
  type SDKContentBlock,
  type ExecutionMetrics,
  isAssistantMessage,
  isResultMessage,
} from '@/sdk/types'

/**
 * Skill tool use content block
 */
export interface SDKSkillToolUse {
  type: 'tool_use'
  name: 'Skill'
  input: {
    skill: string
    args?: string
  }
  id: string
}

/**
 * Type guard to check if a content block is a Skill tool use
 */
export function isSkillToolUse(block: SDKContentBlock): block is SDKSkillToolUse {
  return block.type === 'tool_use' && block.name === 'Skill'
}

/**
 * Result of a skill execution
 */
export interface SkillExecutionResult {
  /** The skill path that was invoked */
  skillPath: string
  /** Whether the skill executed successfully */
  success: boolean
  /** Skill output (from assistant messages after tool use) */
  output: string
  /** All messages from the execution */
  messages: SDKMessage[]
  /** Execution metrics */
  metrics: ExecutionMetrics
  /** Session ID */
  sessionId: string
}

/**
 * Default SDK options for BMAD skills execution
 */
export const BMAD_SKILLS_OPTIONS: Partial<SDKQueryOptions> = {
  settingSources: ['project'],
  cwd: process.cwd(),
  allowedTools: ['Skill'],
  includePartialMessages: true,
}

/**
 * Get SDK options configured for BMAD skills
 *
 * @param overrides - Options to merge with defaults
 * @returns Complete SDK options for skills execution
 */
export function getSkillsOptions(
  overrides?: Partial<SDKQueryOptions>
): Partial<SDKQueryOptions> {
  const baseOptions = { ...BMAD_SKILLS_OPTIONS }

  if (overrides) {
    // Merge allowedTools arrays if both present
    if (overrides.allowedTools && baseOptions.allowedTools) {
      const combined = new Set([
        ...baseOptions.allowedTools,
        ...overrides.allowedTools,
      ])
      baseOptions.allowedTools = [...combined]
    }

    return { ...baseOptions, ...overrides }
  }

  return baseOptions
}

/**
 * Execute a BMAD skill via the SDK
 *
 * @param skillPath - The skill path (e.g., '/bmad:bmm:workflows:research')
 * @param args - Optional arguments to pass to the skill
 * @param options - Additional SDK options
 * @returns SkillExecutionResult with output and metrics
 *
 * @example
 * ```typescript
 * const result = await executeSkill('/bmad:bmm:workflows:research', 'market analysis')
 * console.log(result.output)
 * ```
 */
export async function executeSkill(
  skillPath: string,
  args?: string,
  options?: Partial<SDKQueryOptions>
): Promise<SkillExecutionResult> {
  const verbose = options?.verbose ?? false

  // Build the prompt to invoke the skill
  const prompt = args ? `${skillPath} ${args}` : skillPath

  log.info(`Invoking BMAD skill: ${skillPath}`)
  log.debug(`Skill prompt: ${prompt}`, verbose)

  const mergedOptions = getSkillsOptions(options)

  const messages: SDKMessage[] = []
  let sessionId = ''
  let metrics: ExecutionMetrics = {
    sessionId: '',
    startTime: new Date(),
    toolCalls: [],
    errors: [],
    totalCostUsd: 0,
    tokenUsage: { input: 0, output: 0 },
  }
  let output = ''
  let skillInvoked = false

  try {
    const generator = executeQuery(prompt, mergedOptions)
    let result: IteratorResult<SDKMessage, QueryResult>

    do {
      result = await generator.next()

      if (!result.done) {
        const message = result.value
        messages.push(message)

        // Detect skill tool use in assistant messages
        if (isAssistantMessage(message)) {
          for (const block of message.message.content) {
            if (isSkillToolUse(block)) {
              skillInvoked = true
              log.debug(`Skill tool use detected: ${block.input.skill}`, verbose)
            } else if (block.type === 'text' && block.text) {
              // Capture text output from assistant
              output += block.text
            }
          }
        }
      }
    } while (!result.done)

    // Extract final values from query result
    sessionId = result.value.sessionId
    metrics = result.value.metrics

    log.info(`BMAD skill completed: ${skillPath}`)

    return {
      skillPath,
      success: true,
      output: output.trim(),
      messages,
      metrics,
      sessionId,
    }
  } catch (error) {
    if (error instanceof OrchestratorError) {
      log.error(`Skill execution failed: ${error.message}`)
      throw error
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error(`Skill execution failed: ${errorMessage}`)
    throw new OrchestratorError('SDK_QUERY_FAILED', `Skill execution failed: ${errorMessage}`, {
      skillPath,
      args,
    })
  }
}

/**
 * Validate that BMAD skills can be invoked via SDK
 *
 * This function is used for integration testing to verify
 * skills compatibility with the SDK.
 *
 * @param skillPath - The skill to validate
 * @param options - SDK options
 * @returns True if skill can be invoked
 */
export async function validateSkillCompatibility(
  skillPath: string,
  options?: Partial<SDKQueryOptions>
): Promise<boolean> {
  try {
    const result = await executeSkill(skillPath, undefined, {
      ...options,
      maxTurns: 1, // Limit turns for validation
    })

    return result.success
  } catch {
    return false
  }
}
```

### Testing Strategy

**Unit Tests (`__tests__/sdk/skills.test.ts`):**

```typescript
import { describe, test, expect, mock, beforeEach, afterEach } from 'bun:test'
import {
  getSkillsOptions,
  executeSkill,
  isSkillToolUse,
  BMAD_SKILLS_OPTIONS,
  type SDKSkillToolUse,
} from '@/sdk/skills'

// Mock the query module
const mockExecuteQuery = mock(() => {
  return (async function* () {
    yield {
      type: 'system',
      subtype: 'init',
      session_id: 'skill-test-session',
      cwd: '/test',
      model: 'claude-sonnet-4-20250514',
      permissionMode: 'default',
      tools: ['Skill'],
    }
    yield {
      type: 'assistant',
      message: {
        content: [
          {
            type: 'tool_use',
            name: 'Skill',
            input: { skill: 'bmad:bmm:workflows:research', args: 'test topic' },
            id: 'toolu_skill_1',
          },
        ],
      },
    }
    yield {
      type: 'assistant',
      message: {
        content: [
          { type: 'text', text: 'Research completed successfully.' },
        ],
      },
    }
    yield {
      type: 'result',
      subtype: 'success',
      is_error: false,
      total_cost_usd: 0.002,
      usage: { input_tokens: 100, output_tokens: 50 },
      duration_ms: 2000,
      num_turns: 2,
    }
    // Return the QueryResult
    return {
      messages: [],
      sessionId: 'skill-test-session',
      metrics: {
        sessionId: 'skill-test-session',
        startTime: new Date(),
        toolCalls: [],
        errors: [],
        totalCostUsd: 0.002,
        tokenUsage: { input: 100, output: 50 },
      },
    }
  })()
})

mock.module('@/sdk/query', () => ({
  executeQuery: mockExecuteQuery,
}))

describe('BMAD Skills Configuration', () => {
  describe('BMAD_SKILLS_OPTIONS', () => {
    test('includes settingSources with project', () => {
      expect(BMAD_SKILLS_OPTIONS.settingSources).toContain('project')
    })

    test('includes cwd', () => {
      expect(BMAD_SKILLS_OPTIONS.cwd).toBe(process.cwd())
    })

    test('includes Skill in allowedTools', () => {
      expect(BMAD_SKILLS_OPTIONS.allowedTools).toContain('Skill')
    })

    test('enables partial messages', () => {
      expect(BMAD_SKILLS_OPTIONS.includePartialMessages).toBe(true)
    })
  })

  describe('getSkillsOptions', () => {
    test('returns base options when no overrides', () => {
      const options = getSkillsOptions()

      expect(options.settingSources).toContain('project')
      expect(options.cwd).toBe(process.cwd())
      expect(options.allowedTools).toContain('Skill')
    })

    test('merges allowedTools arrays', () => {
      const options = getSkillsOptions({ allowedTools: ['Read', 'Write'] })

      expect(options.allowedTools).toContain('Skill')
      expect(options.allowedTools).toContain('Read')
      expect(options.allowedTools).toContain('Write')
    })

    test('overrides other options', () => {
      const options = getSkillsOptions({ maxTurns: 5, verbose: true })

      expect(options.maxTurns).toBe(5)
      expect(options.verbose).toBe(true)
    })
  })
})

describe('isSkillToolUse', () => {
  test('returns true for Skill tool use', () => {
    const block: SDKSkillToolUse = {
      type: 'tool_use',
      name: 'Skill',
      input: { skill: 'bmad:bmm:agents:analyst' },
      id: 'toolu_1',
    }

    expect(isSkillToolUse(block)).toBe(true)
  })

  test('returns false for other tool use', () => {
    const block = {
      type: 'tool_use',
      name: 'Read',
      input: { file_path: '/test.ts' },
      id: 'toolu_2',
    }

    expect(isSkillToolUse(block)).toBe(false)
  })

  test('returns false for text block', () => {
    const block = { type: 'text', text: 'Hello' }

    expect(isSkillToolUse(block)).toBe(false)
  })
})

describe('executeSkill', () => {
  beforeEach(() => {
    mockExecuteQuery.mockClear()
  })

  test('invokes workflow skill successfully', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research', 'test topic')

    expect(result.success).toBe(true)
    expect(result.skillPath).toBe('/bmad:bmm:workflows:research')
    expect(result.sessionId).toBe('skill-test-session')
  })

  test('invokes agent skill successfully', async () => {
    const result = await executeSkill('/bmad:bmm:agents:analyst')

    expect(result.success).toBe(true)
    expect(result.skillPath).toBe('/bmad:bmm:agents:analyst')
  })

  test('captures skill output from assistant messages', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(result.output).toContain('Research completed')
  })

  test('captures metrics from execution', async () => {
    const result = await executeSkill('/bmad:bmm:workflows:research')

    expect(result.metrics.totalCostUsd).toBeGreaterThan(0)
    expect(result.metrics.tokenUsage.input).toBeGreaterThan(0)
    expect(result.metrics.tokenUsage.output).toBeGreaterThan(0)
  })

  test('uses getSkillsOptions for configuration', async () => {
    await executeSkill('/bmad:bmm:workflows:research', undefined, { verbose: true })

    expect(mockExecuteQuery).toHaveBeenCalled()
    // Verify the options include skill configuration
    const call = mockExecuteQuery.mock.calls[0]
    expect(call).toBeDefined()
  })
})
```

### Verification Checklist

Before marking complete, verify:

1. [ ] `src/sdk/skills.ts` created with `getSkillsOptions()` function
2. [ ] `BMAD_SKILLS_OPTIONS` constant exported with correct configuration
3. [ ] `settingSources: ['project']` included in default options
4. [ ] `cwd: process.cwd()` included in default options
5. [ ] `'Skill'` included in `allowedTools` array
6. [ ] `executeSkill()` function invokes skills via SDK
7. [ ] Skill output captured from streaming messages
8. [ ] `log.info()` logs skill invocation and completion
9. [ ] `isSkillToolUse()` type guard created
10. [ ] `bun run typecheck` passes with no errors
11. [ ] `bun test` passes all tests
12. [ ] No `as` type casting used (except documented SDK boundary)
13. [ ] No `!` non-null assertions used
14. [ ] All imports use `@/` path alias for cross-module
15. [ ] Tests cover both workflow AND agent skill invocation

### Functional Requirements Coverage

This story implements:
- **Epic 6 Story 6.3:** BMAD Skills Compatibility Validation
- **Foundation for:** Story 7.1 (SDK Orchestrator), Story 8.1-8.3 (Workflow Migration)

**Key validation:**
- BMAD workflow skills work via SDK
- BMAD agent skills work via SDK
- Skills output is capturable in streaming messages

### Project Structure Notes

**Files to create:**
- `src/sdk/skills.ts` - Skills configuration and execution

**Files to modify:**
- None required (may optionally add types to `src/sdk/types.ts`)

**Test files to create:**
- `__tests__/sdk/skills.test.ts` - Unit and integration tests

**Alignment with project structure:**
- Follows established feature-based pattern in `src/sdk/`
- Tests mirror src structure in `__tests__/sdk/`
- Uses `@/` path alias for imports

### References

- [Source: epics.md#Story 6.3: BMAD Skills Compatibility Validation]
- [Source: architecture.md#Implementation Patterns]
- [Source: project-context.md#TypeScript Rules]
- [Source: 6-2-basic-sdk-query-with-streaming.md#SDK Technical Specifications]
- [Source: src/sdk/query.ts - executeQuery implementation]
- [Source: src/sdk/types.ts - Type guards and interfaces]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

### Completion Notes List

- Task 1-4: Created `src/sdk/skills.ts` with:
  - `BMAD_SKILLS_OPTIONS` constant: settingSources: ['project'], cwd: process.cwd(), allowedTools: ['Skill']
  - `getSkillsOptions()` function with smart allowedTools array merging
  - `isSkillToolUse()` type guard for detecting Skill tool use in messages
  - `SDKSkillToolUse` interface for skill tool call content blocks
  - `SkillExecutionResult` interface for structured results
  - `executeSkill()` function for invoking BMAD skills via SDK
  - `validateSkillCompatibility()` utility for integration testing
  - Proper error handling with OrchestratorError('SDK_QUERY_FAILED')
  - log.info() for skill invocation and completion
  - log.debug() for skill prompt and tool use detection

- Task 5-7: Created `__tests__/sdk/skills.test.ts` with 36 tests:
  - BMAD_SKILLS_OPTIONS constant tests (AC #1, #2, #3)
  - getSkillsOptions tests for merging behavior
  - isSkillToolUse type guard tests
  - executeSkill workflow skill tests (AC #4, #7)
  - executeSkill agent skill tests (AC #7)
  - Skill output capture tests (AC #5)
  - Options handling tests
  - Error handling tests
  - SkillExecutionResult interface tests
  - Integration tests for options flow (AC #1, #2, #3)

- Task 8: Verification passed:
  - `bun run typecheck` - PASS (no errors)
  - `bun test` - PASS (503/503 tests)
  - No `as` type casting (except `as const` for literal types in tests)
  - No `!` non-null assertions
  - All imports use `@/` path alias
  - log.info() calls verified for skill invocation/completion

### File List

- src/sdk/skills.ts (NEW) - BMAD skills configuration and execution module
- __tests__/sdk/skills.test.ts (MODIFIED) - Unit and integration tests for skills module, added validateSkillCompatibility tests, removed type casting, improved error assertions
