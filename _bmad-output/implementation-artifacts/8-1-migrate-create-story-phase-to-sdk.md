# Story 8.1: Migrate Create Story Phase to SDK

Status: done

## Story

As a **developer**,
I want **the Create Story phase to use SDK when enabled**,
So that **I get streaming visibility during story creation**.

## Acceptance Criteria

1. **Given** feature flag from Story 7.5 **When** Create Story phase executes **Then** `src/pipeline/create-story.ts` uses executor factory to get appropriate executor

2. **Given** SDK mode enabled **When** Create Story is invoked **Then** SDK mode invokes `/bmad:bmm:workflows:create-story` via SDK query

3. **Given** verbose flag **When** SDK mode is active **Then** streaming messages are logged in real-time with `log.debug()`

4. **Given** SDK execution **When** phase completes **Then** completion is detected from SDK result message

5. **Given** SDK execution **When** phase completes **Then** metrics are captured for the phase execution

6. **Given** CLI mode (default) **When** Create Story phase executes **Then** existing CLI mode continues to work unchanged

7. **Given** either mode **When** phase completes **Then** phase output format is identical between CLI and SDK modes

## Tasks / Subtasks

- [x] Task 1: Update create-story.ts to use executor factory (AC: #1, #2, #6)
  - [x] Import `createExecutor` from `@/executor/factory`
  - [x] Import `Executor`, `ExecutorMessage`, `ExecutorResult` from `@/executor/executor-interface`
  - [x] Replace direct `executeClaudeCode` call with executor factory
  - [x] Build prompt: `/bmad:bmm:workflows:create-story ${storyKey}`
  - [x] Call executor with prompt and options
  - [x] Preserve existing PhaseResult return format

- [x] Task 2: Implement streaming message handling (AC: #3)
  - [x] Iterate over executor.execute() async generator
  - [x] Log each message with `log.debug()` in verbose mode
  - [x] Collect messages for final output construction
  - [x] Log tool_use messages with tool name when verbose

- [x] Task 3: Implement completion detection and metrics capture (AC: #4, #5)
  - [x] Detect completion from ExecutorResult.success
  - [x] Extract metrics from ExecutorResult.metrics (SDK only)
  - [x] Log metrics summary in verbose mode if available
  - [x] Return PhaseResult with optional metrics field

- [x] Task 4: Update PhaseResult type for metrics (AC: #5, #7)
  - [x] Add optional `metrics?: ExecutionMetrics` field to PhaseResult type in `src/pipeline/types.ts`
  - [x] Ensure PhaseResult structure is consistent between CLI and SDK modes
  - [x] Document the new field with JSDoc

- [x] Task 5: Create unit tests (All ACs)
  - [x] Create/update `__tests__/pipeline/create-story.test.ts`:
    - [x] Test CLI mode: executeCreateStory uses CLI executor when BMAD_USE_SDK=false
    - [x] Test SDK mode: executeCreateStory uses SDK executor when BMAD_USE_SDK=true
    - [x] Test streaming: messages are logged with log.debug when verbose=true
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
throw new OrchestratorError('PHASE_TIMEOUT', 'Create Story phase failed', { storyKey, phase })
```

6. **Always use the leveled logger:**
```typescript
log.info(`Story ${storyKey}: Starting ${phase} phase`)
log.debug(`Message: ${message.content}`, verbose)
```

### Current create-story.ts Implementation

```typescript
// src/pipeline/create-story.ts - CURRENT (to be updated)
import { OrchestratorError } from "@/errors";
import { executeClaudeCode } from "@/executor/claude";
import { log } from "@/logger";
import type { PhaseOptions, PhaseResult } from "./types";

export async function executeCreateStory(
  storyKey: string,
  options: PhaseOptions = {},
): Promise<PhaseResult> {
  const { verbose = false, cwd } = options;
  const phase = "create-story" as const;

  log.info(`Story ${storyKey}: Starting ${phase} phase`);
  const startTime = Date.now();

  const prompt = `/bmad:bmm:workflows:create-story ${storyKey}`;
  const result = await executeClaudeCode(prompt, { verbose, cwd });

  const durationMs = Date.now() - startTime;

  if (!result.success) {
    log.error(`Story ${storyKey}: ${phase} phase failed (exit: ${result.exitCode})`);
    throw new OrchestratorError(
      "PHASE_TIMEOUT",
      `Phase ${phase} failed for story ${storyKey}`,
      { storyKey, phase, exitCode: result.exitCode, stderr: result.stderr },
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

### Target Implementation Pattern

```typescript
// src/pipeline/create-story.ts - TARGET (with SDK support)
import { OrchestratorError } from "@/errors";
import { createExecutor, type ExecutorFactoryOptions } from "@/executor/factory";
import type { ExecutorMessage, ExecutorResult } from "@/executor/executor-interface";
import { log } from "@/logger";
import type { PhaseOptions, PhaseResult } from "./types";

/**
 * Executes the Create Story phase using BMAD workflow
 *
 * Uses the executor factory to select CLI or SDK mode based on
 * BMAD_USE_SDK environment variable.
 *
 * @param storyKey - Story key (e.g., "2-3-story-selector")
 * @param options - Phase execution options
 * @returns Promise resolving to phase result with optional metrics
 * @throws {OrchestratorError} With code PHASE_TIMEOUT if phase fails
 */
export async function executeCreateStory(
  storyKey: string,
  options: PhaseOptions = {},
): Promise<PhaseResult> {
  const { verbose = false, cwd, forceSDKMode } = options;
  const phase = "create-story" as const;

  log.info(`Story ${storyKey}: Starting ${phase} phase`);
  const startTime = Date.now();

  // Build the prompt for BMAD workflow
  const prompt = `/bmad:bmm:workflows:create-story ${storyKey}`;

  // Create executor based on BMAD_USE_SDK env var (or forceSDKMode for testing)
  const executorOptions: ExecutorFactoryOptions = {
    verbose,
    forceSDKMode,
  };
  const executor = createExecutor(executorOptions);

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
        if (message.type === 'tool_use' && message.metadata?.toolName) {
          log.debug(`Tool: ${message.metadata.toolName}`, verbose);
        } else if (message.type === 'text' && message.content) {
          // Log truncated text content
          const truncated = message.content.slice(0, 200);
          log.debug(`Message: ${truncated}${message.content.length > 200 ? '...' : ''}`, verbose);
        }
      }

      iterResult = await generator.next();
    }

    executorResult = iterResult.value;
  } catch (error) {
    if (error instanceof OrchestratorError) {
      throw error;
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    throw new OrchestratorError(
      'PHASE_TIMEOUT',
      `Phase ${phase} failed for story ${storyKey}: ${errorMessage}`,
      { storyKey, phase },
    );
  }

  const durationMs = Date.now() - startTime;

  if (!executorResult.success) {
    log.error(`Story ${storyKey}: ${phase} phase failed`);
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
      verbose
    );
  }

  log.info(`Story ${storyKey}: ${phase} phase complete (${durationMs}ms)`);

  // Build output from all text messages
  const output = messages
    .filter(m => m.type === 'text')
    .map(m => m.content)
    .join('\n');

  return {
    phase,
    success: true,
    output,
    durationMs,
    metrics: executorResult.metrics,
  };
}
```

### PhaseOptions Extension

The `PhaseOptions` interface needs a `forceSDKMode` option for testing:

```typescript
// src/pipeline/types.ts - Add to PhaseOptions
export interface PhaseOptions {
  verbose?: boolean;
  cwd?: string;
  /** Override SDK mode detection (for testing) */
  forceSDKMode?: boolean;
}
```

### PhaseResult Extension

The `PhaseResult` interface needs an optional metrics field:

```typescript
// src/pipeline/types.ts - Add to PhaseResult
import type { ExecutionMetrics } from "@/sdk/types";

export interface PhaseResult {
  phase: Phase;
  success: boolean;
  output: string;
  durationMs: number;
  /** Execution metrics (SDK mode only) */
  metrics?: ExecutionMetrics;
}
```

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

### Testing Strategy

**Unit Tests - Mode Selection:**
```typescript
describe('executeCreateStory', () => {
  test('uses CLI executor when BMAD_USE_SDK=false', async () => {
    // Mock createExecutor to verify CLI mode selected
    const mockExecutor = createMockExecutor({ success: true });
    vi.spyOn(factory, 'createExecutor').mockReturnValue(mockExecutor);

    await executeCreateStory('1-1-test', { forceSDKMode: false });

    expect(factory.createExecutor).toHaveBeenCalledWith(
      expect.objectContaining({ forceSDKMode: false })
    );
  });

  test('uses SDK executor when BMAD_USE_SDK=true', async () => {
    const mockExecutor = createMockExecutor({ success: true, metrics: mockMetrics });
    vi.spyOn(factory, 'createExecutor').mockReturnValue(mockExecutor);

    const result = await executeCreateStory('1-1-test', { forceSDKMode: true });

    expect(result.metrics).toBeDefined();
  });
});
```

**Unit Tests - Streaming:**
```typescript
test('logs streaming messages in verbose mode', async () => {
  const mockExecutor = createMockExecutor({
    success: true,
    messages: [
      { type: 'text', content: 'Hello world' },
      { type: 'tool_use', content: '', metadata: { toolName: 'Write' } },
    ]
  });
  vi.spyOn(factory, 'createExecutor').mockReturnValue(mockExecutor);
  const logSpy = vi.spyOn(log, 'debug');

  await executeCreateStory('1-1-test', { verbose: true });

  expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('Hello world'), true);
  expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('Tool: Write'), true);
});
```

### Module Structure After This Story

```
src/pipeline/
├── create-story.ts     # UPDATED - uses executor factory
├── dev-story.ts        # Unchanged (Story 8.2)
├── code-review.ts      # Unchanged (Story 8.3)
├── orchestrator.ts     # Unchanged (Story 8.4)
└── types.ts            # UPDATED - PhaseResult with metrics

__tests__/pipeline/
├── create-story.test.ts   # UPDATED - new tests for SDK mode
├── dev-story.test.ts
├── code-review.test.ts
└── orchestrator.test.ts
```

### Verification Checklist

Before marking complete, verify:

1. [x] `src/pipeline/create-story.ts` imports and uses `createExecutor` from factory
2. [x] `src/pipeline/types.ts` has `forceSDKMode` in PhaseOptions
3. [x] `src/pipeline/types.ts` has `metrics?: ExecutionMetrics` in PhaseResult
4. [x] Streaming messages are logged with `log.debug()` in verbose mode
5. [x] ExecutorResult.success is used for completion detection
6. [x] ExecutorResult.metrics is included in PhaseResult
7. [x] CLI mode (BMAD_USE_SDK=false) continues to work unchanged
8. [x] Output format is consistent between CLI and SDK modes
9. [x] All tests pass (764 tests, 23 in create-story.test.ts)
10. [x] `bun run typecheck` passes with no errors
11. [x] No `as` type casting used (except `as const` and type guards in tests)
12. [x] No `!` non-null assertions used
13. [x] All imports use `@/` path alias for cross-module

### Previous Story Intelligence (7.5)

From Story 7.5 implementation learnings:

- **Executor factory pattern works well** - `forceSDKMode` option enables deterministic testing
- **ExecutorMessage type mapping** - CLI outputs text messages, SDK maps various message types
- **AsyncGenerator consumption** - Use `while (!iterResult.done)` pattern for streaming
- **Metrics availability** - Only SDK executor provides metrics, CLI returns undefined
- **Error handling** - Re-throw OrchestratorError, wrap unknown errors

Key files created in 7.5:
- `src/executor/executor-interface.ts` - Unified interface
- `src/executor/cli-executor.ts` - CLI adapter
- `src/executor/sdk-executor.ts` - SDK adapter
- `src/executor/factory.ts` - Factory with env var detection

### References

- [Source: epics.md#Story 8.1: Migrate Create Story Phase to SDK]
- [Source: architecture.md#Pipeline Execution]
- [Source: architecture.md#Error Handling Strategy]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: src/pipeline/create-story.ts - current implementation]
- [Source: src/executor/factory.ts - executor factory]
- [Source: src/executor/executor-interface.ts - unified interface]
- [Source: 7-5-feature-flag-cli-rollback.md - previous story]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - No issues encountered during implementation.

### Completion Notes List

- **Task 1-3 (create-story.ts):** Replaced direct `executeClaudeCode` call with executor factory pattern. Now uses `createExecutor()` from `@/executor/factory` to dynamically select CLI or SDK executor based on `BMAD_USE_SDK` env var. Implemented async generator consumption with `while (!iterResult.done)` pattern for streaming messages.

- **Task 2 (Streaming):** Added verbose mode streaming with `log.debug()` for text messages (truncated to 200 chars) and tool_use messages (displaying tool name). Messages are collected during iteration for final output construction.

- **Task 3 (Metrics):** Completion detection uses `ExecutorResult.success`. Metrics from SDK mode are captured and logged in verbose mode showing input/output tokens and cost.

- **Task 4 (Types):** Updated `src/pipeline/types.ts`:
  - Added `import type { ExecutionMetrics }` from `@/sdk/types`
  - Added `metrics?: ExecutionMetrics` to PhaseResult
  - Added `forceSDKMode?: boolean` to PhaseOptions

- **Task 5 (Tests):** Rewrote `__tests__/pipeline/create-story.test.ts` with 22 tests covering:
  - Executor factory integration (CLI/SDK mode selection)
  - Streaming message handling
  - Metrics capture and logging
  - Error handling (re-throw OrchestratorError, wrap unknown errors)
  - Output format consistency between modes

- **Task 6 (Verification):** All 764 tests pass, typecheck passes, no `as` casting (except `as const`), no `!` assertions, all cross-module imports use `@/` alias.

### File List

- `src/pipeline/create-story.ts` (MODIFIED) - Updated to use executor factory
- `src/pipeline/types.ts` (MODIFIED) - Added metrics to PhaseResult, forceSDKMode to PhaseOptions
- `__tests__/pipeline/create-story.test.ts` (MODIFIED) - Rewrote tests for executor factory with 23 tests

### Change Log

- 2026-01-23: Migrated create-story phase to use executor factory pattern for CLI/SDK mode switching
- 2026-01-23: [Code Review] Fixed unused import, replaced `as` casting with type guards in tests, added test for non-Error thrown values, used fixed dates for deterministic tests

