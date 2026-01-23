# Story 8.2: Migrate Dev Story Phase to SDK

Status: done

## Story

As a **developer**,
I want **the Dev Story phase to use SDK when enabled**,
So that **I get streaming visibility during development**.

## Acceptance Criteria

1. **Given** Create Story migration from Story 8.1 **When** Dev Story phase executes **Then** `src/pipeline/dev-story.ts` uses executor factory to get appropriate executor

2. **Given** SDK mode enabled **When** Dev Story is invoked **Then** SDK mode invokes `/bmad:bmm:workflows:dev-story` via SDK query

3. **Given** verbose flag **When** SDK mode is active **Then** streaming messages are logged in real-time with `log.debug()`

4. **Given** SDK execution **When** phase completes **Then** tool usage is tracked (especially Edit, Write, Bash)

5. **Given** SDK execution **When** errors occur **Then** errors are captured with full context from SDK hooks

6. **Given** CLI mode (default) **When** Dev Story phase executes **Then** existing CLI mode continues to work unchanged

## Tasks / Subtasks

- [x] Task 1: Update dev-story.ts to use executor factory (AC: #1, #2, #6)
  - [x] Import `createExecutor` from `@/executor/factory`
  - [x] Import `Executor`, `ExecutorMessage`, `ExecutorResult` from `@/executor/executor-interface`
  - [x] Replace direct `executeClaudeCode` call with executor factory
  - [x] Build prompt: `/bmad:bmm:workflows:dev-story ${storyPath} - Never commit when done`
  - [x] Call executor with prompt and options
  - [x] Preserve existing PhaseResult return format

- [x] Task 2: Implement streaming message handling (AC: #3, #4)
  - [x] Iterate over executor.execute() async generator
  - [x] Log each message with `log.debug()` in verbose mode
  - [x] Collect messages for final output construction
  - [x] Log tool_use messages with tool name when verbose
  - [x] Track Edit, Write, Bash tool usage for dev visibility

- [x] Task 3: Implement completion detection and metrics capture (AC: #5)
  - [x] Detect completion from ExecutorResult.success
  - [x] Extract metrics from ExecutorResult.metrics (SDK only)
  - [x] Log metrics summary in verbose mode if available
  - [x] Return PhaseResult with optional metrics field

- [x] Task 4: Implement enhanced error handling (AC: #5)
  - [x] Re-throw OrchestratorError from executor
  - [x] Wrap unknown errors with full context
  - [x] Include error details from SDK hooks when available
  - [x] Preserve storyKey, phase, exitCode, timedOut in error context

- [x] Task 5: Create unit tests (All ACs)
  - [x] Create `__tests__/pipeline/dev-story.test.ts` mirroring create-story.test.ts pattern:
    - [x] Test CLI mode: executeDevStory uses CLI executor when BMAD_USE_SDK=false
    - [x] Test SDK mode: executeDevStory uses SDK executor when BMAD_USE_SDK=true
    - [x] Test streaming: messages are logged with log.debug when verbose=true
    - [x] Test tool tracking: Edit, Write, Bash tool_use messages are logged
    - [x] Test success: returns PhaseResult with success=true on completion
    - [x] Test failure: throws OrchestratorError with PHASE_TIMEOUT on failure
    - [x] Test metrics: PhaseResult includes metrics when SDK mode
    - [x] Test output format: output is consistent between CLI and SDK modes
  - [x] Mock executor factory to avoid real process spawning
  - [x] Test with forceSDKMode option for deterministic mode testing

- [x] Task 6: Integration verification (All ACs)
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify CLI mode: `BMAD_USE_SDK=false` runs existing behavior
  - [x] Verify SDK mode: `BMAD_USE_SDK=true` uses SDK executor
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used
  - [x] Verify all imports use `@/` path alias

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const result = await generator.next() as IteratorResult<ExecutorMessage, ExecutorResult>

// GOOD - TypeScript infers correctly from generator
const result = await generator.next()
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const metrics = result.metrics!

// GOOD
const metrics = result.metrics ?? undefined
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { createExecutor } from '@/executor/factory'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

// BAD
import { createExecutor } from '../executor/factory'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('PHASE_TIMEOUT', 'Dev Story phase failed', { storyKey, phase })
```

6. **Always use the leveled logger:**
```typescript
log.info(`Story ${storyKey}: Starting ${phase} phase`)
log.debug(`Tool: ${message.metadata.toolName}`, verbose)
```

### Current dev-story.ts Implementation (to be migrated)

```typescript
// src/pipeline/dev-story.ts - CURRENT (CLI only)
import { OrchestratorError } from "@/errors";
import { executeClaudeCode } from "@/executor/claude";
import { log } from "@/logger";
import type { PhaseOptions, PhaseResult } from "./types";

export async function executeDevStory(
  storyKey: string,
  options: PhaseOptions = {},
): Promise<PhaseResult> {
  const { verbose = false, cwd, storyFilePath } = options;
  const phase = "dev-story" as const;

  log.info(`Story ${storyKey}: Starting ${phase} phase`);
  const startTime = Date.now();

  const storyPath =
    storyFilePath ?? `_bmad-output/implementation-artifacts/${storyKey}.md`;
  const prompt = `/bmad:bmm:workflows:dev-story ${storyPath} - Never commit when done`;

  const result = await executeClaudeCode(prompt, { verbose, cwd });

  const durationMs = Date.now() - startTime;

  if (!result.success) {
    log.error(
      `Story ${storyKey}: ${phase} phase failed (exit: ${result.exitCode})`,
    );
    throw new OrchestratorError(
      "PHASE_TIMEOUT",
      `Phase ${phase} failed for story ${storyKey}`,
      {
        storyKey,
        phase,
        exitCode: result.exitCode,
        stderr: result.stderr,
      },
    );
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`);

  return {
    phase,
    success: true,
    output: result.stdout,
    durationMs,
  };
}
```

### Target Implementation Pattern (from create-story.ts)

```typescript
// src/pipeline/dev-story.ts - TARGET (with SDK support)
import { OrchestratorError } from "@/errors";
import type {
  Executor,
  ExecutorMessage,
  ExecutorResult,
} from "@/executor/executor-interface";
import { createExecutor } from "@/executor/factory";
import { log } from "@/logger";
import type { PhaseOptions, PhaseResult } from "./types";

/**
 * Executes the Dev Story phase using BMAD workflow
 *
 * Uses the executor factory to select CLI or SDK mode based on
 * BMAD_USE_SDK environment variable.
 *
 * @param storyKey - Story key (e.g., "2-3-story-selector")
 * @param options - Phase execution options
 * @returns Promise resolving to phase result with optional metrics
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeDevStory(
  storyKey: string,
  options: PhaseOptions = {},
): Promise<PhaseResult> {
  const { verbose = false, cwd, storyFilePath, forceSDKMode } = options;
  const phase = "dev-story" as const;

  log.info(`Story ${storyKey}: Starting ${phase} phase`);
  const startTime = Date.now();

  // Build the prompt for BMAD workflow
  const storyPath =
    storyFilePath ?? `_bmad-output/implementation-artifacts/${storyKey}.md`;
  const prompt = `/bmad:bmm:workflows:dev-story ${storyPath} - Never commit when done`;

  // Create executor based on BMAD_USE_SDK env var (or forceSDKMode for testing)
  const executor: Executor = createExecutor({
    verbose,
    forceSDKMode,
  });

  // Collect all messages and get final result
  const messages: ExecutorMessage[] = [];
  let executorResult: ExecutorResult;

  try {
    const generator = executor.execute(prompt, { cwd, verbose });
    let iterResult = await generator.next();

    while (!iterResult.done) {
      const message = iterResult.value;
      messages.push(message);

      // Log streaming messages in verbose mode
      if (verbose) {
        if (message.type === "tool_use" && message.metadata?.toolName) {
          log.debug(`Tool: ${message.metadata.toolName}`, verbose);
        } else if (message.type === "text" && message.content) {
          // Log truncated text content
          const truncated = message.content.slice(0, 200);
          const suffix = message.content.length > 200 ? "..." : "";
          log.debug(`Message: ${truncated}${suffix}`, verbose);
        }
      }

      iterResult = await generator.next();
    }

    executorResult = iterResult.value;
  } catch (error) {
    if (error instanceof OrchestratorError) {
      throw error;
    }
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    throw new OrchestratorError(
      "PHASE_TIMEOUT",
      `Phase ${phase} failed for story ${storyKey}: ${errorMessage}`,
      { storyKey, phase },
    );
  }

  const durationMs = Date.now() - startTime;

  if (!executorResult.success) {
    log.error(
      `Story ${storyKey}: ${phase} phase failed${executorResult.exitCode !== undefined ? ` (exit: ${executorResult.exitCode})` : ""}`,
    );
    throw new OrchestratorError(
      "PHASE_TIMEOUT",
      `Phase ${phase} failed for story ${storyKey}`,
      {
        storyKey,
        phase,
        exitCode: executorResult.exitCode,
        timedOut: executorResult.timedOut,
      },
    );
  }

  // Log metrics summary if available (SDK mode)
  if (executorResult.metrics && verbose) {
    log.debug(
      `Metrics: ${executorResult.metrics.tokenUsage.input} input, ` +
        `${executorResult.metrics.tokenUsage.output} output tokens, ` +
        `$${executorResult.metrics.totalCostUsd.toFixed(4)} cost`,
      verbose,
    );
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`);

  // Build output from all text messages
  const output = messages
    .filter((m) => m.type === "text")
    .map((m) => m.content)
    .join("\n");

  return {
    phase,
    success: true,
    output,
    durationMs,
    metrics: executorResult.metrics,
  };
}
```

### Key Differences from create-story.ts

1. **Prompt Construction:** Dev Story requires `storyFilePath` parameter and adds `- Never commit when done` suffix
2. **storyFilePath Option:** Must handle both explicit path and default fallback
3. **Phase Name:** Uses `"dev-story"` instead of `"create-story"`

### Existing Infrastructure to Reuse

**From `src/executor/factory.ts`:**
- `createExecutor(options)` - Factory that returns CLI or SDK executor
- `ExecutorFactoryOptions` - Options including `forceSDKMode` for testing
- `isSDKModeEnabled()` - Checks BMAD_USE_SDK env var

**From `src/executor/executor-interface.ts`:**
- `Executor` - Unified executor interface
- `ExecutorMessage` - Message type with `type`, `content`, `metadata`
- `ExecutorResult` - Result with `success`, `messages`, `metrics`

**From `src/sdk/types.ts`:**
- `ExecutionMetrics` - Metrics type with tokenUsage, totalCostUsd, etc.

**From `src/errors.ts`:**
- `OrchestratorError` - Typed error with code PHASE_TIMEOUT

**From `src/pipeline/types.ts`:**
- `PhaseOptions` - Already has `forceSDKMode` from Story 8.1
- `PhaseResult` - Already has `metrics?: ExecutionMetrics` from Story 8.1

### Testing Strategy

**Follow exact pattern from `__tests__/pipeline/create-story.test.ts`:**

```typescript
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { OrchestratorError } from "@/errors";
import type {
  Executor,
  ExecutorMessage,
  ExecutorResult,
} from "@/executor/executor-interface";
import * as factory from "@/executor/factory";
import { log } from "@/logger";
import { executeDevStory } from "@/pipeline/dev-story";
import type { ExecutionMetrics } from "@/sdk/types";

// Use same createMockExecutor and createMockMetrics helpers from create-story.test.ts
```

**Test Categories:**
1. `exports` - Verify executeDevStory is exported
2. `executor factory integration` - Test CLI/SDK mode selection
3. `executeDevStory` - Test success/failure paths
4. `streaming messages` - Test verbose logging
5. `metrics handling` - Test SDK metrics capture
6. `error handling` - Test error wrapping
7. `output format consistency` - Test CLI/SDK output parity

### Module Structure After This Story

```
src/pipeline/
├── create-story.ts     # Migrated (Story 8.1)
├── dev-story.ts        # UPDATED - uses executor factory
├── code-review.ts      # Unchanged (Story 8.3)
├── orchestrator.ts     # Unchanged (Story 8.4)
└── types.ts            # Unchanged (already has forceSDKMode and metrics)

__tests__/pipeline/
├── create-story.test.ts   # Existing (Story 8.1)
├── dev-story.test.ts      # NEW - follows create-story.test.ts pattern
├── code-review.test.ts
└── orchestrator.test.ts
```

### Verification Checklist

Before marking complete, verify:

1. [x] `src/pipeline/dev-story.ts` imports and uses `createExecutor` from factory
2. [x] `src/pipeline/dev-story.ts` correctly constructs prompt with storyFilePath
3. [x] Streaming messages are logged with `log.debug()` in verbose mode
4. [x] Tool usage (Edit, Write, Bash) is logged when verbose
5. [x] ExecutorResult.success is used for completion detection
6. [x] ExecutorResult.metrics is included in PhaseResult
7. [x] CLI mode (BMAD_USE_SDK=false) continues to work unchanged
8. [x] Output format is consistent between CLI and SDK modes
9. [x] All tests pass
10. [x] `bun run typecheck` passes with no errors
11. [x] No `as` type casting used (except `as const`)
12. [x] No `!` non-null assertions used
13. [x] All imports use `@/` path alias for cross-module

### Previous Story Intelligence (8.1)

From Story 8.1 implementation learnings:

- **Executor factory pattern works well** - `forceSDKMode` option enables deterministic testing
- **ExecutorMessage type mapping** - CLI outputs text messages, SDK maps various message types
- **AsyncGenerator consumption** - Use `while (!iterResult.done)` pattern for streaming
- **Metrics availability** - Only SDK executor provides metrics, CLI returns undefined
- **Error handling** - Re-throw OrchestratorError, wrap unknown errors
- **Test pattern** - Use `createMockExecutor` helper function for consistent mocking

Key files from 8.1:
- `src/executor/executor-interface.ts` - Unified interface
- `src/executor/cli-executor.ts` - CLI adapter
- `src/executor/sdk-executor.ts` - SDK adapter
- `src/executor/factory.ts` - Factory with env var detection
- `src/pipeline/create-story.ts` - Reference implementation
- `__tests__/pipeline/create-story.test.ts` - Reference test pattern

### Git Intelligence

Recent commits show:
- `feat(git): add test mode safety and options to commitStory` - Test mode patterns
- `test(pipeline): improve create-story tests with type guards and coverage` - Testing patterns for pipeline phases

### Project Structure Notes

- Files follow kebab-case: `dev-story.ts`, `dev-story.test.ts`
- Cross-module imports use `@/` alias
- Tests mirror src structure in `__tests__/`
- All pipeline phases should have consistent interface

### References

- [Source: epics.md#Story 8.2: Migrate Dev Story Phase to SDK]
- [Source: architecture.md#Pipeline Execution]
- [Source: architecture.md#Error Handling Strategy]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: src/pipeline/dev-story.ts - current implementation]
- [Source: src/pipeline/create-story.ts - reference implementation]
- [Source: __tests__/pipeline/create-story.test.ts - reference test pattern]
- [Source: src/executor/factory.ts - executor factory]
- [Source: src/executor/executor-interface.ts - unified interface]
- [Source: 8-1-migrate-create-story-phase-to-sdk.md - previous story]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Test run: All 26 dev-story tests pass
- Full test suite: 779 tests pass, 0 failures
- Typecheck: Passes with no errors

### Completion Notes List

1. **Task 1-4 Complete**: Migrated `src/pipeline/dev-story.ts` from direct `executeClaudeCode` to executor factory pattern
   - Imports `createExecutor` from `@/executor/factory`
   - Uses async generator pattern for streaming messages
   - Handles CLI/SDK mode via `forceSDKMode` option
   - Preserves prompt format with storyFilePath and "Never commit when done" suffix
   - Returns metrics in PhaseResult when SDK mode

2. **Task 5 Complete**: Created comprehensive test suite in `__tests__/pipeline/dev-story.test.ts`
   - 26 tests covering all acceptance criteria
   - Tests for CLI/SDK mode selection, streaming, metrics, error handling
   - Uses `createMockExecutor` pattern from create-story.test.ts
   - All tests pass without spawning real processes

3. **Task 6 Complete**: Integration verification
   - `bun run typecheck` passes
   - `bun test` passes (779 tests, 0 failures)
   - No `as` type casting used (only `as const` which is allowed)
   - No `!` non-null assertions
   - All imports use `@/` path alias

4. **All ACs Satisfied**:
   - AC #1: Uses executor factory for CLI/SDK selection
   - AC #2: SDK mode invokes dev-story workflow via SDK
   - AC #3: Streaming messages logged with log.debug in verbose mode
   - AC #4: Tool usage (Edit, Write, Bash) tracked and logged
   - AC #5: Errors captured with full context (storyKey, phase, exitCode, timedOut)
   - AC #6: CLI mode continues to work unchanged

### File List

**Modified:**
- `src/pipeline/dev-story.ts` - Migrated to use executor factory pattern with SDK support

**Updated:**
- `__tests__/pipeline/dev-story.test.ts` - Completely rewritten with new test suite (26 tests)

