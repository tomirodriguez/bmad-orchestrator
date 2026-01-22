# Story 3.3: Pipeline Phase Handlers

Status: done

## Story

As a **developer**,
I want **handlers for each pipeline phase (Create Story, Dev Story, Code Review)**,
So that **each phase invokes the correct BMAD workflow**.

## Acceptance Criteria

1. **Given** the Claude executor from Story 3.2 **When** phase handlers are created in `src/pipeline/` **Then** `src/pipeline/create-story.ts` exports `executeCreateStory(storyKey)` that invokes `/bmad:bmm:workflows:create-story`

2. **Given** phase handlers exist **When** dev-story handler is created **Then** `src/pipeline/dev-story.ts` exports `executeDevStory(storyKey)` that invokes `/bmad:bmm:workflows:dev-story`

3. **Given** phase handlers exist **When** code-review handler is created **Then** `src/pipeline/code-review.ts` exports `executeCodeReview(storyKey)` that invokes `/bmad:bmm:workflows:code-review`

4. **Given** any phase handler **When** constructing the prompt **Then** each handler constructs appropriate prompt with story context

5. **Given** any phase handler **When** executing **Then** each handler uses `executeClaudeCode()` to run the phase

6. **Given** any phase handler **When** execution completes **Then** each handler returns phase result (success/failure, output)

7. **Given** a phase execution **When** Claude Code fails or times out **Then** phase failures throw `OrchestratorError` with code `PHASE_TIMEOUT` or `CLAUDE_SPAWN_FAILED`

## Tasks / Subtasks

