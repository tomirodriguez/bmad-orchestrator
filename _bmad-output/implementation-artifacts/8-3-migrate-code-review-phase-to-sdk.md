# Story 8.3: Migrate Code Review Phase to SDK

Status: done

## Story

As a **developer**,
I want **the Code Review phase to use SDK when enabled**,
So that **I get streaming visibility during reviews**.

## Acceptance Criteria

1. **Given** Dev Story migration from Story 8.2 **When** Code Review phase executes **Then** `src/pipeline/code-review.ts` uses executor factory to get appropriate executor

2. **Given** SDK mode enabled **When** Code Review is invoked **Then** SDK mode invokes `/bmad:bmm:workflows:code-review` via SDK query

3. **Given** verbose flag **When** SDK mode is active **Then** streaming messages are logged in real-time with `log.debug()`

4. **Given** SDK execution **When** phase completes **Then** review findings are captured from SDK messages

5. **Given** CLI mode (default) **When** Code Review phase executes **Then** existing CLI mode continues to work unchanged

## Tasks / Subtasks

- [x] Task 1: Update code-review.ts to use executor factory (AC: #1, #2, #5)
  - [x] Import `createExecutor` from `@/executor/factory`
  - [x] Import `Executor`, `ExecutorMessage`, `ExecutorResult` from `@/executor/executor-interface`
  - [x] Replace direct `executeClaudeCode` call with executor factory
  - [x] Build prompt: `/bmad:bmm:workflows:code-review ${storyPath} - Fix without asking - Commit when done`
  - [x] Call executor with prompt and options
  - [x] Preserve existing PhaseResult return format

- [x] Task 2: Implement streaming message handling (AC: #3, #4)
  - [x] Iterate over executor.execute() async generator
  - [x] Log each message with `log.debug()` in verbose mode
  - [x] Collect messages for final output construction
  - [x] Log tool_use messages with tool name when verbose
  - [x] Track Edit, Write, Bash tool usage for review visibility

- [x] Task 3: Implement completion detection and metrics capture
  - [x] Detect completion from ExecutorResult.success
  - [x] Extract metrics from ExecutorResult.metrics (SDK only)
  - [x] Log metrics summary in verbose mode if available
  - [x] Return PhaseResult with optional metrics field

- [x] Task 4: Implement enhanced error handling
  - [x] Re-throw OrchestratorError from executor
  - [x] Wrap unknown errors with full context
  - [x] Include error details from SDK hooks when available
  - [x] Preserve storyKey, phase, exitCode, timedOut in error context

- [x] Task 5: Create unit tests (All ACs)
  - [x] Rewrite `__tests__/pipeline/code-review.test.ts` following create-story.test.ts pattern:
    - [x] Test CLI mode: executeCodeReview uses CLI executor when BMAD_USE_SDK=false
    - [x] Test SDK mode: executeCodeReview uses SDK executor when BMAD_USE_SDK=true
    - [x] Test streaming: messages are logged with log.debug when verbose=true
    - [x] Test tool tracking: Edit, Write, Bash tool_use messages are logged
    - [x] Test success: returns PhaseResult with success=true on completion
    - [x] Test failure: throws OrchestratorError with PHASE_TIMEOUT on failure
    - [x] Test metrics: PhaseResult includes metrics when SDK mode
    - [x] Test output format: output is consistent between CLI and SDK modes
    - [x] Test prompt construction: includes storyFilePath and "Fix without asking - Commit when done"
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
throw new OrchestratorError('PHASE_TIMEOUT', 'Code Review phase failed', { storyKey, phase })
```

6. **Always use the leveled logger:**
```typescript
log.info(`Story ${storyKey}: Starting ${phase} phase`)
log.debug(`Tool: ${message.metadata.toolName}`, verbose)
```

### Current code-review.ts Implementation (to be migrated)

```typescript
// src/pipeline/code-review.ts - CURRENT (CLI only)
import { OrchestratorError } from "@/errors";
import { executeClaudeCode } from "@/executor/claude";
import { log } from "@/logger";
import type { PhaseOptions, PhaseResult } from "./types";

export async function executeCodeReview(
  storyKey: string,
  options: PhaseOptions = {},
): Promise<PhaseResult> {
  const { verbose = false, cwd, storyFilePath } = options;
  const phase = "code-review" as const;

  log.info(`Story ${storyKey}: Starting ${phase} phase`);
  const startTime = Date.now();

  const storyPath =
    storyFilePath ?? `_bmad-output/implementation-artifacts/${storyKey}.md`;
  const prompt = `/bmad:bmm:workflows:code-review ${storyPath} - Fix without asking - Commit when done`;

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
// src/pipeline/code-review.ts - TARGET (with SDK support)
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
 * Executes the Code Review phase using BMAD workflow
 *
 * Uses the executor factory to select CLI or SDK mode based on
 * BMAD_USE_SDK environment variable.
 *
 * @param storyKey - Story key (e.g., "2-3-story-selector")
 * @param options - Phase execution options
 * @returns Promise resolving to phase result with optional metrics
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCodeReview(
  storyKey: string,
  options: PhaseOptions = {},
): Promise<PhaseResult> {
  const { verbose = false, cwd, storyFilePath, forceSDKMode } = options;
  const phase = "code-review" as const;

  log.info(`Story ${storyKey}: Starting ${phase} phase`);
  const startTime = Date.now();

  // Build the prompt for BMAD workflow
  const storyPath =
    storyFilePath ?? `_bmad-output/implementation-artifacts/${storyKey}.md`;
  const prompt = `/bmad:bmm:workflows:code-review ${storyPath} - Fix without asking - Commit when done`;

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

1. **Prompt Construction:** Code Review requires `storyFilePath` parameter and includes `- Fix without asking - Commit when done` suffix
2. **storyFilePath Option:** Must handle both explicit path and default fallback
3. **Phase Name:** Uses `"code-review"` instead of `"create-story"`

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
import { executeCodeReview } from "@/pipeline/code-review";
import type { ExecutionMetrics } from "@/sdk/types";

// Use same createMockExecutor and createMockMetrics helpers from create-story.test.ts
```

**Test Categories:**
1. `exports` - Verify executeCodeReview is exported
2. `executor factory integration` - Test CLI/SDK mode selection
3. `executeCodeReview` - Test success/failure paths
4. `streaming messages` - Test verbose logging
5. `metrics handling` - Test SDK metrics capture
6. `error handling` - Test error wrapping
7. `output format consistency` - Test CLI/SDK output parity
8. `prompt construction` - Test storyFilePath and auto-fix instruction

**Additional tests for code-review specific behavior:**
- Test that prompt includes `Fix without asking - Commit when done`
- Test custom storyFilePath is respected

### Module Structure After This Story

```
src/pipeline/
├── create-story.ts     # Migrated (Story 8.1)
├── dev-story.ts        # Migrated (Story 8.2)
├── code-review.ts      # UPDATED - uses executor factory
├── orchestrator.ts     # Unchanged (Story 8.4)
└── types.ts            # Unchanged (already has forceSDKMode and metrics)

__tests__/pipeline/
├── create-story.test.ts   # Existing (Story 8.1)
├── dev-story.test.ts      # Existing (Story 8.2)
├── code-review.test.ts    # REWRITTEN - follows create-story.test.ts pattern
└── orchestrator.test.ts
```

### Verification Checklist

Before marking complete, verify:

1. [ ] `src/pipeline/code-review.ts` imports and uses `createExecutor` from factory
2. [ ] `src/pipeline/code-review.ts` correctly constructs prompt with storyFilePath
3. [ ] Prompt includes `- Fix without asking - Commit when done` suffix
4. [ ] Streaming messages are logged with `log.debug()` in verbose mode
5. [ ] Tool usage (Edit, Write, Bash) is logged when verbose
6. [ ] ExecutorResult.success is used for completion detection
7. [ ] ExecutorResult.metrics is included in PhaseResult
8. [ ] CLI mode (BMAD_USE_SDK=false) continues to work unchanged
9. [ ] Output format is consistent between CLI and SDK modes
10. [ ] All tests pass
11. [ ] `bun run typecheck` passes with no errors
12. [ ] No `as` type casting used (except `as const`)
13. [ ] No `!` non-null assertions used
14. [ ] All imports use `@/` path alias for cross-module

### Previous Story Intelligence (8.2)

From Story 8.2 implementation learnings:

- **Executor factory pattern works well** - `forceSDKMode` option enables deterministic testing
- **ExecutorMessage type mapping** - CLI outputs text messages, SDK maps various message types
- **AsyncGenerator consumption** - Use `while (!iterResult.done)` pattern for streaming
- **Metrics availability** - Only SDK executor provides metrics, CLI returns undefined
- **Error handling** - Re-throw OrchestratorError, wrap unknown errors
- **Test pattern** - Use `createMockExecutor` helper function for consistent mocking
- **All 26 tests passed** - Comprehensive coverage pattern works

Key files from 8.2:
- `src/pipeline/dev-story.ts` - Nearly identical pattern to what code-review needs
- `__tests__/pipeline/dev-story.test.ts` - 26 tests showing full coverage approach

### Git Intelligence

Recent commits show:
- `refactor(cli): rename bmad- prefixed commands to simpler names` - CLI command naming
- `feat(pipeline): migrate dev-story phase to use executor factory` - Exact same pattern needed
- `feat(git): add test mode safety and options to commitStory` - Test mode patterns
- `test(pipeline): improve create-story tests with type guards and coverage` - Testing patterns

### Project Structure Notes

- Files follow kebab-case: `code-review.ts`, `code-review.test.ts`
- Cross-module imports use `@/` alias
- Tests mirror src structure in `__tests__/`
- All pipeline phases should have consistent interface

### References

- [Source: epics.md#Story 8.3: Migrate Code Review Phase to SDK]
- [Source: architecture.md#Pipeline Execution]
- [Source: architecture.md#Error Handling Strategy]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: src/pipeline/code-review.ts - current implementation]
- [Source: src/pipeline/create-story.ts - reference implementation]
- [Source: src/pipeline/dev-story.ts - reference implementation (nearly identical)]
- [Source: __tests__/pipeline/create-story.test.ts - reference test pattern]
- [Source: __tests__/pipeline/dev-story.test.ts - reference test pattern]
- [Source: src/executor/factory.ts - executor factory]
- [Source: src/executor/executor-interface.ts - unified interface]
- [Source: 8-2-migrate-dev-story-phase-to-sdk.md - previous story]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

### Completion Notes List

- Migrated `src/pipeline/code-review.ts` from direct `executeClaudeCode` call to executor factory pattern
- Implemented streaming message handling with verbose logging support
- Added metrics capture from SDK executor (when available)
- Enhanced error handling with proper OrchestratorError wrapping
- Rewrote test file with 28 comprehensive tests covering all ACs
- All 796 project tests passing, typecheck passes
- No forbidden `as` casting or `!` non-null assertions used
- All imports use `@/` path alias

### File List

- `src/pipeline/code-review.ts` - Updated to use executor factory pattern
- `__tests__/pipeline/code-review.test.ts` - Rewritten with 28 tests following dev-story.test.ts pattern

### Change Log

- 2026-01-23: Migrated code-review phase to SDK executor factory pattern (Story 8.3)
- 2026-01-23: Code Review completed - All ACs validated, 28 tests passing, status → done

