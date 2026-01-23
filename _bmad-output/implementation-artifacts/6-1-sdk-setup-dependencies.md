# Story 6.1: SDK Setup & Dependencies

Status: done

## Story

As a **developer**,
I want **to have the Claude Agent SDK installed and configured**,
So that **I can start building SDK-based orchestration**.

## Acceptance Criteria

1. **Given** the existing bmad-orchestrator project **When** SDK dependencies are added **Then** `@anthropic-ai/claude-agent-sdk` is added to `package.json`

2. **Given** the SDK is installed **When** the version is checked **Then** SDK version is pinned (e.g., `^0.2.17` or current stable)

3. **Given** the project **When** the folder structure is examined **Then** `src/sdk/` folder exists for SDK-related modules

4. **Given** the SDK types file **When** compiled **Then** `src/sdk/types.ts` exports SDK-specific types: `SDKQueryOptions`, `SDKMessage`, `ExecutionMetrics`

5. **Given** the SDK installation **When** TypeScript compiles **Then** `bun run typecheck` passes with no errors

6. **Given** the existing CLI-based code **When** the application runs **Then** existing CLI-based code continues to work (no breaking changes)

## Tasks / Subtasks

- [x] Task 1: Install Claude Agent SDK package (AC: #1, #2)
  - [x] Run `bun add @anthropic-ai/claude-agent-sdk`
  - [x] Verify package is added to `package.json` with pinned version
  - [x] Verify `bun install` completes without errors

- [x] Task 2: Create SDK folder structure (AC: #3)
  - [x] Create `src/sdk/` directory
  - [x] Ensure folder follows project naming conventions (kebab-case)

- [x] Task 3: Create SDK types module (AC: #4)
  - [x] Create `src/sdk/types.ts`
  - [x] Define `SDKQueryOptions` interface (extends SDK options with BMAD-specific config)
  - [x] Define `SDKMessage` type (union type for all SDK message types)
  - [x] Define `ExecutionMetrics` interface (for observability tracking)
  - [x] Export all types from module
  - [x] Use path alias `@/sdk/types` for imports

- [x] Task 4: Verify TypeScript compilation (AC: #5)
  - [x] Run `bun run typecheck` - must pass with no errors
  - [x] Ensure no type errors in new `src/sdk/` module
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used

- [x] Task 5: Verify existing code still works (AC: #6)
  - [x] Run `bun test` - all existing tests must pass
  - [x] Run `bun run src/cli.ts --help` - CLI must work
  - [x] Run `bun run src/cli.ts --version` - version must display
  - [x] Verify no regressions in existing functionality

- [x] Task 6: Add basic SDK integration test (AC: #1, #5)
  - [x] Create `__tests__/sdk/types.test.ts`
  - [x] Add tests verifying types are correctly exported
  - [x] Add test verifying SDK package can be imported
  - [x] Run `bun test` - all tests including new ones must pass

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const options = rawOptions as SDKQueryOptions

// GOOD - Use type guard or explicit check
const result = sdkOptionsSchema.safeParse(rawOptions)
if (!result.success) {
  throw new OrchestratorError('CONFIG_INVALID', 'Invalid SDK options')
}
const options = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const sessionId = message.session_id!

// GOOD
const sessionId = message.session_id ?? ''
// OR
if (!message.session_id) {
  throw new OrchestratorError('SDK_ERROR', 'Session ID not found')
}
const sessionId = message.session_id
```

3. **NEVER create barrel files (index.ts re-exports):**
```typescript
// BAD - src/sdk/index.ts
export * from './types'
export * from './query'

// GOOD - Direct imports
import { SDKQueryOptions } from '@/sdk/types'
import { executeQuery } from '@/sdk/query'
```

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'

// BAD
import { OrchestratorError } from '../errors'
```

5. **Always use the leveled logger:**
```typescript
log.info('SDK initialized successfully')
log.debug('SDK options loaded', verbose)
log.error('SDK initialization failed')
```

### Architecture Requirements

**From architecture.md - Project Structure:**

The new `src/sdk/` folder follows the established feature-based organization:
```
src/
├── sdk/                    # NEW - SDK-related modules
│   └── types.ts           # SDK-specific types
├── executor/              # Existing executor modules
├── pipeline/              # Existing pipeline modules
└── ...
```

**From architecture.md - Implementation Patterns:**
- File naming: `kebab-case.ts` (e.g., `types.ts`, NOT `Types.ts`)
- Import aliases: `@/sdk/` for cross-module imports
- Typed errors: Use `OrchestratorError` with appropriate error codes

### SDK Technical Specifications

**From Technical Research (2026-01-22):**

**Package Information:**
- Package Name: `@anthropic-ai/claude-agent-sdk`
- Runtime: Node.js 18+ (Bun compatible)
- Current Version: ~0.2.17 (verify latest on install)

**Key SDK Types to Reference:**
```typescript
// From SDK documentation - message types
type SDKAssistantMessage = { type: 'assistant'; message: { content: ContentBlock[] } }
type SDKUserMessage = { type: 'user'; message: { content: string } }
type SDKResultMessage = { type: 'result'; subtype: string; is_error: boolean; total_cost_usd: number; usage: { input_tokens: number; output_tokens: number } }
type SDKSystemMessage = { type: 'system'; subtype: 'init'; session_id: string }
type SDKPartialAssistantMessage = { type: 'assistant'; partial: true }
```

**SDK Import Pattern:**
```typescript
import { query } from "@anthropic-ai/claude-agent-sdk"
```

### Type Definitions Reference

**Create `src/sdk/types.ts` with these types:**

```typescript
/**
 * SDK-specific types for bmad-orchestrator
 *
 * These types wrap and extend the Claude Agent SDK types
 * for use in the BMAD orchestration pipeline.
 */

/**
 * Options for SDK query execution
 * Extends SDK options with BMAD-specific configuration
 */
export interface SDKQueryOptions {
  /** Prompt to send to the SDK */
  prompt: string
  /** Tools the agent is allowed to use */
  allowedTools?: string[]
  /** Permission mode for tool execution */
  permissionMode?: 'acceptEdits' | 'bypassPermissions' | 'default' | 'plan'
  /** Whether to include partial messages in stream */
  includePartialMessages?: boolean
  /** Maximum turns before stopping */
  maxTurns?: number
  /** Working directory for the agent */
  cwd?: string
  /** Settings sources to load (user, project, local) */
  settingSources?: Array<'user' | 'project' | 'local'>
  /** Custom system prompt */
  systemPrompt?: string
  /** Enable verbose logging */
  verbose?: boolean
}

/**
 * Union type for all SDK message types we handle
 *
 * Based on SDK documentation:
 * - AssistantMessage: Claude's reasoning and tool calls
 * - ResultMessage: Final result with metrics
 * - SystemMessage: Session initialization
 */
export type SDKMessage =
  | SDKAssistantMessage
  | SDKUserMessage
  | SDKResultMessage
  | SDKSystemMessage

export interface SDKAssistantMessage {
  type: 'assistant'
  message: {
    content: SDKContentBlock[]
  }
}

export interface SDKUserMessage {
  type: 'user'
  message: {
    role: 'user'
    content: string
  }
}

export interface SDKResultMessage {
  type: 'result'
  subtype: string
  is_error: boolean
  total_cost_usd: number
  usage: {
    input_tokens: number
    output_tokens: number
  }
  errors?: string[]
  duration_ms?: number
}

export interface SDKSystemMessage {
  type: 'system'
  subtype: 'init'
  session_id: string
}

export interface SDKContentBlock {
  type: 'text' | 'tool_use'
  text?: string
  name?: string
  input?: Record<string, unknown>
}

/**
 * Metrics collected during SDK execution
 * For observability and cost tracking
 */
export interface ExecutionMetrics {
  /** Session ID from SDK */
  sessionId: string
  /** Execution start time */
  startTime: Date
  /** Execution end time */
  endTime?: Date
  /** Total duration in milliseconds */
  durationMs?: number
  /** Tool calls made during execution */
  toolCalls: ToolCallMetric[]
  /** Errors encountered */
  errors: string[]
  /** Total cost in USD */
  totalCostUsd: number
  /** Token usage */
  tokenUsage: {
    input: number
    output: number
  }
}

export interface ToolCallMetric {
  /** Tool name */
  tool: string
  /** Tool input */
  input: unknown
  /** Tool result (if captured) */
  result?: unknown
  /** Whether the call succeeded */
  success: boolean
  /** Duration of the call in ms */
  latencyMs?: number
  /** Timestamp of the call */
  timestamp: Date
}

/**
 * Configuration for BMAD-specific SDK usage
 */
export interface BmadSDKConfig {
  /** Enable BMAD skills via settingSources */
  enableSkills: boolean
  /** Working directory (defaults to cwd) */
  workingDirectory?: string
  /** Enable verbose logging */
  verbose?: boolean
  /** Cost alert threshold in USD */
  costAlertThreshold?: number
}

/**
 * Type guard to check if a message is an assistant message
 */
export function isAssistantMessage(message: SDKMessage): message is SDKAssistantMessage {
  return message.type === 'assistant'
}

/**
 * Type guard to check if a message is a result message
 */
export function isResultMessage(message: SDKMessage): message is SDKResultMessage {
  return message.type === 'result'
}

/**
 * Type guard to check if a message is a system message
 */
export function isSystemMessage(message: SDKMessage): message is SDKSystemMessage {
  return message.type === 'system'
}
```

### Previous Story Intelligence

**Learnings from Epic 5 (completed):**

1. **Pattern for adding new modules:** Stories 5.1-5.4 established patterns for:
   - Adding new files to feature folders
   - Exporting types and functions properly
   - Writing comprehensive tests
   - Following strict TypeScript rules

2. **Type guards pattern:** Story 5.4 showed proper type guard usage:
   ```typescript
   // From 5-4 - Proper error checking without `as`
   if (error instanceof OrchestratorError) {
     expect(error.code).toBe('STORY_NOT_FOUND')
   }
   ```

3. **Test file organization:** Tests go in `__tests__/` mirroring src structure:
   ```
   src/sdk/types.ts -> __tests__/sdk/types.test.ts
   ```

4. **All stories completed with 411+ tests passing** - maintain this baseline

### Git Intelligence

**Recent commit patterns:**
- All commits use conventional format: `feat(story-X-Y): [Description]`
- Tests required before marking story complete
- Code review catches `as` casting and `!` assertions

### Installation Verification

**After running `bun add @anthropic-ai/claude-agent-sdk`, verify:**

1. `package.json` includes the dependency:
```json
{
  "dependencies": {
    "@anthropic-ai/claude-agent-sdk": "^0.2.17",
    // ... existing deps
  }
}
```

2. TypeScript can resolve SDK types:
```typescript
// This should compile without errors
import { query } from "@anthropic-ai/claude-agent-sdk"
```

3. Bun lockfile is updated:
```bash
# Should see SDK in lockfile
cat bun.lockb | strings | grep claude-agent-sdk
```

### Testing Strategy

**Unit tests for types (`__tests__/sdk/types.test.ts`):**

```typescript
import { describe, test, expect } from 'bun:test'
import {
  isAssistantMessage,
  isResultMessage,
  isSystemMessage,
  type SDKMessage,
  type ExecutionMetrics,
  type SDKQueryOptions,
} from '@/sdk/types'

describe('SDK Types', () => {
  describe('Type Guards', () => {
    test('isAssistantMessage returns true for assistant messages', () => {
      const message: SDKMessage = {
        type: 'assistant',
        message: { content: [] }
      }
      expect(isAssistantMessage(message)).toBe(true)
      expect(isResultMessage(message)).toBe(false)
    })

    test('isResultMessage returns true for result messages', () => {
      const message: SDKMessage = {
        type: 'result',
        subtype: 'success',
        is_error: false,
        total_cost_usd: 0.01,
        usage: { input_tokens: 100, output_tokens: 50 }
      }
      expect(isResultMessage(message)).toBe(true)
      expect(isAssistantMessage(message)).toBe(false)
    })

    test('isSystemMessage returns true for system messages', () => {
      const message: SDKMessage = {
        type: 'system',
        subtype: 'init',
        session_id: 'test-session-123'
      }
      expect(isSystemMessage(message)).toBe(true)
    })
  })

  describe('ExecutionMetrics', () => {
    test('can create valid ExecutionMetrics object', () => {
      const metrics: ExecutionMetrics = {
        sessionId: 'test-session',
        startTime: new Date(),
        toolCalls: [],
        errors: [],
        totalCostUsd: 0,
        tokenUsage: { input: 0, output: 0 }
      }
      expect(metrics.sessionId).toBe('test-session')
      expect(metrics.toolCalls).toEqual([])
    })
  })

  describe('SDKQueryOptions', () => {
    test('can create valid SDKQueryOptions object', () => {
      const options: SDKQueryOptions = {
        prompt: 'Test prompt',
        allowedTools: ['Read', 'Edit'],
        permissionMode: 'acceptEdits',
        verbose: true
      }
      expect(options.prompt).toBe('Test prompt')
      expect(options.allowedTools).toContain('Read')
    })
  })
})

describe('SDK Package Import', () => {
  test('can import query function from SDK', async () => {
    // This test verifies the SDK package is properly installed
    const sdk = await import('@anthropic-ai/claude-agent-sdk')
    expect(typeof sdk.query).toBe('function')
  })
})
```

### Functional Requirements Coverage

This story implements:
- **Epic 6 Foundation:** Prerequisite for all SDK-based orchestration
- **From epics.md Story 6.1:** SDK setup and dependencies

**Sets foundation for:**
- Story 6.2: Basic SDK Query with Streaming
- Story 6.3: BMAD Skills Compatibility Validation
- Story 6.4: Basic Observability Hooks

### Project Structure Notes

**Files to create:**
- `src/sdk/types.ts` - SDK-specific types

**Test files to create:**
- `__tests__/sdk/types.test.ts` - Type tests and SDK import verification

**Package changes:**
- `package.json` - Add `@anthropic-ai/claude-agent-sdk` dependency

**Alignment with project structure:**
- New `src/sdk/` folder follows established feature-based pattern
- Types file follows `types.ts` naming convention (like `src/sprint/types.ts`)
- Tests mirror src structure in `__tests__/sdk/`
- Uses `@/` path alias for imports

### Verification Checklist

Before marking complete, verify:
1. [x] `@anthropic-ai/claude-agent-sdk` added to `package.json`
2. [x] SDK version is pinned (e.g., `^0.2.17`)
3. [x] `src/sdk/` folder created
4. [x] `src/sdk/types.ts` created with all required types
5. [x] Type guards implemented: `isAssistantMessage`, `isResultMessage`, `isSystemMessage`
6. [x] `ExecutionMetrics` interface defined with all fields
7. [x] `SDKQueryOptions` interface defined with all fields
8. [x] `bun run typecheck` passes with no errors
9. [x] `bun test` passes all tests (existing + new)
10. [x] No `as` type casting used anywhere
11. [x] No `!` non-null assertions used
12. [x] No barrel files (index.ts) created
13. [x] All imports use `@/` path alias for cross-module
14. [x] CLI still works: `bun run src/cli.ts --help`

### References

- [Source: epics.md#Story 6.1: SDK Setup & Dependencies]
- [Source: architecture.md#Project Structure]
- [Source: project-context.md#TypeScript Rules]
- [Source: research/technical-claude-sdk-migration-research-2026-01-22.md#Technology Stack Analysis]
- [Source: https://platform.claude.com/docs/en/agent-sdk/quickstart]
- [Source: https://www.npmjs.com/package/@anthropic-ai/claude-agent-sdk]
- [Source: 5-4-additional-cli-flags.md#Previous Story Intelligence]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Clean implementation, no debug issues encountered.

### Completion Notes List

- Installed @anthropic-ai/claude-agent-sdk v0.2.17 with pinned version
- Created src/sdk/ directory following kebab-case naming convention
- Implemented src/sdk/types.ts with all required types:
  - SDKQueryOptions interface with BMAD-specific configuration
  - SDKMessage union type covering assistant, user, result, system, partial (stream_event), and status messages
  - ExecutionMetrics interface for observability tracking
  - BmadSDKConfig interface for BMAD-specific SDK configuration
  - Type guards: isAssistantMessage, isResultMessage, isSystemMessage, isUserMessage, isPartialMessage, isStatusMessage
  - SDKPermissionMode type with comprehensive JSDoc documentation
- Created comprehensive test suite with 23 tests covering all types and SDK import verification
- All 435 tests pass (412 existing + 23 new)
- TypeScript compilation passes with no errors
- CLI continues to work (--help, --version)
- No type casting (`as`) used
- No non-null assertions (`!`) used
- No barrel files (index.ts) created

**Code Review Fixes Applied (2026-01-22):**
- Added comprehensive negative assertions to `isPartialMessage` and `isStatusMessage` tests
- Added edge case test for `isSystemMessage` type guard
- Added JSDoc documentation for `SDKPermissionMode` explaining each mode
- Updated Verification Checklist to reflect completed status
- Corrected test counts in documentation

### File List

**New Files:**
- src/sdk/types.ts
- __tests__/sdk/types.test.ts

**Modified Files:**
- package.json (added @anthropic-ai/claude-agent-sdk dependency)
- bun.lockb (updated with SDK package)

## Change Log

| Date | Change | Author |
|------|--------|--------|
| 2026-01-22 | Story implementation complete - SDK setup with types and tests | Claude Opus 4.5 |
| 2026-01-22 | Code review fixes: improved test coverage, added JSDoc, updated documentation | Claude Opus 4.5 |