- [x] Task 1: Define pipeline types (AC: #6)
  - [x] Create `src/pipeline/types.ts`
  - [x] Define `Phase` type: `'create-story' | 'dev-story' | 'code-review'`
  - [x] Define `PhaseResult` interface (phase, success, output, duration?)
  - [x] Define `PhaseOptions` interface (verbose, cwd)

- [x] Task 2: Create create-story.ts handler (AC: #1, #4, #5, #6, #7)
  - [x] Create `src/pipeline/create-story.ts`
  - [x] Import `executeClaudeCode` from `@/executor/claude`
  - [x] Build prompt: `/bmad:bmm:workflows:create-story ${storyKey}`
  - [x] Implement `executeCreateStory(storyKey: string, options?: PhaseOptions): Promise<PhaseResult>`
  - [x] Call `executeClaudeCode()` with prompt
  - [x] Return `PhaseResult` with phase name, success, and output
  - [x] Log phase start/end with `log.info()`

- [x] Task 3: Create dev-story.ts handler (AC: #2, #4, #5, #6, #7)
  - [x] Create `src/pipeline/dev-story.ts`
  - [x] Build prompt: `/bmad:bmm:workflows:dev-story`
  - [x] Implement `executeDevStory(storyKey: string, options?: PhaseOptions): Promise<PhaseResult>`
  - [x] Call `executeClaudeCode()` with prompt
  - [x] Return `PhaseResult` with phase name, success, and output

- [x] Task 4: Create code-review.ts handler (AC: #3, #4, #5, #6, #7)
  - [x] Create `src/pipeline/code-review.ts`
  - [x] Build prompt: `/bmad:bmm:workflows:code-review`
  - [x] Implement `executeCodeReview(storyKey: string, options?: PhaseOptions): Promise<PhaseResult>`
  - [x] Call `executeClaudeCode()` with prompt
  - [x] Return `PhaseResult` with phase name, success, and output

- [x] Task 5: Implement error handling (AC: #7)
  - [x] If `executeClaudeCode` throws, let error propagate (already typed)
  - [x] If result.success is false, throw `OrchestratorError` with `PHASE_TIMEOUT`
  - [x] Include context in error (storyKey, phase, exitCode)

- [x] Task 6: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/pipeline/types.test.ts` for type exports
  - [x] Create `__tests__/pipeline/create-story.test.ts`
  - [x] Create `__tests__/pipeline/dev-story.test.ts`
  - [x] Create `__tests__/pipeline/code-review.test.ts`
  - [x] Test that each handler calls executeClaudeCode with correct prompt
  - [x] Test that handlers return proper PhaseResult
  - [x] Test error handling

- [x] Task 7: Verify all modules compile and tests pass
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const result = data as PhaseResult

// GOOD - Construct result properly
const result: PhaseResult = {
  phase: 'create-story',
  success: claudeResult.success,
  output: claudeResult.stdout,
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const output = result.stdout!

// GOOD
const output = result.stdout ?? ''
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { executeClaudeCode } from '@/executor/claude'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

// Use relative for same module
import type { PhaseResult, PhaseOptions } from './types'
```

4. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('PHASE_TIMEOUT', `Phase ${phase} failed for story ${storyKey}`, {
  storyKey,
  phase,
  exitCode: result.exitCode,
})
```

5. **Always use the leveled logger:**
```typescript
log.info(`Story ${storyKey}: Starting ${phase} phase`)
log.info(`Story ${storyKey}: ${phase} phase complete`)
log.error(`Story ${storyKey}: ${phase} phase failed`)
```

### Architecture Requirements

**From architecture.md - Project Structure:**

```
src/pipeline/
├── orchestrator.ts     # Main pipeline loop (Story 3.4)
├── create-story.ts     # Phase 1 handler (THIS STORY)
├── dev-story.ts        # Phase 2 handler (THIS STORY)
├── code-review.ts      # Phase 3 handler (THIS STORY)
└── types.ts            # Pipeline-specific types (THIS STORY)
```

**From architecture.md - BMAD Workflow Invocation:**

```typescript
// Prompt templates invoke BMAD skills:
// - /bmad:bmm:workflows:create-story
// - /bmad:bmm:workflows:dev-story
// - /bmad:bmm:workflows:code-review
```

### BMAD Workflow Commands

**Create Story workflow:**
```
/bmad:bmm:workflows:create-story ${storyKey}
```
- Creates the story file from epics specification
- Updates sprint-status.yaml to `ready-for-dev`

**Dev Story workflow:**
```
/bmad:bmm:workflows:dev-story
```
- Implements the story according to tasks
- No argument needed - reads current story from context

**Code Review workflow:**
```
/bmad:bmm:workflows:code-review
```
- Reviews the implementation
- No argument needed - reviews current story

### Type Definitions

**src/pipeline/types.ts:**
```typescript
/**
 * Pipeline phases in execution order
 */
export type Phase = 'create-story' | 'dev-story' | 'code-review'

/**
 * Result from executing a pipeline phase
 */
export interface PhaseResult {
  /** The phase that was executed */
  phase: Phase
  /** Whether the phase completed successfully */
  success: boolean
  /** Output from Claude Code (stdout) */
  output: string
  /** Duration in milliseconds (optional) */
  durationMs?: number
}

/**
 * Options for executing a pipeline phase
 */
export interface PhaseOptions {
  /** Enable verbose output */
  verbose?: boolean
  /** Working directory for Claude Code */
  cwd?: string
}
```

### Previous Story Intelligence (Story 3.2)

**From completed claude.ts:**
```typescript
export async function executeClaudeCode(
  prompt: string,
  options: ClaudeExecuteOptions = {}
): Promise<ClaudeExecuteResult>

// ClaudeExecuteResult:
interface ClaudeExecuteResult {
  success: boolean
  stdout: string
  stderr: string
  exitCode: number
}

// ClaudeExecuteOptions:
interface ClaudeExecuteOptions {
  cwd?: string
  verbose?: boolean
  timeout?: number
}
```

### Implementation Pattern

**src/pipeline/create-story.ts:**
```typescript
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeClaudeCode } from '@/executor/claude'
import type { PhaseResult, PhaseOptions } from './types'

/**
 * Executes the Create Story phase using BMAD workflow
 *
 * @param storyKey - Story key (e.g., "2-3-story-selector")
 * @param options - Phase execution options
 * @returns Promise resolving to phase result
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCreateStory(
  storyKey: string,
  options: PhaseOptions = {}
): Promise<PhaseResult> {
  const { verbose = false, cwd } = options
  const phase = 'create-story' as const

  log.info(`Story ${storyKey}: Starting ${phase} phase`)
  const startTime = Date.now()

  // Build the prompt for BMAD workflow
  const prompt = `/bmad:bmm:workflows:create-story ${storyKey}`

  // Execute Claude Code
  const result = await executeClaudeCode(prompt, { verbose, cwd })

  const durationMs = Date.now() - startTime

  if (!result.success) {
    log.error(`Story ${storyKey}: ${phase} phase failed (exit: ${result.exitCode})`)
    throw new OrchestratorError('PHASE_TIMEOUT', `Phase ${phase} failed for story ${storyKey}`, {
      storyKey,
      phase,
      exitCode: result.exitCode,
      stderr: result.stderr,
    })
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`)

  return {
    phase,
    success: true,
    output: result.stdout,
    durationMs,
  }
}
```

**src/pipeline/dev-story.ts:**
```typescript
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeClaudeCode } from '@/executor/claude'
import type { PhaseResult, PhaseOptions } from './types'

/**
 * Executes the Dev Story phase using BMAD workflow
 *
 * @param storyKey - Story key for logging (not passed to workflow)
 * @param options - Phase execution options
 * @returns Promise resolving to phase result
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeDevStory(
  storyKey: string,
  options: PhaseOptions = {}
): Promise<PhaseResult> {
  const { verbose = false, cwd } = options
  const phase = 'dev-story' as const

  log.info(`Story ${storyKey}: Starting ${phase} phase`)
  const startTime = Date.now()

  // Build the prompt for BMAD workflow
  // Note: dev-story doesn't need storyKey - reads from context
  const prompt = `/bmad:bmm:workflows:dev-story`

  // Execute Claude Code
  const result = await executeClaudeCode(prompt, { verbose, cwd })

  const durationMs = Date.now() - startTime

  if (!result.success) {
    log.error(`Story ${storyKey}: ${phase} phase failed (exit: ${result.exitCode})`)
    throw new OrchestratorError('PHASE_TIMEOUT', `Phase ${phase} failed for story ${storyKey}`, {
      storyKey,
      phase,
      exitCode: result.exitCode,
      stderr: result.stderr,
    })
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`)

  return {
    phase,
    success: true,
    output: result.stdout,
    durationMs,
  }
}
```

**src/pipeline/code-review.ts:**
```typescript
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeClaudeCode } from '@/executor/claude'
import type { PhaseResult, PhaseOptions } from './types'

/**
 * Executes the Code Review phase using BMAD workflow
 *
 * @param storyKey - Story key for logging (not passed to workflow)
 * @param options - Phase execution options
 * @returns Promise resolving to phase result
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCodeReview(
  storyKey: string,
  options: PhaseOptions = {}
): Promise<PhaseResult> {
  const { verbose = false, cwd } = options
  const phase = 'code-review' as const

  log.info(`Story ${storyKey}: Starting ${phase} phase`)
  const startTime = Date.now()

  // Build the prompt for BMAD workflow
  // Note: code-review doesn't need storyKey - reads from context
  const prompt = `/bmad:bmm:workflows:code-review`

  // Execute Claude Code
  const result = await executeClaudeCode(prompt, { verbose, cwd })

  const durationMs = Date.now() - startTime

  if (!result.success) {
    log.error(`Story ${storyKey}: ${phase} phase failed (exit: ${result.exitCode})`)
    throw new OrchestratorError('PHASE_TIMEOUT', `Phase ${phase} failed for story ${storyKey}`, {
      storyKey,
      phase,
      exitCode: result.exitCode,
      stderr: result.stderr,
    })
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`)

  return {
    phase,
    success: true,
    output: result.stdout,
    durationMs,
  }
}
```

### Testing Strategy

**Test files location:**
- `__tests__/pipeline/types.test.ts`
- `__tests__/pipeline/create-story.test.ts`
- `__tests__/pipeline/dev-story.test.ts`
- `__tests__/pipeline/code-review.test.ts`

**Testing approach:**
Since `executeClaudeCode` involves actual process spawning, tests should:
1. Test module exports exist
2. Test type definitions are correct
3. Test error handling patterns
4. Mock `executeClaudeCode` to test handler logic

**Example test structure:**
```typescript
import { describe, test, expect, mock, spyOn } from 'bun:test'
import { executeCreateStory } from '@/pipeline/create-story'
import * as claude from '@/executor/claude'
import { OrchestratorError } from '@/errors'

describe('create-story handler', () => {
  test('exports executeCreateStory function', () => {
    expect(typeof executeCreateStory).toBe('function')
  })

  test('calls executeClaudeCode with correct prompt', async () => {
    const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
      success: true,
      stdout: '<promise>COMPLETE</promise>',
      stderr: '',
      exitCode: 0,
    })

    await executeCreateStory('2-3-story-selector')

    expect(mockExecute).toHaveBeenCalledWith(
      '/bmad:bmm:workflows:create-story 2-3-story-selector',
      expect.any(Object)
    )

    mockExecute.mockRestore()
  })

  test('returns PhaseResult on success', async () => {
    const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
      success: true,
      stdout: 'output',
      stderr: '',
      exitCode: 0,
    })

    const result = await executeCreateStory('2-3-story-selector')

    expect(result).toMatchObject({
      phase: 'create-story',
      success: true,
      output: 'output',
    })

    mockExecute.mockRestore()
  })

  test('throws PHASE_TIMEOUT on failure', async () => {
    const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
      success: false,
      stdout: '',
      stderr: 'error',
      exitCode: 1,
    })

    await expect(executeCreateStory('2-3-story-selector'))
      .rejects.toThrow(OrchestratorError)

    mockExecute.mockRestore()
  })
})
```

### Integration Notes

**This module is used by:**
- Story 3.4 (Pipeline Orchestrator) will call these handlers in sequence:
  1. `executeCreateStory(storyKey)`
  2. `executeDevStory(storyKey)`
  3. `executeCodeReview(storyKey)`

**Usage pattern in Story 3.4:**
```typescript
import { executeCreateStory } from '@/pipeline/create-story'
import { executeDevStory } from '@/pipeline/dev-story'
import { executeCodeReview } from '@/pipeline/code-review'

async function processStory(storyKey: string, options: PipelineOptions) {
  // Phase 1: Create Story
  await executeCreateStory(storyKey, options)

  // Phase 2: Dev Story
  await executeDevStory(storyKey, options)

  // Phase 3: Code Review
  await executeCodeReview(storyKey, options)
}
```

### Functional Requirements Coverage

This story implements:
- **FR1:** El sistema puede ejecutar el workflow Create Story invocando una instancia fresca de Claude Code
- **FR2:** El sistema puede ejecutar el workflow Dev Story invocando una instancia fresca de Claude Code
- **FR3:** El sistema puede ejecutar el workflow Code Review invocando una instancia fresca de Claude Code

**Non-Functional Requirements:**
- **NFR9:** Los workflows de BMAD deben invocarse con los parámetros correctos según documentación

### Project Structure Notes

**File locations (kebab-case naming):**
- `src/pipeline/types.ts` (CREATE) - Type definitions
- `src/pipeline/create-story.ts` (CREATE) - Create Story handler
- `src/pipeline/dev-story.ts` (CREATE) - Dev Story handler
- `src/pipeline/code-review.ts` (CREATE) - Code Review handler

**Test locations:**
- `__tests__/pipeline/types.test.ts` (CREATE)
- `__tests__/pipeline/create-story.test.ts` (CREATE)
- `__tests__/pipeline/dev-story.test.ts` (CREATE)
- `__tests__/pipeline/code-review.test.ts` (CREATE)

**Directory creation:**
- `src/pipeline/` directory needs to be created (first files in this module)
- `__tests__/pipeline/` directory needs to be created

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Uses `@/` path alias for cross-module imports
- Uses relative imports within pipeline module
- Maintains kebab-case file naming convention
- Tests mirror src structure in `__tests__/`

### Verification Checklist

Before marking complete, verify:
1. [x] `src/pipeline/types.ts` created with `Phase`, `PhaseResult`, `PhaseOptions`
2. [x] `src/pipeline/create-story.ts` created with `executeCreateStory()`
3. [x] `src/pipeline/dev-story.ts` created with `executeDevStory()`
4. [x] `src/pipeline/code-review.ts` created with `executeCodeReview()`
5. [x] Each handler builds correct BMAD workflow prompt
6. [x] Each handler calls `executeClaudeCode()` with proper options
7. [x] Each handler returns `PhaseResult` object
8. [x] Each handler throws `OrchestratorError` with `PHASE_TIMEOUT` on failure
9. [x] Each handler logs phase start/end with `log.info()`
10. [x] `bun run typecheck` passes with no errors
11. [x] `bun test` passes all tests (existing + new)
12. [x] No `as` type casting used anywhere
13. [x] No `!` non-null assertions used
14. [x] No barrel files created
15. [x] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#Project Structure]
- [Source: architecture.md#BMAD Workflow Invocation]
- [Source: epics.md#Story 3.3: Pipeline Phase Handlers]
- [Source: prd.md#FR1-3 - Pipeline Execution]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Error Handling Rules]
- [Source: 3-2-claude-code-executor.md#Completion Notes]
- [BMAD Workflows Documentation]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Typecheck: PASS (no errors)
- Tests: 197/197 PASS (40 new tests for pipeline module)

### Completion Notes List

- **Task 1:** Created `src/pipeline/types.ts` with `Phase`, `PhaseResult`, and `PhaseOptions` types
- **Task 2:** Created `src/pipeline/create-story.ts` with `executeCreateStory()` - builds prompt with storyKey
- **Task 3:** Created `src/pipeline/dev-story.ts` with `executeDevStory()` - no storyKey in prompt
- **Task 4:** Created `src/pipeline/code-review.ts` with `executeCodeReview()` - no storyKey in prompt
- **Task 5:** All handlers throw `OrchestratorError` with `PHASE_TIMEOUT` on failure, include context (storyKey, phase, exitCode, stderr)
- **Task 6:** Created comprehensive test suites:
  - `types.test.ts`: 10 tests for type verification
  - `create-story.test.ts`: 10 tests for create-story handler
  - `dev-story.test.ts`: 10 tests for dev-story handler
  - `code-review.test.ts`: 10 tests for code-review handler
- **Task 7:** Verified typecheck passes and all 197 tests pass

### File List

- `src/pipeline/types.ts` (CREATED) - Phase, PhaseResult, PhaseOptions types
- `src/pipeline/create-story.ts` (CREATED) - executeCreateStory handler
- `src/pipeline/dev-story.ts` (CREATED) - executeDevStory handler
- `src/pipeline/code-review.ts` (CREATED) - executeCodeReview handler
- `__tests__/pipeline/types.test.ts` (CREATED) - Type tests
- `__tests__/pipeline/create-story.test.ts` (CREATED) - Create story handler tests
- `__tests__/pipeline/dev-story.test.ts` (CREATED) - Dev story handler tests
- `__tests__/pipeline/code-review.test.ts` (CREATED) - Code review handler tests

### Code Review (AI)

**Reviewer:** Claude Opus 4.5 (claude-opus-4-5-20251101)
**Date:** 2026-01-22
**Outcome:** APPROVED

**Issues Found:** 0 High, 0 Medium, 1 Low

**Not Changed (Not an Issue):**
- L1: Use of `as const` for phase literals is valid TypeScript type narrowing, not forbidden type casting.

**All 197 tests pass. Code is clean and consistent across all three handlers.**
