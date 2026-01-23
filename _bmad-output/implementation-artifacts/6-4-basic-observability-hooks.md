# Story 6.4: Basic Observability Hooks

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **developer**,
I want **hooks that track tool usage and errors**,
So that **I have visibility into what the SDK is doing**.

## Acceptance Criteria

1. **Given** Skills validation from Story 6.3 **When** `src/sdk/hooks.ts` is created **Then** the module exports `createObservabilityHooks()` function

2. **Given** `createObservabilityHooks()` is called **When** the function executes **Then** it returns a hook configuration object compatible with SDK

3. **Given** the hooks are configured **When** a tool is about to be executed **Then** `PreToolUse` hook logs tool name before execution

4. **Given** the hooks are configured **When** a tool execution completes **Then** `PostToolUse` hook logs tool name and captures result

5. **Given** the hooks are configured **When** a tool execution fails **Then** `PostToolUseFailure` hook logs tool name and error message

6. **Given** hooks are active during SDK execution **When** tool calls are made **Then** hooks populate an `ExecutionMetrics` object with tool call history

7. **Given** verbose mode is enabled **When** hooks execute **Then** `log.debug()` shows hook activity

8. **Given** hooks are collecting data **When** execution completes **Then** metrics include: toolCalls array, errors array, timestamps

## Tasks / Subtasks

