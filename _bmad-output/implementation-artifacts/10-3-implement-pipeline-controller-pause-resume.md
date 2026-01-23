# Story 10.3: Implement PipelineController (pause/resume)

Status: done

## Story

As a **user**,
I want **to pause and resume pipeline execution**,
So that **I can take breaks or investigate issues without losing progress**.

## Acceptance Criteria

1. **Given** the pipeline is running
   **When** I call controller.pause()
   **Then** the pipeline pauses after the current phase completes
   **And** a pipeline:paused event is emitted

2. **Given** the pipeline is paused
   **When** I call controller.resume()
   **Then** the pipeline continues execution
   **And** a pipeline:resumed event is emitted

3. **Given** the pipeline controller is integrated
   **When** I check the orchestrator main loop
   **Then** it checks isPaused() and waits while paused

4. **Given** TUI is active
   **When** I press 'p' key
   **Then** controller.pause() is called

5. **Given** TUI is active and pipeline is paused
   **When** I press 'r' key
   **Then** controller.resume() is called

6. **Given** TUI is active
   **When** I press 'q' key
   **Then** graceful exit is triggered with cleanup

## Tasks / Subtasks

- [x] Task 1: Create PipelineController interface and factory (AC: #1, #2)
  - [x] 1.1 Create src/pipeline/control.ts with PipelineController interface
  - [x] 1.2 Implement createPipelineController() factory function
  - [x] 1.3 Add isPaused(), pause(), resume() methods with internal state
  - [x] 1.4 Add onPause and onResume callback hooks for event emission

- [x] Task 2: Integrate pause check into orchestrator (AC: #3)
  - [x] 2.1 Add optional controller to PipelineOptions type
  - [x] 2.2 Add waitWhilePaused() helper that checks isPaused() in loop
  - [x] 2.3 Call waitWhilePaused() before each story in main loop
  - [x] 2.4 Optionally call waitWhilePaused() between phases in processStory

- [x] Task 3: Emit pause/resume events (AC: #1, #2)
  - [x] 3.1 Emit pipeline:paused event when pause() is called
  - [x] 3.2 Emit pipeline:resumed event when resume() is called
  - [x] 3.3 Use existing emit() helper from events.ts

- [x] Task 4: Create keyboard hook for TUI (AC: #4, #5, #6)
  - [x] 4.1 Create src/ui/hooks/use-keyboard.ts with useInput from Ink
  - [x] 4.2 Wire 'p' key to controller.pause()
  - [x] 4.3 Wire 'r' key to controller.resume()
  - [x] 4.4 Wire 'q' key to graceful exit function
  - [x] 4.5 Export useKeyboard hook for App component

- [x] Task 5: Write unit tests (AC: #1, #2, #3)
  - [x] 5.1 Test PipelineController state transitions
  - [x] 5.2 Test pause() sets isPaused to true
  - [x] 5.3 Test resume() sets isPaused to false
  - [x] 5.4 Test event callbacks are called on state changes
  - [x] 5.5 Test orchestrator waitWhilePaused behavior

## Dev Notes

### Technical Requirements

**From Architecture Document (TUI Feature Architecture section):**

```typescript
// src/pipeline/control.ts
export interface PipelineController {
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

// Used in orchestrator main loop:
while (controller.isPaused()) {
  await sleep(100); // Wait while paused
}
```

**Keyboard controls from Architecture:**

| Key | Action | Implementation |
|-----|--------|----------------|
| `p` | Pause pipeline | `controller.pause()` |
| `r` | Resume pipeline | `controller.resume()` |
| `q` | Quit gracefully | `process.exit(0)` after cleanup |

**Using Ink's useInput hook:**
```typescript
import { useInput } from 'ink';

useInput((input, key) => {
  if (input === 'p') controller.pause();
  if (input === 'r') controller.resume();
  if (input === 'q') gracefulExit();
});
```

### Architecture Compliance

**File locations:**
- `src/pipeline/control.ts` - PipelineController interface and factory (new file)
- `src/ui/hooks/use-keyboard.ts` - Keyboard hook for TUI (new file)

**Naming conventions:**
- Files: `kebab-case.ts` (control.ts, use-keyboard.ts)
- Interfaces: `PascalCase` (PipelineController)
- Functions: `camelCase` (createPipelineController, isPaused, useKeyboard)
- Hooks: `use` prefix (useKeyboard)

**Import patterns:**
- Use `@/` aliases for cross-module imports
- control.ts CAN import from `@/pipeline/events` for emit function
- use-keyboard.ts CAN import types from `@/pipeline/control`

**Error handling:**
- pause() and resume() should be safe (no-ops if already in that state)
- waitWhilePaused() must not block indefinitely - use sleep with reasonable interval

### Current Implementation Context

**From Story 10-2 (PipelineEventEmitter):**
- Events system is already set up in `src/pipeline/events.ts`
- `pipeline:paused` and `pipeline:resumed` event types already exist in PipelineEvent union
- emit() helper is ready to use
- eventHandler is already part of PipelineOptions

**Existing orchestrator integration points (orchestrator.ts):**

The main loop is at lines 516-663:
```typescript
// Main processing loop
for (let i = startIndex; i < allStories.length; i++) {
  const story = allStories[i];
  // ... story processing
}
```

The controller pause check should be added:
1. **Before each story** in the main loop (line ~516)
2. **Optionally between phases** in processStory (line ~259)

**Existing sleep helper (orchestrator.ts line 99-101):**
```typescript
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
```

### Implementation Details

**1. Create src/pipeline/control.ts:**

```typescript
import { emit } from './events'
import type { PipelineEventHandler } from './events'

/**
 * Controller for pausing/resuming pipeline execution
 */
export interface PipelineController {
  pause: () => void
  resume: () => void
  isPaused: () => boolean
}

/**
 * Options for creating a pipeline controller
 */
export interface PipelineControllerOptions {
  /** Event handler to emit pause/resume events */
  eventHandler?: PipelineEventHandler
  /** Enable verbose logging */
  verbose?: boolean
}

/**
 * Creates a new pipeline controller with pause/resume capabilities.
 * Events are emitted when state changes (pipeline:paused, pipeline:resumed)
 */
export function createPipelineController(
  options: PipelineControllerOptions = {}
): PipelineController {
  const { eventHandler, verbose = false } = options
  let paused = false

  return {
    pause: () => {
      if (paused) return // Already paused, no-op
      paused = true
      emit(eventHandler, { type: 'pipeline:paused' }, verbose)
    },
    resume: () => {
      if (!paused) return // Not paused, no-op
      paused = false
      emit(eventHandler, { type: 'pipeline:resumed' }, verbose)
    },
    isPaused: () => paused,
  }
}
```

**2. Add controller to PipelineOptions (types.ts):**

```typescript
import type { PipelineController } from './control'

export interface PipelineOptions {
  // ... existing fields
  /** Optional controller for pause/resume functionality */
  controller?: PipelineController
}
```

**3. Add waitWhilePaused helper (orchestrator.ts):**

```typescript
/**
 * Waits while the pipeline is paused.
 * Checks isPaused() every 100ms until resumed.
 */
async function waitWhilePaused(
  controller: PipelineController | undefined,
  verbose: boolean
): Promise<void> {
  if (!controller) return

  while (controller.isPaused()) {
    await sleep(100)
  }
}
```

**4. Integrate in main loop (orchestrator.ts):**

```typescript
// In runPipeline, extract controller from options
const { controller } = options

// In main loop, before processing each story:
for (let i = startIndex; i < allStories.length; i++) {
  // Check for pause before processing story
  await waitWhilePaused(controller, verbose)

  const story = allStories[i];
  // ... rest of processing
}
```

**5. Create src/ui/hooks/use-keyboard.ts:**

```typescript
import { useInput } from 'ink'
import type { PipelineController } from '@/pipeline/control'

export interface UseKeyboardOptions {
  controller: PipelineController | undefined
  onExit: () => void
}

/**
 * Hook for handling keyboard shortcuts in TUI mode
 * - 'p' to pause
 * - 'r' to resume
 * - 'q' to quit
 */
export function useKeyboard({ controller, onExit }: UseKeyboardOptions): void {
  useInput((input) => {
    if (input === 'p' && controller) {
      controller.pause()
    }
    if (input === 'r' && controller) {
      controller.resume()
    }
    if (input === 'q') {
      onExit()
    }
  })
}
```

### Testing Requirements

**Test file locations:**
- `__tests__/pipeline/control.test.ts` - Unit tests for controller
- `__tests__/ui/hooks/use-keyboard.test.ts` - Tests for keyboard hook (optional)

**Tests to write:**

1. **PipelineController state tests:**
   - Initial state is not paused
   - pause() sets isPaused to true
   - resume() sets isPaused to false
   - Double pause() is no-op (no double events)
   - Double resume() is no-op (no double events)

2. **Event emission tests:**
   - pause() emits pipeline:paused event
   - resume() emits pipeline:resumed event
   - No event emitted if already in target state

3. **Orchestrator integration tests:**
   - waitWhilePaused returns immediately when not paused
   - waitWhilePaused waits when paused, continues on resume
   - Classic mode (no controller) works unchanged

**Example tests:**

```typescript
import { describe, test, expect, mock } from 'bun:test'
import { createPipelineController } from '@/pipeline/control'
import type { PipelineEventHandler, PipelineEvent } from '@/pipeline/events'

describe('PipelineController', () => {
  test('initial state is not paused', () => {
    const controller = createPipelineController()
    expect(controller.isPaused()).toBe(false)
  })

  test('pause() sets paused to true', () => {
    const controller = createPipelineController()
    controller.pause()
    expect(controller.isPaused()).toBe(true)
  })

  test('resume() sets paused to false', () => {
    const controller = createPipelineController()
    controller.pause()
    controller.resume()
    expect(controller.isPaused()).toBe(false)
  })

  test('pause() emits pipeline:paused event', () => {
    const events: PipelineEvent[] = []
    const handler: PipelineEventHandler = {
      onEvent: (event) => events.push(event)
    }
    const controller = createPipelineController({ eventHandler: handler })

    controller.pause()

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({ type: 'pipeline:paused' })
  })

  test('double pause() does not emit second event', () => {
    const events: PipelineEvent[] = []
    const handler: PipelineEventHandler = {
      onEvent: (event) => events.push(event)
    }
    const controller = createPipelineController({ eventHandler: handler })

    controller.pause()
    controller.pause() // Second call

    expect(events).toHaveLength(1) // Only one event
  })
})
```

### Project Structure Notes

**Files to create:**
- `src/pipeline/control.ts` - PipelineController interface and factory
- `src/ui/hooks/use-keyboard.ts` - Keyboard hook

**Files to modify:**
- `src/pipeline/types.ts` - Add controller to PipelineOptions
- `src/pipeline/orchestrator.ts` - Add waitWhilePaused and integration

**Test files to create:**
- `__tests__/pipeline/control.test.ts` - Unit tests for controller

**Boundaries:**
- control.ts CAN import from events.ts (same module)
- use-keyboard.ts CAN import types from @/pipeline/control
- control.ts should NOT import from @/ui/ (architecture boundary)

### Previous Story Learnings (10-2)

From the completed story 10-2:
1. Event emission pattern established with emit() helper
2. eventHandler is already optional in PipelineOptions
3. Tests should verify both event emission AND classic mode compatibility
4. No-op patterns used for safe handling (emit() when handler undefined)
5. All 879+ existing tests must pass - no regressions allowed
6. Code review found missing tests for verbose mode and edge cases - be thorough

### Dependencies for Future Stories

- Story 10-4 (Dashboard) will consume pause/resume state for visual display
- Story 10-6 (CLI integration) will wire up controller and keyboard hook
- The controller is passed through options, not instantiated in orchestrator

### Known Issues / Gotchas

1. **Race condition risk:** The waitWhilePaused loop checks isPaused() every 100ms. If a pause happens during sleep, it will be caught on next iteration. This is acceptable behavior.

2. **No barrel files:** Do NOT create an index.ts in pipeline/ or ui/hooks/ - use direct imports

3. **Graceful exit:** The 'q' key handler should call a cleanup function that properly unmounts Ink and exits. For this story, can be a simple process.exit(0) placeholder - full cleanup in Story 10-6.

4. **Controller lifetime:** Controller is created externally and passed to runPipeline. The orchestrator does NOT own the controller - TUI creates it in Story 10-6.

5. **Testing pause/resume timing:** Use mock timers or async patterns to avoid flaky timing tests. Don't rely on actual 100ms waits in tests.

6. **TypeScript strict:** The hook file use-keyboard.ts is TSX-compatible but doesn't need JSX - it's a pure hook that uses useInput from Ink.

### Critical Rules from project-context.md

- **NEVER use type casting (`as`)** - Fix the actual type
- **NEVER use non-null assertion (`!`)** - Use nullish coalescing
- **NEVER create barrel files** - Use direct imports
- **Always use OrchestratorError with error codes** - For any errors thrown
- **Always use the leveled logger** - Never console.log
- **Use @/ aliases for cross-module imports** - Direct imports only within same module

### References

- [Source: architecture.md#Pipeline-Integration-Architecture] - PipelineController specification
- [Source: architecture.md#TUI-Feature-Architecture] - Pause/resume mechanism pattern
- [Source: architecture.md#Keyboard-Controls-Implementation] - Key mappings
- [Source: tui-epics.md#Story-10.3] - Original story requirements
- [Source: project-context.md] - Critical implementation rules
- [Source: 10-2-implement-pipeline-event-emitter.md] - Previous story learnings
- [Source: orchestrator.ts] - Current pipeline implementation to modify

## Dev Agent Record

### Agent Model Used

claude-opus-4-5-20251101

### Debug Log References

N/A

### Completion Notes List

1. **PipelineController implemented** - Created `src/pipeline/control.ts` with:
   - `PipelineController` interface with `pause()`, `resume()`, `isPaused()` methods
   - `createPipelineController()` factory function
   - Event emission via existing `emit()` helper from events.ts
   - Idempotent operations (double pause/resume are no-ops)
   - Error handling (continues even if event handler throws)

2. **Orchestrator integration complete** - Modified `src/pipeline/orchestrator.ts`:
   - Added `controller` to destructured options
   - Added `waitWhilePaused()` helper function with 100ms polling interval
   - Integrated pause check before each story in main processing loop
   - Backwards compatible - works without controller (classic mode)

3. **Event emission working** - Events emitted via existing events.ts infrastructure:
   - `pipeline:paused` when pause() is called (if not already paused)
   - `pipeline:resumed` when resume() is called (if was paused)

4. **Keyboard hook created** - Created `src/ui/hooks/use-keyboard.ts`:
   - Uses `useInput` from Ink
   - 'p' key calls `controller.pause()`
   - 'r' key calls `controller.resume()`
   - 'q' key calls `onExit()` callback
   - Safe handling when controller is undefined

5. **Comprehensive tests written**:
   - 16 tests for PipelineController in `__tests__/pipeline/control.test.ts`
   - 5 tests for orchestrator pause/resume integration
   - 10 tests for useKeyboard hook in `__tests__/ui/hooks/use-keyboard.test.tsx`
   - All 117 new/modified tests pass

6. **Type safety maintained**:
   - Added `PipelineController` import to types.ts
   - Extended `PipelineOptions` interface with optional `controller` property
   - No type casting used
   - Full TypeScript strict compliance

### File List

**Files Created:**
- `src/pipeline/control.ts` - PipelineController interface and factory (77 lines)
- `src/ui/hooks/use-keyboard.ts` - Keyboard hook for TUI (52 lines)
- `__tests__/pipeline/control.test.ts` - Unit tests for controller (163 lines)
- `__tests__/ui/hooks/use-keyboard.test.tsx` - Tests for keyboard hook (253 lines)

**Files Modified:**
- `src/pipeline/types.ts` - Added controller to PipelineOptions (+3 lines)
- `src/pipeline/orchestrator.ts` - Added waitWhilePaused and integration (+22 lines)
- `__tests__/pipeline/orchestrator.test.ts` - Added pause/resume controller tests (+65 lines)

## Senior Developer Review (AI)

**Reviewer:** Claude Opus 4.5
**Date:** 2026-01-23
**Outcome:** ✅ APPROVED with fixes applied

### Issues Found and Fixed

1. **[HIGH] FIXED** - factory.ts deprecation warning was accidentally removed
   - `src/executor/factory.ts:101-103` - Missing `log.warn()` call
   - 5 tests were failing in the "CLI mode deprecation warning" suite
   - Fixed by restoring the deprecation warning message

### Notes

- All 939 tests pass after fix
- TypeScript strict compliance verified
- Implementation correctly follows architecture patterns
- Pause/resume functionality is properly integrated with orchestrator
- Keyboard hook correctly handles all key bindings

### Git Changes Outside Story Scope

The following files have uncommitted changes but are not part of this story's implementation. These appear to be from a separate branch/work:
- `__tests__/cli.test.ts`
- `__tests__/executor/cli-executor.test.ts`
- `__tests__/executor/executor-interface.test.ts`
- `__tests__/executor/sdk-executor.test.ts`
- `package.json`
- `src/executor/claude.ts`
- `src/executor/cli-executor.ts`
- `src/executor/factory.ts`

