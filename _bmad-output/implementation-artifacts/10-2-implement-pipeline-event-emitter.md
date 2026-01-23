# Story 10.2: Implement PipelineEventEmitter

Status: done

## Story

As a **developer**,
I want **an event-based communication system between pipeline and TUI**,
So that **the TUI can observe pipeline state without modifying core logic**.

## Acceptance Criteria

1. **Given** the pipeline needs to communicate state changes
   **When** I create the event system
   **Then** src/pipeline/events.ts exists with PipelineEvent type and PipelineEventHandler interface

2. **Given** the event types are defined
   **When** I review the types
   **Then** events exist for: pipeline:start, story:start, story:phase-complete, story:complete, story:error, pipeline:complete, pipeline:paused, pipeline:resumed

3. **Given** the orchestrator has an optional eventHandler
   **When** the pipeline runs with an eventHandler provided
   **Then** events are emitted at: pipeline start, before each story, after each phase, after story complete, on error, at pipeline end

4. **Given** the orchestrator runs without eventHandler
   **When** I check existing behavior
   **Then** classic mode works unchanged (no errors from missing handler)

## Tasks / Subtasks

- [x] Task 1: Create event types (AC: #1, #2)
  - [x] 1.1 Create src/pipeline/events.ts file
  - [x] 1.2 Define PipelineEvent union type with all 8 event types
  - [x] 1.3 Define PipelineEventHandler interface with onEvent method
  - [x] 1.4 Export types for use in TUI and orchestrator

- [x] Task 2: Add emit helper function (AC: #4)
  - [x] 2.1 Create emit() helper that safely calls eventHandler.onEvent() if provided
  - [x] 2.2 Ensure emit() is no-op when eventHandler is undefined

- [x] Task 3: Integrate eventHandler into PipelineOptions (AC: #3, #4)
  - [x] 3.1 Add optional eventHandler to PipelineOptions type in types.ts
  - [x] 3.2 Pass eventHandler through to processStory function

- [x] Task 4: Add event emissions to orchestrator (AC: #3)
  - [x] 4.1 Emit pipeline:start event in runPipeline before main loop
  - [x] 4.2 Emit story:start event before processStory call
  - [x] 4.3 Emit story:phase-complete event after each phase in processStory
  - [x] 4.4 Emit story:complete event after all phases complete
  - [x] 4.5 Emit story:error event in catch block
  - [x] 4.6 Emit pipeline:complete event at end of runPipeline

- [x] Task 5: Write unit tests (AC: #3, #4)
  - [x] 5.1 Test event emission with mock handler
  - [x] 5.2 Test classic mode (no handler) still works without errors
  - [x] 5.3 Test all event types are emitted in correct order

## Dev Notes

### Technical Requirements

**From Architecture Document (TUI Feature Architecture section):**

```typescript
// src/pipeline/events.ts
export type PipelineEvent =
  | { type: 'pipeline:start'; epicNumber: number | null; totalStories: number }
  | { type: 'story:start'; storyKey: string; phase: Phase }
  | { type: 'story:phase-complete'; storyKey: string; phase: Phase; metrics?: PhaseMetrics }
  | { type: 'story:complete'; storyKey: string }
  | { type: 'story:error'; storyKey: string; error: string }
  | { type: 'pipeline:complete'; result: PipelineResult }
  | { type: 'pipeline:paused' }
  | { type: 'pipeline:resumed' };

export interface PipelineEventHandler {
  onEvent: (event: PipelineEvent) => void;
}
```

**Integration points in orchestrator (from Architecture):**

```typescript
// src/pipeline/orchestrator.ts - modifications needed
export async function runPipeline(
  epicNumber: number | null,
  options: PipelineOptions & { eventHandler?: PipelineEventHandler }
): Promise<PipelineResult> {
  // Emit events at key points:
  // - Before main loop: pipeline:start
  // - Before each story: story:start
  // - After each phase: story:phase-complete
  // - After story complete: story:complete
  // - On error: story:error
  // - At end: pipeline:complete
}
```

### Architecture Compliance

**File location:** `src/pipeline/events.ts` (new file in existing pipeline module)

**Naming conventions:**
- Files: `kebab-case.ts` (events.ts)
- Types: `PascalCase` (PipelineEvent, PipelineEventHandler)
- Event type strings: `kebab-case` (pipeline:start, story:phase-complete)

**Import patterns:**
- Use `@/` aliases for cross-module imports
- The events.ts file should NOT import from `@/ui/` (TUI boundary)
- Can import from `@/pipeline/types` for Phase, PhaseMetrics, PipelineResult types

**Error handling:**
- emit() helper must be safe (no-op if handler undefined)
- Never throw from emit() - log warning if handler throws

### Current Pipeline Structure Analysis

**orchestrator.ts key functions and their event points:**

1. `runPipeline()` - Main entry point
   - Line ~379-382: After status read, before main loop -> `pipeline:start`
   - Line ~462-587: Main processing loop for stories
   - Line ~663-670: Before return -> `pipeline:complete`

2. `processStory()` - Story processing with phases
   - Line ~208-298: Process each phase
   - Line ~247: Before phase execution -> `story:phase-complete` (after phase)
   - Line ~297: After all phases complete -> `story:complete`

3. Error handling
   - Line ~561-586: Catch block in main loop -> `story:error`

**Current PipelineOptions type (from types.ts lines 56-71):**
```typescript
export interface PipelineOptions {
  verbose?: boolean;
  onError?: ErrorMode;
  cwd?: string;
  resume?: boolean;
  noCommit?: boolean;
  fromStory?: string;
  useSDK?: boolean;
}
```

**Current PhaseOptions type (from types.ts lines 32-51):**
```typescript
export interface PhaseOptions {
  verbose?: boolean;
  cwd?: string;
  storyFilePath?: string;
  forceSDKMode?: boolean;
  useSDK?: boolean;
  previousSessionId?: string;
}
```

### Implementation Details

**1. Create src/pipeline/events.ts:**

```typescript
import type { Phase, PhaseMetrics, PipelineResult } from './types'

/**
 * Events emitted by the pipeline orchestrator for TUI observation
 */
export type PipelineEvent =
  | { type: 'pipeline:start'; epicNumber: number | null; totalStories: number }
  | { type: 'story:start'; storyKey: string; phase: Phase }
  | { type: 'story:phase-complete'; storyKey: string; phase: Phase; metrics?: PhaseMetrics }
  | { type: 'story:complete'; storyKey: string }
  | { type: 'story:error'; storyKey: string; error: string }
  | { type: 'pipeline:complete'; result: PipelineResult }
  | { type: 'pipeline:paused' }
  | { type: 'pipeline:resumed' }

/**
 * Handler interface for receiving pipeline events
 */
export interface PipelineEventHandler {
  onEvent: (event: PipelineEvent) => void
}

/**
 * Safely emits an event to the handler if provided.
 * No-op if handler is undefined. Catches and logs any handler errors.
 */
export function emit(
  handler: PipelineEventHandler | undefined,
  event: PipelineEvent,
  verbose: boolean = false
): void {
  if (!handler) return

  try {
    handler.onEvent(event)
  } catch (err) {
    // Import log inside to avoid circular dependency
    const { log } = require('@/logger')
    const message = err instanceof Error ? err.message : String(err)
    log.warn(`Event handler error for ${event.type}: ${message}`)
    if (verbose) {
      log.debug(`Event handler error details: ${JSON.stringify(event)}`, verbose)
    }
  }
}
```

**2. Update types.ts - Add eventHandler to PipelineOptions:**

```typescript
// Add import at top
import type { PipelineEventHandler } from './events'

// Modify PipelineOptions interface (add after useSDK field)
export interface PipelineOptions {
  verbose?: boolean;
  onError?: ErrorMode;
  cwd?: string;
  resume?: boolean;
  noCommit?: boolean;
  fromStory?: string;
  useSDK?: boolean;
  /** Optional event handler for TUI observation */
  eventHandler?: PipelineEventHandler;
}
```

**3. Update orchestrator.ts - Add event emissions:**

Key integration points:

```typescript
// Add import at top
import { emit } from './events'

// In runPipeline, after getting allStories (around line 394):
emit(options.eventHandler, {
  type: 'pipeline:start',
  epicNumber,
  totalStories: allStories.length
}, verbose)

// In main loop, before processStory (around line 506):
emit(options.eventHandler, {
  type: 'story:start',
  storyKey,
  phase: phaseToStartFrom ?? 'create-story'
}, verbose)

// In processStory, need to pass eventHandler - update call signature
// Then after each phase execution (around line 276):
emit(eventHandler, {
  type: 'story:phase-complete',
  storyKey,
  phase,
  metrics: phaseResult.metrics ? {
    phase,
    sessionId: phaseResult.metrics.sessionId,
    costUsd: phaseResult.metrics.totalCostUsd,
    tokensInput: phaseResult.metrics.tokenUsage.input,
    tokensOutput: phaseResult.metrics.tokenUsage.output,
    toolCalls: phaseResult.metrics.toolCalls.length,
    durationMs: phaseResult.durationMs ?? 0
  } : undefined
}, verbose)

// After processStory completes (around line 540):
emit(options.eventHandler, {
  type: 'story:complete',
  storyKey
}, verbose)

// In catch block (around line 570):
emit(options.eventHandler, {
  type: 'story:error',
  storyKey,
  error: message
}, verbose)

// Before return (around line 663):
emit(options.eventHandler, {
  type: 'pipeline:complete',
  result: { storiesProcessed, success, errors, durationMs, epicComplete, metrics: hasSDKMetrics ? pipelineMetrics : undefined }
}, verbose)
```

**4. Update processStory function signature:**

```typescript
async function processStory(
  storyKey: string,
  epicNumber: number | null,
  options: PhaseOptions,
  startFromPhase: Phase | null,
  currentStoriesCompleted: number,
  useRetry: boolean,
  metricsAccumulator: PipelineMetricsAccumulator,
  eventHandler?: PipelineEventHandler, // Add this parameter
): Promise<void>
```

### Testing Requirements

**Test file location:** `__tests__/pipeline/events.test.ts`

**Tests to write:**

1. **emit() helper tests:**
   - No-op when handler undefined (no errors)
   - Calls handler.onEvent with correct event
   - Catches handler errors and logs warning

2. **Integration tests (mock orchestrator):**
   - Events emitted in correct order: pipeline:start -> story:start -> story:phase-complete (x3) -> story:complete -> pipeline:complete
   - story:error emitted on failure
   - Classic mode (no handler) runs without errors

**Example test:**

```typescript
import { describe, test, expect, mock } from 'bun:test'
import { emit, type PipelineEvent, type PipelineEventHandler } from '@/pipeline/events'

describe('emit helper', () => {
  test('no-op when handler undefined', () => {
    // Should not throw
    emit(undefined, { type: 'pipeline:start', epicNumber: 1, totalStories: 5 })
  })

  test('calls handler.onEvent with event', () => {
    const mockFn = mock(() => {})
    const handler: PipelineEventHandler = { onEvent: mockFn }
    const event: PipelineEvent = { type: 'pipeline:start', epicNumber: 1, totalStories: 5 }

    emit(handler, event)

    expect(mockFn).toHaveBeenCalledWith(event)
  })

  test('catches handler errors', () => {
    const handler: PipelineEventHandler = {
      onEvent: () => { throw new Error('Handler error') }
    }

    // Should not throw, just log warning
    emit(handler, { type: 'pipeline:start', epicNumber: 1, totalStories: 5 })
  })
})
```

### Project Structure Notes

**Files to create:**
- `src/pipeline/events.ts` - Event types and emit helper

**Files to modify:**
- `src/pipeline/types.ts` - Add eventHandler to PipelineOptions
- `src/pipeline/orchestrator.ts` - Add event emissions at key points

**Test files to create:**
- `__tests__/pipeline/events.test.ts` - Unit tests for events

**Boundaries:**
- events.ts should NOT import from `@/ui/` (architecture boundary)
- TUI code will import from `@/pipeline/events` to use types

### Previous Story Learnings (10-1)

From the completed story 10-1:
- Ink dependencies are installed: ink@6.6.0, react@19.2.3
- TypeScript JSX configuration is ready (jsx: "react-jsx")
- Base TUI structure exists in src/ui/
- Theme colors and symbols defined in src/ui/theme.ts
- All 879 existing tests pass - no regressions allowed

### Dependencies for Future Stories

- Story 10-3 (PipelineController) will add `pipeline:paused` and `pipeline:resumed` event emissions
- Story 10-4 (Dashboard) will consume these events via eventHandler
- Story 10-6 (CLI integration) will wire eventHandler when tui=true

### Known Issues / Gotchas

1. **Circular dependency risk:** The emit() helper needs to import log for error handling. Use dynamic require() inside catch block to avoid import cycle.

2. **PhaseMetrics conversion:** The PhaseMetrics in events.ts must match the architecture spec. Current ExecutionMetrics from SDK has different field names (tokenUsage.input vs tokensInput), so conversion is needed.

3. **No barrel files:** Do NOT create an index.ts in pipeline/ - directly import from events.ts

4. **Event order matters:** TUI will rely on events arriving in correct order (pipeline:start before any story:start, etc.)

5. **Backward compatibility critical:** Tests must verify classic mode (no eventHandler) works exactly as before.

### References

- [Source: architecture.md#Pipeline-Integration-Architecture] - PipelineEventEmitter specification
- [Source: architecture.md#TUI-Feature-Architecture] - Event-based communication pattern
- [Source: tui-epics.md#Story-10.2] - Original story requirements
- [Source: project-context.md#Naming-Conventions] - File naming patterns
- [Source: 10-1-add-ink-dependencies-and-base-structure.md#Completion-Notes] - Previous story context
- [Source: orchestrator.ts] - Current pipeline implementation to modify

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A

### Completion Notes List

1. Created `src/pipeline/events.ts` with PipelineEvent union type (8 event types), PipelineEventHandler interface, and emit() helper function
2. Added eventHandler to PipelineOptions in `src/pipeline/types.ts`
3. Modified `src/pipeline/orchestrator.ts` to:
   - Import emit and PipelineEventHandler from events
   - Add convertToPhaseMetrics helper function
   - Emit pipeline:start after obtaining story list
   - Emit story:start before processStory
   - Emit story:phase-complete after each phase (with optional metrics)
   - Emit story:complete after successful story processing
   - Emit story:error in catch block
   - Emit pipeline:complete before returning result
   - Pass eventHandler through processStory function
4. Created comprehensive tests in `__tests__/pipeline/events.test.ts` (18 tests)
5. Added 12 orchestrator integration tests for event handler functionality
6. All tests pass (29 new tests added)
7. TypeScript compiles without errors
8. Linting passes for all modified files
9. Classic mode (no eventHandler) works unchanged - no regressions
10. **[Code Review Fix]** Added test for emit() verbose mode logging
11. **[Code Review Fix]** Added test for story:phase-complete without metrics (CLI mode)

### File List

**Created:**
- src/pipeline/events.ts

**Modified:**
- src/pipeline/types.ts (added eventHandler to PipelineOptions, added PhaseMetrics import)
- src/pipeline/orchestrator.ts (added event emissions at all key points)

**Tests Created:**
- __tests__/pipeline/events.test.ts (18 tests for event types and emit helper)

**Tests Modified:**
- __tests__/pipeline/orchestrator.test.ts (added 12 event handler integration tests)

**Code Review Additions:**
- Added emit() verbose mode test (verifies log.debug called on handler error with verbose=true)
- Added story:phase-complete CLI mode test (verifies metrics=undefined when no SDK metrics)