- [x] Task 1: Create hooks module structure (AC: #1, #2)
  - [x] Create `src/sdk/hooks.ts` file
  - [x] Define `ObservabilityHooks` interface for hook configuration
  - [x] Define `HookContext` interface for hook callback context
  - [x] Create `createObservabilityHooks(options?: HookOptions)` function signature
  - [x] Return object with `preToolUse`, `postToolUse`, `postToolUseFailure` handlers

- [x] Task 2: Implement PreToolUse hook (AC: #3, #7)
  - [x] Create `preToolUse` handler function
  - [x] Accept tool name and input from hook context
  - [x] Log tool name with `log.debug()` before execution
  - [x] Record tool call start timestamp in internal state
  - [x] Return void (or control object if SDK requires)

- [x] Task 3: Implement PostToolUse hook (AC: #4, #6, #7)
  - [x] Create `postToolUse` handler function
  - [x] Accept tool name, input, and result from hook context
  - [x] Log tool name with `log.debug()` on completion
  - [x] Calculate latency from start timestamp
  - [x] Add successful tool call to `toolCalls` array in ExecutionMetrics
  - [x] Include: tool name, input, result, success: true, latencyMs, timestamp

- [x] Task 4: Implement PostToolUseFailure hook (AC: #5, #6, #7)
  - [x] Create `postToolUseFailure` handler function
  - [x] Accept tool name, input, and error from hook context
  - [x] Log tool name and error message with `log.error()`
  - [x] Add failed tool call to `toolCalls` array with success: false
  - [x] Add error message to `errors` array in ExecutionMetrics

- [x] Task 5: Create metrics collector (AC: #6, #8)
  - [x] Create `ObservabilityMetricsCollector` class or factory
  - [x] Initialize with empty ExecutionMetrics structure
  - [x] Provide `getMetrics()` method to retrieve current metrics
  - [x] Track: toolCalls array, errors array, per-call timestamps
  - [x] Handle concurrent tool calls correctly (use Map for pending calls)

- [x] Task 6: Add HookOptions configuration (AC: #7)
  - [x] Define `HookOptions` interface with verbose flag
  - [x] Accept metrics collector reference in options
  - [x] Allow custom handlers to be passed in options
  - [x] Export default hook options constant

- [x] Task 7: Create unit tests for hooks (All ACs)
  - [x] Create `__tests__/sdk/hooks.test.ts`
  - [x] Test `createObservabilityHooks()` returns correct structure
  - [x] Test PreToolUse hook logs tool name
  - [x] Test PostToolUse hook captures result and calculates latency
  - [x] Test PostToolUseFailure hook captures error
  - [x] Test metrics collector accumulates tool calls
  - [x] Test errors array captures failure messages
  - [x] Test timestamps are recorded correctly

- [x] Task 8: Verification (All ACs)
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify no `as` type casting used (except documented SDK boundary)
  - [x] Verify no `!` non-null assertions used
  - [x] Verify all imports use `@/` path alias
  - [x] Review log.debug() calls for hook activity

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const toolInput = (context as HookContext).input

// GOOD - Use type guard or structured access
if (isValidHookContext(context)) {
  const toolInput = context.input
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const startTime = pendingCalls.get(toolId)!

// GOOD
const startTime = pendingCalls.get(toolId) ?? new Date()
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { ExecutionMetrics, ToolCallMetric } from '@/sdk/types'

// BAD
import { log } from '../logger'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('SDK_QUERY_FAILED', 'Hook execution failed', { tool })
```

6. **Always use the leveled logger:**
```typescript
log.debug(`PreToolUse: ${toolName}`, verbose)
log.error(`PostToolUseFailure: ${toolName} - ${errorMessage}`)
```

### Architecture Requirements

**From architecture.md - SDK Module:**

```
src/sdk/
├── types.ts     # SDK-specific types (Story 6.1 - DONE)
├── query.ts     # Basic query execution (Story 6.2 - DONE)
├── skills.ts    # BMAD skills configuration (Story 6.3 - DONE)
├── hooks.ts     # NEW - Observability hooks for tool tracking
```

**File naming:** kebab-case (e.g., `hooks.ts`)
**Import pattern:** Use `@/sdk/` for cross-module imports

### SDK Hook System

**From Claude Agent SDK documentation:**

The SDK supports hooks for intercepting tool execution:

```typescript
interface Hooks {
  preToolUse?: (context: PreToolUseContext) => void | Promise<void>
  postToolUse?: (context: PostToolUseContext) => void | Promise<void>
  postToolUseFailure?: (context: PostToolUseFailureContext) => void | Promise<void>
}

interface PreToolUseContext {
  tool: string
  input: unknown
  toolUseId: string
  sessionId: string
}

interface PostToolUseContext extends PreToolUseContext {
  result: unknown
}

interface PostToolUseFailureContext extends PreToolUseContext {
  error: Error
}
```

**NOTE:** Verify exact SDK hook interface by checking `@anthropic-ai/claude-agent-sdk` types before implementation.

### Existing ExecutionMetrics Structure

**From `src/sdk/types.ts`:**

```typescript
export interface ExecutionMetrics {
  sessionId: string
  startTime: Date
  endTime?: Date
  durationMs?: number
  toolCalls: ToolCallMetric[]
  errors: string[]
  totalCostUsd: number
  tokenUsage: {
    input: number
    output: number
  }
}

export interface ToolCallMetric {
  tool: string
  input: unknown
  result?: unknown
  success: boolean
  latencyMs?: number
  timestamp: Date
}
```

### Hook Implementation Pattern

**Recommended structure for `src/sdk/hooks.ts`:**

```typescript
/**
 * Observability Hooks for SDK Tool Tracking
 *
 * Provides hooks that track tool usage, capture results,
 * and populate ExecutionMetrics for observability.
 */

import { log } from '@/logger'
import type { ExecutionMetrics, ToolCallMetric } from '@/sdk/types'

/**
 * Options for creating observability hooks
 */
export interface HookOptions {
  /** Enable verbose debug logging */
  verbose?: boolean
  /** Optional external metrics collector to populate */
  metricsCollector?: ObservabilityMetricsCollector
}

/**
 * Context provided to PreToolUse hook
 */
export interface PreToolUseContext {
  tool: string
  input: unknown
  toolUseId: string
  sessionId: string
}

/**
 * Context provided to PostToolUse hook
 */
export interface PostToolUseContext extends PreToolUseContext {
  result: unknown
}

/**
 * Context provided to PostToolUseFailure hook
 */
export interface PostToolUseFailureContext extends PreToolUseContext {
  error: Error
}

/**
 * Hook configuration object returned by createObservabilityHooks
 */
export interface ObservabilityHooks {
  preToolUse: (context: PreToolUseContext) => void
  postToolUse: (context: PostToolUseContext) => void
  postToolUseFailure: (context: PostToolUseFailureContext) => void
}

/**
 * Collects metrics from hook executions
 */
export class ObservabilityMetricsCollector {
  private toolCalls: ToolCallMetric[] = []
  private errors: string[] = []
  private pendingCalls: Map<string, Date> = new Map()

  /**
   * Record a tool call starting
   */
  recordToolStart(toolUseId: string): void {
    this.pendingCalls.set(toolUseId, new Date())
  }

  /**
   * Record a successful tool completion
   */
  recordToolSuccess(
    toolUseId: string,
    tool: string,
    input: unknown,
    result: unknown
  ): void {
    const startTime = this.pendingCalls.get(toolUseId) ?? new Date()
    const endTime = new Date()
    const latencyMs = endTime.getTime() - startTime.getTime()

    this.toolCalls.push({
      tool,
      input,
      result,
      success: true,
      latencyMs,
      timestamp: startTime,
    })

    this.pendingCalls.delete(toolUseId)
  }

  /**
   * Record a failed tool execution
   */
  recordToolFailure(
    toolUseId: string,
    tool: string,
    input: unknown,
    errorMessage: string
  ): void {
    const startTime = this.pendingCalls.get(toolUseId) ?? new Date()
    const endTime = new Date()
    const latencyMs = endTime.getTime() - startTime.getTime()

    this.toolCalls.push({
      tool,
      input,
      success: false,
      latencyMs,
      timestamp: startTime,
    })

    this.errors.push(errorMessage)
    this.pendingCalls.delete(toolUseId)
  }

  /**
   * Get current metrics state
   */
  getMetrics(): Pick<ExecutionMetrics, 'toolCalls' | 'errors'> {
    return {
      toolCalls: [...this.toolCalls],
      errors: [...this.errors],
    }
  }

  /**
   * Reset the collector for a new session
   */
  reset(): void {
    this.toolCalls = []
    this.errors = []
    this.pendingCalls.clear()
  }
}

/**
 * Create observability hooks for SDK tool tracking
 *
 * @param options - Configuration options
 * @returns Hook configuration object for SDK
 *
 * @example
 * ```typescript
 * const collector = new ObservabilityMetricsCollector()
 * const hooks = createObservabilityHooks({ verbose: true, metricsCollector: collector })
 *
 * // Use hooks with SDK query
 * const result = query({ prompt, hooks })
 *
 * // Get collected metrics
 * const metrics = collector.getMetrics()
 * ```
 */
export function createObservabilityHooks(options?: HookOptions): ObservabilityHooks {
  const verbose = options?.verbose ?? false
  const collector = options?.metricsCollector ?? new ObservabilityMetricsCollector()

  return {
    preToolUse: (context: PreToolUseContext): void => {
      log.debug(`PreToolUse: ${context.tool} (${context.toolUseId})`, verbose)
      collector.recordToolStart(context.toolUseId)
    },

    postToolUse: (context: PostToolUseContext): void => {
      log.debug(`PostToolUse: ${context.tool} (${context.toolUseId})`, verbose)
      collector.recordToolSuccess(
        context.toolUseId,
        context.tool,
        context.input,
        context.result
      )
    },

    postToolUseFailure: (context: PostToolUseFailureContext): void => {
      const errorMessage = context.error?.message ?? 'Unknown error'
      log.error(`PostToolUseFailure: ${context.tool} - ${errorMessage}`)
      log.debug(`PostToolUseFailure details: ${context.toolUseId}`, verbose)
      collector.recordToolFailure(
        context.toolUseId,
        context.tool,
        context.input,
        errorMessage
      )
    },
  }
}

/**
 * Default hook options
 */
export const DEFAULT_HOOK_OPTIONS: HookOptions = {
  verbose: false,
}
```

### Previous Story Intelligence

**From Story 6.3 (completed):**

1. **Skills module pattern:** Similar structure - exports configuration and execution functions
2. **Type guards pattern:** Use type guards instead of `as` casting
3. **Metrics integration:** ExecutionMetrics already defined in types.ts with toolCalls array
4. **Logging pattern:** Use `log.debug(message, verbose)` for conditional logging
5. **Error handling:** Use OrchestratorError with 'SDK_QUERY_FAILED' code

**From Story 6.2 (completed):**

1. **Query module captures metrics:** See how `executeQuery` populates ExecutionMetrics
2. **Session tracking:** sessionId captured from system init message
3. **Verbose flag propagation:** Options include verbose boolean

**Key integration point:**
The hooks module should be designed to integrate with `executeQuery()` in the future (Story 7.1 will wire this up).

### Git Intelligence

**Recent commit:** `fix(story-6-3): code review fixes for skills module`

This indicates code review feedback was incorporated in 6.3. Apply similar rigor:
- Ensure no type casting
- Ensure comprehensive test coverage
- Use proper error handling patterns

### Testing Strategy

**Unit Tests (`__tests__/sdk/hooks.test.ts`):**

```typescript
import { describe, test, expect, beforeEach, spyOn } from 'bun:test'
import {
  createObservabilityHooks,
  ObservabilityMetricsCollector,
  DEFAULT_HOOK_OPTIONS,
  type PreToolUseContext,
  type PostToolUseContext,
  type PostToolUseFailureContext,
} from '@/sdk/hooks'
import { log } from '@/logger'

describe('ObservabilityMetricsCollector', () => {
  let collector: ObservabilityMetricsCollector

  beforeEach(() => {
    collector = new ObservabilityMetricsCollector()
  })

  describe('recordToolStart', () => {
    test('records start time for tool use ID', () => {
      collector.recordToolStart('tool_123')
      // Verify pending call exists
    })
  })

  describe('recordToolSuccess', () => {
    test('adds successful tool call to metrics', () => {
      collector.recordToolStart('tool_123')
      collector.recordToolSuccess('tool_123', 'Read', { path: '/test' }, 'content')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0].tool).toBe('Read')
      expect(metrics.toolCalls[0].success).toBe(true)
    })

    test('calculates latency correctly', () => {
      collector.recordToolStart('tool_123')
      // Small delay to ensure measurable latency
      collector.recordToolSuccess('tool_123', 'Read', {}, 'result')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls[0].latencyMs).toBeGreaterThanOrEqual(0)
    })
  })

  describe('recordToolFailure', () => {
    test('adds failed tool call to metrics', () => {
      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', { path: '/test' }, 'Permission denied')

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0].success).toBe(false)
    })

    test('adds error message to errors array', () => {
      collector.recordToolStart('tool_456')
      collector.recordToolFailure('tool_456', 'Write', {}, 'Permission denied')

      const metrics = collector.getMetrics()
      expect(metrics.errors).toContain('Permission denied')
    })
  })

  describe('getMetrics', () => {
    test('returns copy of metrics', () => {
      collector.recordToolStart('tool_1')
      collector.recordToolSuccess('tool_1', 'Read', {}, 'result')

      const metrics1 = collector.getMetrics()
      const metrics2 = collector.getMetrics()

      expect(metrics1).not.toBe(metrics2) // Different references
      expect(metrics1.toolCalls).not.toBe(metrics2.toolCalls)
    })
  })

  describe('reset', () => {
    test('clears all collected metrics', () => {
      collector.recordToolStart('tool_1')
      collector.recordToolSuccess('tool_1', 'Read', {}, 'result')
      collector.reset()

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(0)
      expect(metrics.errors).toHaveLength(0)
    })
  })
})

describe('createObservabilityHooks', () => {
  test('returns hook configuration object', () => {
    const hooks = createObservabilityHooks()

    expect(hooks.preToolUse).toBeTypeOf('function')
    expect(hooks.postToolUse).toBeTypeOf('function')
    expect(hooks.postToolUseFailure).toBeTypeOf('function')
  })

  describe('preToolUse hook', () => {
    test('logs tool name in debug mode', () => {
      const debugSpy = spyOn(log, 'debug')
      const hooks = createObservabilityHooks({ verbose: true })

      const context: PreToolUseContext = {
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      }

      hooks.preToolUse(context)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('PreToolUse: Read'),
        true
      )
    })
  })

  describe('postToolUse hook', () => {
    test('logs tool completion and captures result', () => {
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ verbose: true, metricsCollector: collector })

      // Simulate preToolUse first
      hooks.preToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
      })

      // Then postToolUse
      hooks.postToolUse({
        tool: 'Read',
        input: { path: '/test.ts' },
        toolUseId: 'toolu_123',
        sessionId: 'sess_abc',
        result: 'file content here',
      })

      const metrics = collector.getMetrics()
      expect(metrics.toolCalls).toHaveLength(1)
      expect(metrics.toolCalls[0].result).toBe('file content here')
    })
  })

  describe('postToolUseFailure hook', () => {
    test('logs error and captures failure', () => {
      const errorSpy = spyOn(log, 'error')
      const collector = new ObservabilityMetricsCollector()
      const hooks = createObservabilityHooks({ metricsCollector: collector })

      hooks.preToolUse({
        tool: 'Write',
        input: { path: '/readonly.ts' },
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
      })

      hooks.postToolUseFailure({
        tool: 'Write',
        input: { path: '/readonly.ts' },
        toolUseId: 'toolu_456',
        sessionId: 'sess_abc',
        error: new Error('Permission denied'),
      })

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('PostToolUseFailure: Write - Permission denied')
      )

      const metrics = collector.getMetrics()
      expect(metrics.errors).toContain('Permission denied')
    })
  })
})

