# Story 8.1: Migrate Create Story Phase to SDK

Status: ready-for-dev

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

- [ ] Task 1: Update create-story.ts to use executor factory (AC: #1, #2, #6)
  - [ ] Import `createExecutor` from `@/executor/factory`
  - [ ] Import `Executor`, `ExecutorMessage`, `ExecutorResult` from `@/executor/executor-interface`
  - [ ] Replace direct `executeClaudeCode` call with executor factory
  - [ ] Build prompt: `/bmad:bmm:workflows:create-story ${storyKey}`
  - [ ] Call executor with prompt and options
  - [ ] Preserve existing PhaseResult return format

- [ ] Task 2: Implement streaming message handling (AC: #3)
  - [ ] Iterate over executor.execute() async generator
  - [ ] Log each message with `log.debug()` in verbose mode
  - [ ] Collect messages for final output construction
  - [ ] Log tool_use messages with tool name when verbose

- [ ] Task 3: Implement completion detection and metrics capture (AC: #4, #5)
  - [ ] Detect completion from ExecutorResult.success
  - [ ] Extract metrics from ExecutorResult.metrics (SDK only)
  - [ ] Log metrics summary in verbose mode if available
  - [ ] Return PhaseResult with optional metrics field

- [ ] Task 4: Update PhaseResult type for metrics (AC: #5, #7)
  - [ ] Add optional `metrics?: ExecutionMetrics` field to PhaseResult type in `src/pipeline/types.ts`
  - [ ] Ensure PhaseResult structure is consistent between CLI and SDK modes
  - [ ] Document the new field with JSDoc

- [ ] Task 5: Create unit tests (All ACs)
  - [ ] Create/update `__tests__/pipeline/create-story.test.ts`:
    - [ ] Test CLI mode: executeCreateStory uses CLI executor when BMAD_USE_SDK=false
    - [ ] Test SDK mode: executeCreateStory uses SDK executor when BMAD_USE_SDK=true
    - [ ] Test streaming: messages are logged with log.debug when verbose=true
    - [ ] Test success: returns PhaseResult with success=true on completion
    - [ ] Test failure: throws OrchestratorError with PHASE_TIMEOUT on failure
    - [ ] Test metrics: PhaseResult includes metrics when SDK mode
    - [ ] Test output format: output is consistent between CLI and SDK modes
  - [ ] Mock executor factory to avoid real process spawning
  - [ ] Test with forceSDKMode option for deterministic mode testing

- [ ] Task 6: Integration verification (All ACs)
  - [ ] Run `bun run typecheck` - must pass
  - [ ] Run `bun test` - all tests must pass
  - [ ] Verify CLI mode: `BMAD_USE_SDK=false` runs existing behavior
  - [ ] Verify SDK mode: `BMAD_USE_SDK=true` uses SDK executor
  - [ ] Verify no `as` type casting used
  - [ ] Verify no `!` non-null assertions used
  - [ ] Verify all imports use `@/` path alias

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

1. [ ] `src/pipeline/create-story.ts` imports and uses `createExecutor` from factory
2. [ ] `src/pipeline/types.ts` has `forceSDKMode` in PhaseOptions
3. [ ] `src/pipeline/types.ts` has `metrics?: ExecutionMetrics` in PhaseResult
4. [ ] Streaming messages are logged with `log.debug()` in verbose mode
5. [ ] ExecutorResult.success is used for completion detection
6. [ ] ExecutorResult.metrics is included in PhaseResult
7. [ ] CLI mode (BMAD_USE_SDK=false) continues to work unchanged
8. [ ] Output format is consistent between CLI and SDK modes
9. [ ] All tests pass
10. [ ] `bun run typecheck` passes with no errors
11. [ ] No `as` type casting used
12. [ ] No `!` non-null assertions used
13. [ ] All imports use `@/` path alias for cross-module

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

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List

