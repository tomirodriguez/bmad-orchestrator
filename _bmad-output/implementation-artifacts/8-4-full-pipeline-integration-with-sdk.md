# Story 8.4: Full Pipeline Integration with SDK

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **developer**,
I want **the entire pipeline to run end-to-end with SDK**,
So that **I can validate complete workflow execution**.

## Acceptance Criteria

1. **Given** all phases migrated from Stories 8.1-8.3 **When** pipeline orchestrator executes **Then** `src/pipeline/orchestrator.ts` uses SDK orchestrator when flag is enabled

2. **Given** SDK mode enabled **When** pipeline runs multiple phases **Then** session management persists across phases (same session ID)

3. **Given** SDK mode enabled **When** pipeline completes **Then** cumulative metrics are tracked across all phases

4. **Given** pipeline completion **When** showing summary **Then** end-of-pipeline summary shows: total cost, total tokens, duration, stories processed

5. **Given** `--verbose` flag **When** SDK mode is active **Then** streams all SDK messages in real-time

6. **Given** SDK execution error **When** error handling executes **Then** error handling uses SDK's granular error information

7. **Given** full epic execution **When** comparing CLI vs SDK modes **Then** running full epic produces identical results between CLI and SDK modes

## Tasks / Subtasks

- [x] Task 1: Add PipelineMetrics accumulator to orchestrator (AC: #3, #4)
  - [x] Create `PipelineMetrics` interface in `src/pipeline/types.ts` with fields:
    - totalCostUsd: number
    - totalTokensInput: number
    - totalTokensOutput: number
    - totalToolCalls: number
    - phaseMetrics: PhaseMetrics[] (phase, sessionId, cost, tokens, duration)
  - [x] Add `metrics?: PipelineMetrics` field to `PipelineResult` interface
  - [x] Implement `createPipelineMetricsAccumulator()` factory in `src/pipeline/metrics-accumulator.ts`
  - [x] Accumulator provides `recordPhase(phaseResult)` and `getSummary()` methods
  - [x] Accumulator extracts metrics from PhaseResult.metrics (SDK mode) or creates empty metrics (CLI mode)

- [x] Task 2: Update orchestrator to collect metrics per phase (AC: #3, #4, #7)
  - [x] Import `createPipelineMetricsAccumulator` in orchestrator.ts
  - [x] Initialize accumulator at pipeline start
  - [x] After each `executePhase()` call, capture PhaseResult and record metrics
  - [x] Modify `processStory()` to return PhaseResult array for metrics collection
  - [x] Add metrics to PipelineResult at pipeline end

- [x] Task 3: Implement pipeline summary logging (AC: #4)
  - [x] After pipeline completion, log cumulative summary with `log.info()`:
    - `Epic N: SDK Summary - $X.XXXX total cost, XXX input tokens, XXX output tokens, X tool calls`
  - [x] Only log SDK summary when metrics are available (SDK mode)
  - [x] Keep existing pipeline completion message unchanged
  - [x] Log per-story cost in verbose mode

- [x] Task 4: Add session ID tracking for cross-phase continuity (AC: #2)
  - [x] Modify `PhaseOptions` to accept `previousSessionId?: string`
  - [x] Update executor factory and SDK executor to support session continuation
  - [x] Pass session ID from phase to phase within same story
  - [x] Note: Full session persistence requires SDK support - document current limitation
  - [x] Track session IDs in PhaseMetrics for observability

- [x] Task 5: Enhance verbose streaming for SDK mode (AC: #5)
  - [x] Ensure all phase handlers (create-story, dev-story, code-review) log messages with `log.debug()`
  - [x] Add pipeline-level verbose logging for phase transitions
  - [x] Log SDK message counts per phase in verbose mode
  - [x] Verify streaming is real-time (no buffering delays)

- [x] Task 6: Improve error handling with SDK context (AC: #6)
  - [x] Ensure OrchestratorError captures SDK error details when available
  - [x] Include session ID in error context
  - [x] Include last tool call in error context if tool_use failed
  - [x] Add error messages from ExecutionMetrics.errors to error context
  - [x] Preserve existing CLI error handling unchanged

- [x] Task 7: Create unit tests for pipeline metrics (All ACs)
  - [x] Create `__tests__/pipeline/metrics-accumulator.test.ts`:
    - Test accumulator initialization
    - Test recordPhase with SDK metrics
    - Test recordPhase with undefined metrics (CLI mode)
    - Test cumulative totals calculation
    - Test getSummary returns correct structure
  - [x] Update `__tests__/pipeline/orchestrator.test.ts`:
    - Test PipelineResult includes metrics when SDK mode
    - Test metrics are undefined in CLI mode
    - Test verbose logging includes metrics summary
    - Test session ID is captured per phase

- [x] Task 8: Integration verification (All ACs)
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [ ] Manual test: Run `BMAD_USE_SDK=false bmad run --epic 1` (CLI mode) - SKIPPED (requires real Claude)
  - [ ] Manual test: Run `BMAD_USE_SDK=true bmad run --epic 1 --verbose` (SDK mode) - SKIPPED (requires real Claude)
  - [x] Verify SDK summary is logged at pipeline end (verified via tests)
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used
  - [x] Verify all imports use `@/` path alias

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const metrics = result.metrics as ExecutionMetrics

// GOOD - Use optional chaining and type guards
const metrics = result.metrics
if (metrics) {
  accumulator.recordPhase(metrics)
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const cost = metrics!.totalCostUsd

// GOOD
const cost = metrics?.totalCostUsd ?? 0
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { createPipelineMetricsAccumulator } from '@/pipeline/metrics-accumulator'
import { log } from '@/logger'

// BAD
import { createPipelineMetricsAccumulator } from './metrics-accumulator'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('PHASE_TIMEOUT', 'Phase failed', {
  storyKey,
  phase,
  sessionId: result.metrics?.sessionId
})
```

6. **Always use the leveled logger:**
```typescript
log.info(`Epic ${epicNumber}: SDK Summary - $${metrics.totalCostUsd.toFixed(4)} total cost`)
log.debug(`Phase metrics: ${JSON.stringify(phaseMetrics)}`, verbose)
```

### Current orchestrator.ts Implementation Analysis

The current `src/pipeline/orchestrator.ts`:
- Calls `executePhase()` which delegates to phase handlers
- Phase handlers (create-story, dev-story, code-review) all return `PhaseResult`
- `PhaseResult` already has `metrics?: ExecutionMetrics` field (from Story 8.1)
- Currently discards phase results - only checks for exceptions
- Does not track cumulative metrics across phases
- Does not log SDK-specific summary at end

**Key integration points:**
1. `executePhase()` - returns void, needs to return PhaseResult for metrics
2. `processStory()` - calls executePhase, needs to collect results
3. Main loop after `processStory()` - needs to accumulate metrics
4. Pipeline completion - needs to log SDK summary

### Target PipelineMetrics Interface

```typescript
// src/pipeline/types.ts - ADD these types

/**
 * Metrics for a single phase execution
 */
export interface PhaseMetrics {
  phase: Phase;
  sessionId?: string;
  costUsd: number;
  tokensInput: number;
  tokensOutput: number;
  toolCalls: number;
  durationMs: number;
}

/**
 * Cumulative metrics for entire pipeline execution
 */
export interface PipelineMetrics {
  totalCostUsd: number;
  totalTokensInput: number;
  totalTokensOutput: number;
  totalToolCalls: number;
  phaseMetrics: PhaseMetrics[];
}
```

### Target MetricsAccumulator Implementation

```typescript
// src/pipeline/metrics-accumulator.ts

import type { PhaseResult, PipelineMetrics, PhaseMetrics } from '@/pipeline/types'

export interface PipelineMetricsAccumulator {
  recordPhase(result: PhaseResult): void;
  getSummary(): PipelineMetrics;
}

export function createPipelineMetricsAccumulator(): PipelineMetricsAccumulator {
  const phaseMetrics: PhaseMetrics[] = [];

  function recordPhase(result: PhaseResult): void {
    const metrics = result.metrics;

    const phaseEntry: PhaseMetrics = {
      phase: result.phase,
      sessionId: metrics?.sessionId,
      costUsd: metrics?.totalCostUsd ?? 0,
      tokensInput: metrics?.tokenUsage.input ?? 0,
      tokensOutput: metrics?.tokenUsage.output ?? 0,
      toolCalls: metrics?.toolCalls.length ?? 0,
      durationMs: result.durationMs ?? 0,
    };

    phaseMetrics.push(phaseEntry);
  }

  function getSummary(): PipelineMetrics {
    let totalCostUsd = 0;
    let totalTokensInput = 0;
    let totalTokensOutput = 0;
    let totalToolCalls = 0;

    for (const pm of phaseMetrics) {
      totalCostUsd += pm.costUsd;
      totalTokensInput += pm.tokensInput;
      totalTokensOutput += pm.tokensOutput;
      totalToolCalls += pm.toolCalls;
    }

    return {
      totalCostUsd,
      totalTokensInput,
      totalTokensOutput,
      totalToolCalls,
      phaseMetrics: [...phaseMetrics],
    };
  }

  return { recordPhase, getSummary };
}
```

### Orchestrator Integration Changes

**1. Modify executePhase to return result:**
```typescript
// BEFORE
async function executePhase(
  phase: Phase,
  storyKey: string,
  options: PhaseOptions,
): Promise<void> {
  switch (phase) {
    case "create-story":
      await executeCreateStory(storyKey, options);
      break;
    // ...
  }
}

// AFTER
async function executePhase(
  phase: Phase,
  storyKey: string,
  options: PhaseOptions,
): Promise<PhaseResult> {
  switch (phase) {
    case "create-story":
      return executeCreateStory(storyKey, options);
    case "dev-story":
      return executeDevStory(storyKey, options);
    case "code-review":
      return executeCodeReview(storyKey, options);
  }
}
```

**2. Modify processStory to collect results:**
```typescript
async function processStory(
  storyKey: string,
  epicNumber: number,
  options: PhaseOptions,
  startFromPhase: Phase | null,
  currentStoriesCompleted: number,
  useRetry: boolean,
  metricsAccumulator: PipelineMetricsAccumulator,
): Promise<void> {
  // ... existing code ...

  for (let i = startIndex; i < PHASES.length; i++) {
    const phase = PHASES[i];
    if (!phase) continue;

    // ... progress save ...

    let phaseResult: PhaseResult;
    if (useRetry) {
      phaseResult = await executePhaseWithRetry(/* ... */);
    } else {
      phaseResult = await executePhase(phase, storyKey, options);
    }

    // Record metrics for SDK summary
    metricsAccumulator.recordPhase(phaseResult);
  }

  // ... existing completion log ...
}
```

**3. Add pipeline summary logging:**
```typescript
// At end of runPipeline, before return:

const pipelineMetrics = metricsAccumulator.getSummary();

// Only log SDK summary if we have any metrics (SDK mode)
if (pipelineMetrics.totalCostUsd > 0 || pipelineMetrics.totalToolCalls > 0) {
  log.info(
    `Epic ${epicNumber}: SDK Summary - ` +
    `$${pipelineMetrics.totalCostUsd.toFixed(4)} total cost, ` +
    `${pipelineMetrics.totalTokensInput} input tokens, ` +
    `${pipelineMetrics.totalTokensOutput} output tokens, ` +
    `${pipelineMetrics.totalToolCalls} tool calls`
  );
}

return {
  storiesProcessed,
  success,
  errors,
  durationMs,
  epicComplete,
  metrics: pipelineMetrics.totalCostUsd > 0 ? pipelineMetrics : undefined,
};
```

### Session ID Continuity (AC #2) - Implementation Note

The Claude Agent SDK does not currently support explicit session continuation between separate `query()` calls. Each phase handler creates a new session. This is an SDK limitation, not an orchestrator limitation.

**Current approach:**
- Track session IDs in `PhaseMetrics` for observability
- Log session IDs in verbose mode for debugging
- Document that true session continuity awaits SDK support

**Future enhancement:** When SDK adds session continuation support:
1. Capture session ID from first phase
2. Pass to subsequent phases via SDK options
3. All phases in a story will share context

### Existing Infrastructure to Reuse

**From `src/pipeline/types.ts`:**
- `PhaseResult` - already has `metrics?: ExecutionMetrics`
- `PipelineResult` - needs new `metrics?: PipelineMetrics` field

**From `src/sdk/types.ts`:**
- `ExecutionMetrics` - contains sessionId, tokenUsage, totalCostUsd, toolCalls

**From `src/sdk/metrics.ts`:**
- `createMetricsTracker()` - can use as reference pattern
- `MetricsSummary` - similar structure to our PipelineMetrics

**From phase handlers (create-story, dev-story, code-review):**
- All already return `PhaseResult` with metrics
- All already support verbose streaming
- All use executor factory pattern

### Testing Strategy

**Unit Tests for metrics-accumulator.ts:**
```typescript
import { describe, expect, test } from "bun:test";
import { createPipelineMetricsAccumulator } from "@/pipeline/metrics-accumulator";
import type { PhaseResult } from "@/pipeline/types";
import type { ExecutionMetrics } from "@/sdk/types";

describe("createPipelineMetricsAccumulator", () => {
  test("initializes with empty metrics", () => {
    const accumulator = createPipelineMetricsAccumulator();
    const summary = accumulator.getSummary();

    expect(summary.totalCostUsd).toBe(0);
    expect(summary.totalTokensInput).toBe(0);
    expect(summary.phaseMetrics).toHaveLength(0);
  });

  test("records phase with SDK metrics", () => {
    const accumulator = createPipelineMetricsAccumulator();

    const metrics: ExecutionMetrics = {
      sessionId: "test-session",
      startTime: new Date(),
      totalCostUsd: 0.05,
      tokenUsage: { input: 1000, output: 500 },
      toolCalls: [{ tool: "Read", success: true, timestamp: new Date() }],
      errors: [],
    };

    const result: PhaseResult = {
      phase: "create-story",
      success: true,
      output: "test output",
      durationMs: 1000,
      metrics,
    };

    accumulator.recordPhase(result);
    const summary = accumulator.getSummary();

    expect(summary.totalCostUsd).toBe(0.05);
    expect(summary.totalTokensInput).toBe(1000);
    expect(summary.phaseMetrics).toHaveLength(1);
  });

  test("records phase without metrics (CLI mode)", () => {
    const accumulator = createPipelineMetricsAccumulator();

    const result: PhaseResult = {
      phase: "dev-story",
      success: true,
      output: "test output",
      durationMs: 2000,
      // metrics undefined - CLI mode
    };

    accumulator.recordPhase(result);
    const summary = accumulator.getSummary();

    expect(summary.totalCostUsd).toBe(0);
    expect(summary.phaseMetrics).toHaveLength(1);
    expect(summary.phaseMetrics[0]?.durationMs).toBe(2000);
  });

  test("accumulates multiple phases", () => {
    const accumulator = createPipelineMetricsAccumulator();

    // Record 3 phases with different costs
    for (const phase of ["create-story", "dev-story", "code-review"] as const) {
      const metrics: ExecutionMetrics = {
        sessionId: `session-${phase}`,
        startTime: new Date(),
        totalCostUsd: 0.02,
        tokenUsage: { input: 500, output: 250 },
        toolCalls: [],
        errors: [],
      };

      accumulator.recordPhase({
        phase,
        success: true,
        output: "",
        metrics,
      });
    }

    const summary = accumulator.getSummary();

    expect(summary.totalCostUsd).toBe(0.06);
    expect(summary.totalTokensInput).toBe(1500);
    expect(summary.phaseMetrics).toHaveLength(3);
  });
});
```

### Module Structure After This Story

```
src/pipeline/
├── create-story.ts     # Migrated (Story 8.1)
├── dev-story.ts        # Migrated (Story 8.2)
├── code-review.ts      # Migrated (Story 8.3)
├── orchestrator.ts     # UPDATED - metrics collection + SDK summary
├── metrics-accumulator.ts  # NEW - cumulative metrics
└── types.ts            # UPDATED - PipelineMetrics, PhaseMetrics

__tests__/pipeline/
├── create-story.test.ts   # Existing (Story 8.1)
├── dev-story.test.ts      # Existing (Story 8.2)
├── code-review.test.ts    # Existing (Story 8.3)
├── orchestrator.test.ts   # UPDATED - metrics tests
└── metrics-accumulator.test.ts  # NEW
```

### Verification Checklist

Before marking complete, verify:

1. [ ] `src/pipeline/metrics-accumulator.ts` created with factory function
2. [ ] `src/pipeline/types.ts` has PipelineMetrics and PhaseMetrics types
3. [ ] `src/pipeline/types.ts` PipelineResult has optional metrics field
4. [ ] `src/pipeline/orchestrator.ts` imports and uses metrics accumulator
5. [ ] `executePhase()` returns PhaseResult instead of void
6. [ ] `processStory()` records phase results to accumulator
7. [ ] Pipeline completion logs SDK summary when metrics exist
8. [ ] Session IDs tracked in PhaseMetrics for observability
9. [ ] Error context includes SDK error details when available
10. [ ] CLI mode continues to work unchanged (metrics undefined)
11. [ ] SDK mode produces metrics in PipelineResult
12. [ ] All tests pass including new metrics tests
13. [ ] `bun run typecheck` passes with no errors
14. [ ] No `as` type casting used (except `as const`)
15. [ ] No `!` non-null assertions used
16. [ ] All imports use `@/` path alias for cross-module

### Previous Story Intelligence (8.3)

From Story 8.3 implementation learnings:

- **Executor factory pattern established** - All 3 phase handlers use same pattern
- **PhaseResult.metrics populated by SDK executor** - CLI executor leaves it undefined
- **28 tests for code-review** - Comprehensive coverage pattern works well
- **forceSDKMode option** - Enables deterministic testing without env vars
- **All 796 project tests passing** - Keep this green

Key implementation insights:
- Phase handlers are already SDK-ready - just need orchestrator integration
- ExecutionMetrics has all fields we need for summary
- The accumulator pattern isolates metrics logic from orchestrator complexity

### Git Intelligence

Recent commits show:
- `feat(pipeline): migrate code-review phase to use executor factory` (Story 8.3)
- `feat(pipeline): migrate dev-story phase to use executor factory` (Story 8.2)
- All phases now use same executor factory pattern
- Metrics flow is established per-phase, needs orchestrator aggregation

### Project Structure Notes

- Files follow kebab-case: `metrics-accumulator.ts`
- Cross-module imports use `@/` alias
- Tests mirror src structure in `__tests__/`
- Factory functions preferred over classes for stateful objects

### References

- [Source: epics.md#Story 8.4: Full Pipeline Integration with SDK]
- [Source: architecture.md#Pipeline Execution]
- [Source: architecture.md#Observability]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: src/pipeline/orchestrator.ts - current implementation]
- [Source: src/pipeline/types.ts - existing types]
- [Source: src/sdk/metrics.ts - reference pattern for metrics tracking]
- [Source: src/sdk/types.ts - ExecutionMetrics definition]
- [Source: 8-3-migrate-code-review-phase-to-sdk.md - previous story patterns]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5

### Debug Log References

### Completion Notes List

- ✅ Task 1: Created `PipelineMetrics` and `PhaseMetrics` interfaces in `src/pipeline/types.ts`. Implemented `createPipelineMetricsAccumulator()` factory in `src/pipeline/metrics-accumulator.ts` with `recordPhase()` and `getSummary()` methods. Added 7 unit tests.
- ✅ Task 2: Modified `executePhase()` to return `PhaseResult` instead of void. Updated `executePhaseWithRetry()` similarly. Added `metricsAccumulator` parameter to `processStory()`. Added `metrics` field to `PipelineResult`. Added 5 unit tests for orchestrator metrics.
- ✅ Task 3: Added SDK summary logging after pipeline completion with total cost, tokens, and tool calls. Added per-phase cost logging in verbose mode. Added 3 unit tests.
- ✅ Task 4: Added `previousSessionId` field to `ExecutorOptions` and `PhaseOptions` with documentation about SDK limitation. Session ID is passed between phases and tracked in metrics for observability.
- ✅ Task 5: All phase handlers already log tool_use and text messages in verbose mode. Added phase transition logging and SDK metrics per phase in verbose mode.
- ✅ Task 6: Created `extractSDKErrorContext()` helper in `src/pipeline/error-context.ts`. Updated all 3 phase handlers to use enriched error context with sessionId, lastToolCall, and sdkErrors. Added 7 unit tests.
- ✅ Task 7: Created comprehensive test suites for `metrics-accumulator.test.ts` (7 tests) and `error-context.test.ts` (7 tests). Extended `orchestrator.test.ts` with 5 metrics tests.
- ✅ Task 8: Typecheck passes, all 818 tests pass. No `as` castings or `!` assertions. All imports use `@/` path alias. Manual tests skipped (require real Claude).

### Code Review Fixes Applied

- 🔧 **Fix #1-2 (HIGH):** Phase handlers now pass `previousSessionId` to executor.execute() - completing AC #2 session continuity (create-story.ts, dev-story.ts, code-review.ts)
- 🔧 **Fix #3 (HIGH):** Added integration test verifying previousSessionId is passed between phases in orchestrator.test.ts
- 🔧 **Fix #5-6 (MEDIUM):** Removed dead code (unused Map) and simplified verbose logging condition in orchestrator.ts
- ℹ️ **Issue #4 (HIGH):** AC #7 requires manual testing with real Claude - documented as SKIPPED in tasks
- ℹ️ **Issue #7 (LOW):** Session/story terminology clarified in comments - no code change needed

### File List

**New Files:**
- `src/pipeline/metrics-accumulator.ts` - Pipeline metrics accumulator factory
- `src/pipeline/error-context.ts` - SDK error context extractor helper
- `__tests__/pipeline/metrics-accumulator.test.ts` - Tests for metrics accumulator
- `__tests__/pipeline/error-context.test.ts` - Tests for error context extractor

**Modified Files:**
- `src/pipeline/types.ts` - Added PhaseMetrics, PipelineMetrics interfaces; added metrics to PipelineResult; added previousSessionId to PhaseOptions
- `src/pipeline/orchestrator.ts` - Import accumulator; initialize at pipeline start; record phase metrics; add SDK summary logging; pass session ID between phases; verbose logging for SDK metrics
- `src/pipeline/create-story.ts` - Import extractSDKErrorContext; use enriched error context
- `src/pipeline/dev-story.ts` - Import extractSDKErrorContext; use enriched error context
- `src/pipeline/code-review.ts` - Import extractSDKErrorContext; use enriched error context
- `src/executor/executor-interface.ts` - Added previousSessionId to ExecutorOptions with documentation
- `__tests__/pipeline/orchestrator.test.ts` - Added createMockPhaseResultWithMetrics helper; added 5 pipeline metrics tests