describe('DEFAULT_HOOK_OPTIONS', () => {
  test('has verbose set to false', () => {
    expect(DEFAULT_HOOK_OPTIONS.verbose).toBe(false)
  })
})
```

### Verification Checklist

Before marking complete, verify:

1. [ ] `src/sdk/hooks.ts` created with `createObservabilityHooks()` function
2. [ ] `ObservabilityHooks` interface exported with preToolUse, postToolUse, postToolUseFailure
3. [ ] `ObservabilityMetricsCollector` class created for metrics collection
4. [ ] PreToolUse hook logs tool name with `log.debug()`
5. [ ] PostToolUse hook logs tool name and captures result
6. [ ] PostToolUseFailure hook logs tool name and error with `log.error()`
7. [ ] Metrics include toolCalls array with proper structure
8. [ ] Metrics include errors array for failure messages
9. [ ] Timestamps are recorded for each tool call
10. [ ] `bun run typecheck` passes with no errors
11. [ ] `bun test` passes all tests
12. [ ] No `as` type casting used
13. [ ] No `!` non-null assertions used
14. [ ] All imports use `@/` path alias for cross-module

### Functional Requirements Coverage

This story implements:
- **Epic 6 Story 6.4:** Basic Observability Hooks
- **Foundation for:** Story 7.1 (SDK Orchestrator), Story 7.3 (Metrics & Cost Tracking)

**Key deliverables:**
- Tool usage tracking via hooks
- Error capture from tool failures
- Metrics collection for observability dashboard (future)

### Project Structure Notes

**Files to create:**
- `src/sdk/hooks.ts` - Observability hooks and metrics collector

**Files to modify:**
- `src/errors.ts` - Add `HOOK_EXECUTION_FAILED` error code if needed

**Test files to create:**
- `__tests__/sdk/hooks.test.ts` - Unit tests for hooks module

**Alignment with project structure:**
- Follows established feature-based pattern in `src/sdk/`
- Tests mirror src structure in `__tests__/sdk/`
- Uses `@/` path alias for imports

### References

- [Source: epics.md#Story 6.4: Basic Observability Hooks]
- [Source: architecture.md#Implementation Patterns]
- [Source: src/sdk/types.ts#ExecutionMetrics]
- [Source: src/sdk/types.ts#ToolCallMetric]
- [Source: src/sdk/query.ts - Query execution pattern]
- [Source: src/sdk/skills.ts - Module structure pattern]
- [Source: 6-3-bmad-skills-compatibility-validation.md#Implementation patterns]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Ran `bun test __tests__/sdk/hooks.test.ts` - 33 tests passed
- Ran `bun run typecheck` - no errors
- Ran `bun test` - all 540 tests passed (no regressions)
- Verified no `as` type casting in src/sdk/hooks.ts
- Verified no `!` non-null assertions in src/sdk/hooks.ts
- Verified all imports use `@/` path alias

### Completion Notes List

- Created `src/sdk/hooks.ts` with observability hooks for SDK tool tracking
- Implemented `ObservabilityMetricsCollector` class to collect tool call metrics
- Implemented `createObservabilityHooks()` function returning PreToolUse, PostToolUse, PostToolUseFailure handlers
- All hooks properly log using `log.debug()` with verbose flag and `log.error()` for failures
- Metrics collector handles concurrent tool calls using Map for pending calls
- Returns copy of metrics in `getMetrics()` to prevent mutation
- Includes `reset()` method for clearing metrics between sessions
- Created comprehensive test suite with 33 tests covering all acceptance criteria
- No type casting (`as`) or non-null assertions (`!`) used
- All imports use `@/` path alias

### File List

- `src/sdk/hooks.ts` (modified) - Observability hooks module with metrics collector
- `__tests__/sdk/hooks.test.ts` (modified) - 35 unit tests for hooks module

### Change Log

- 2026-01-22: Implemented Story 6.4 - Basic Observability Hooks
  - Created hooks module with PreToolUse, PostToolUse, PostToolUseFailure handlers
  - Implemented ObservabilityMetricsCollector for tracking tool calls and errors
  - Added 33 comprehensive unit tests
  - All tests pass (540 total), typecheck passes
- 2026-01-22: Code Review Fixes
  - Fixed empty error message fallback: now properly uses 'Unknown error' when Error.message is empty string
  - Changed API to return `{ hooks, collector }` so metrics can be retrieved without external collector
  - Added `CreateObservabilityHooksResult` interface for proper typing
  - Updated tests to use new API (now 35 tests, 542 total)
  - Added tests for empty message handling and collector access

