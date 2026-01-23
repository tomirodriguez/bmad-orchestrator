# Story 10.6: Add Config Option and CLI Integration

Status: done

## Story

As a **user**,
I want **to enable TUI mode via the config file and have it work when running the pipeline**,
So that **I can visually track progress through the dashboard interface**.

## Acceptance Criteria

1. **Given** `bmad-orchestrator.config.json` has `tui: true`
   **When** I run `bmad-orchestrator run`
   **Then** the TUI dashboard renders instead of classic log output

2. **Given** TUI mode is enabled
   **When** the pipeline processes stories
   **Then** the TUI updates in real-time with story status, phase progress, and metrics

3. **Given** TUI mode is enabled
   **When** I press keyboard shortcuts (p/r/q)
   **Then** the pipeline pauses, resumes, or exits gracefully

4. **Given** TUI mode is enabled
   **When** the pipeline completes or I press 'q'
   **Then** the TUI cleans up and exits with appropriate exit code

5. **Given** `tui: false` or not set in config
   **When** I run `bmad-orchestrator run`
   **Then** classic log-based output is shown (existing behavior unchanged)

6. **Given** TUI mode is enabled
   **When** `bmad-orchestrator init` creates config file
   **Then** the config includes `tui: false` as default value

## Tasks / Subtasks

- [x] Task 1: Add `tui` field to config schema (AC: #5, #6)
  - [x] 1.1 Add `tui: z.boolean().default(false)` to `ConfigFileSchema` in `src/config/schema.ts`
  - [x] 1.2 Add `tui: false` to `DEFAULT_CONFIG_FILE` constant
  - [x] 1.3 Update `ConfigFile` type (auto-derived from schema)
  - [x] 1.4 Run `bun typecheck` to verify no type errors

- [x] Task 2: Implement `runWithTUI` function in `src/ui/index.tsx` (AC: #1, #2, #3, #4)
  - [x] 2.1 Replace demo render code with `runWithTUI(config: ConfigFile)` export
  - [x] 2.2 Create React component wrapper that manages state and orchestrator
  - [x] 2.3 Initialize `usePipelineState` hook to get state and eventHandler
  - [x] 2.4 Create `PipelineController` with `createPipelineController({ eventHandler, verbose: config.verbose })`
  - [x] 2.5 Start pipeline in background using `runPipeline(config.epic, {..., eventHandler, controller})`
  - [x] 2.6 Wire `onExit` callback to cleanup and `process.exit()`
  - [x] 2.7 Handle pipeline completion to trigger TUI exit

- [x] Task 3: Integrate TUI mode in CLI (AC: #1, #5)
  - [x] 3.1 Add dynamic import for `@/ui/index` in `src/cli.ts` run command
  - [x] 3.2 Check `config.tui` before calling `runPipeline`
  - [x] 3.3 If `config.tui === true`, call `runWithTUI(config)` instead
  - [x] 3.4 If `config.tui === false`, use existing `runPipeline()` flow (unchanged)
  - [x] 3.5 Log `log.info("TUI mode enabled")` when TUI is active

- [x] Task 4: Handle TUI exit and cleanup (AC: #4)
  - [x] 4.1 In `runWithTUI`, create cleanup function that calls `unmount()` from Ink
  - [x] 4.2 Pass cleanup to `onExit` prop of App component
  - [x] 4.3 After pipeline completes, wait briefly (500ms) for final render then cleanup
  - [x] 4.4 Exit with code 0 on success, code 1 on pipeline failure
  - [x] 4.5 Handle Ctrl+C signal to cleanup TUI before exit

- [x] Task 5: Write tests (AC: #1, #2, #3, #4, #5, #6)
  - [x] 5.1 Update `__tests__/config/schema.test.ts` for `tui` field validation
  - [x] 5.2 Create `__tests__/ui/index.test.tsx` for `runWithTUI` function
  - [x] 5.3 Test that `runWithTUI` initializes state and controller correctly
  - [x] 5.4 Test that config defaults include `tui: false`
  - [x] 5.5 Add integration-style test that mocks pipeline and verifies TUI renders

- [x] Task 6: Verification (AC: #1, #2, #3, #4, #5, #6)
  - [x] 6.1 Run `bun typecheck` - must pass with no errors
  - [x] 6.2 Run `bun test` - all tests must pass (1017+ existing tests)
  - [ ] 6.3 Manual test: Set `tui: true` in config, run pipeline, verify TUI renders
  - [ ] 6.4 Manual test: Press p/r/q and verify pause/resume/quit work
  - [ ] 6.5 Manual test: Run with `tui: false`, verify classic output unchanged

## Dev Notes

### Technical Requirements

**From Architecture Document (TUI Feature Architecture - Story TUI-6):**

> **TUI-6: Add config option and CLI integration**
> - Add `tui` to config schema
> - Conditional rendering in cli.ts
> - Integration testing

**Config schema addition:**
```typescript
// src/config/schema.ts - add to ConfigFileSchema
tui: z.boolean().default(false).describe('Enable TUI mode'),
```

**CLI entry point pattern (from architecture):**
```typescript
// src/cli.ts - run command modification
.action(async () => {
  const config = await loadConfigFile();

  if (config.tui) {
    // Import dynamically to avoid loading Ink/React when not needed
    const { runWithTUI } = await import('@/ui/index');
    await runWithTUI(config);
  } else {
    // Existing classic mode
    const result = await runPipeline(config.epic, options);
    // ... existing output logic
  }
});
```

### Architecture Compliance

**Files to modify:**
- `src/config/schema.ts` - Add `tui` field to ConfigFileSchema and DEFAULT_CONFIG_FILE
- `src/ui/index.tsx` - Replace demo render with `runWithTUI(config)` function
- `src/cli.ts` - Add conditional TUI branch in run command

**New test files:**
- `__tests__/ui/index.test.tsx` - Tests for runWithTUI function

**Existing test files to update:**
- `__tests__/config/schema.test.ts` - Add tests for tui field validation

**Naming conventions:**
- Export function: `runWithTUI` (camelCase)
- Config field: `tui` (lowercase, boolean)
- Dynamic import path: `@/ui/index` (use path alias)

### Current Implementation Context

**From Story 10-5 (Display Modes) - COMPLETED:**
- `App` component fully implemented with mode detection (single epic vs all epics)
- `usePipelineState` hook provides `{ state, eventHandler }`
- `createEventHandler(dispatch)` factory available for non-hook contexts
- All view components working: Dashboard, SingleEpicView, AllEpicsView, StatusBar
- Theme and status display utilities ready

**From Story 10-3 (PipelineController) - COMPLETED:**
- `createPipelineController({ eventHandler, verbose })` function implemented
- Controller has `pause()`, `resume()`, `isPaused()` methods
- Events `pipeline:paused` and `pipeline:resumed` are emitted
- `useKeyboard` hook in App handles p/r/q shortcuts

**From Story 10-2 (PipelineEventEmitter) - COMPLETED:**
- `PipelineEvent` types defined for all lifecycle events
- `PipelineEventHandler` interface: `{ onEvent: (event: PipelineEvent) => void }`
- Orchestrator emits events via `emit(eventHandler, event, verbose)` function
- Events: pipeline:start, story:start, story:phase-complete, story:complete, story:error, pipeline:complete, pipeline:paused, pipeline:resumed

**Current src/ui/index.tsx (to be replaced):**
```typescript
// Current demo code - REPLACE with runWithTUI
import { render } from "ink";
import App from "./app";
import { createInitialState } from "./hooks/use-pipeline-state";

const demoState = createInitialState();
const { waitUntilExit } = render(
  <App state={demoState} controller={undefined} onExit={() => process.exit(0)} />
);
await waitUntilExit();
```

**Current src/cli.ts run command (to be modified):**
```typescript
// Current classic-only flow - ADD TUI branch
.action(async () => {
  const config = await loadConfigFile();
  // ... existing setup ...
  const result = await runPipeline(config.epic, { ... });
  // ... existing result handling ...
});
```

### Implementation Details

**1. Config Schema Update (`src/config/schema.ts`):**

```typescript
export const ConfigFileSchema = z.object({
  // ... existing fields ...
  /** Enable TUI mode for visual dashboard */
  tui: z.boolean().default(false),
});

export const DEFAULT_CONFIG_FILE = {
  // ... existing defaults ...
  tui: false,
} satisfies ConfigFile;
```

**2. runWithTUI Implementation (`src/ui/index.tsx`):**

```typescript
import { render, type Instance } from "ink";
import { createElement, useReducer, useCallback, useEffect } from "react";
import App from "./app";
import {
  createInitialState,
  pipelineReducer,
  createEventHandler,
  type PipelineState,
} from "./hooks/use-pipeline-state";
import { createPipelineController } from "@/pipeline/control";
import { runPipeline } from "@/pipeline/orchestrator";
import type { ConfigFile } from "@/config/schema";
import { log } from "@/logger";

/**
 * Wrapper component that manages pipeline lifecycle and state
 */
function TUIWrapper({ config, onComplete }: { config: ConfigFile; onComplete: (success: boolean) => void }) {
  const [state, dispatch] = useReducer(pipelineReducer, createInitialState());
  const eventHandler = createEventHandler(dispatch);

  const controller = createPipelineController({
    eventHandler,
    verbose: config.verbose,
  });

  // Start pipeline on mount
  useEffect(() => {
    const startPipeline = async () => {
      try {
        const result = await runPipeline(config.epic, {
          verbose: config.verbose,
          onError: config.onError,
          resume: config.resume,
          noCommit: !config.autoCommit,
          fromStory: config.fromStory ?? undefined,
          useSDK: config.useSDK,
          timeout: config.timeout,
          eventHandler,
          controller,
        });

        // Brief delay for final render
        await new Promise(resolve => setTimeout(resolve, 500));
        onComplete(result.success);
      } catch (error) {
        onComplete(false);
      }
    };

    startPipeline();
  }, []); // Run once on mount

  const handleExit = useCallback(() => {
    onComplete(false); // User quit via 'q'
  }, [onComplete]);

  return createElement(App, { state, controller, onExit: handleExit });
}

/**
 * Runs the pipeline with TUI mode enabled.
 * Renders the Ink-based dashboard and manages pipeline lifecycle.
 *
 * @param config - Configuration from config file
 * @returns Promise that resolves when TUI exits
 */
export async function runWithTUI(config: ConfigFile): Promise<void> {
  log.info("TUI mode enabled");

  let instance: Instance | null = null;
  let exitCode = 0;

  const cleanup = () => {
    if (instance) {
      instance.unmount();
      instance = null;
    }
  };

  // Handle Ctrl+C
  process.on("SIGINT", () => {
    cleanup();
    process.exit(130); // Standard exit code for SIGINT
  });

  return new Promise<void>((resolve) => {
    const onComplete = (success: boolean) => {
      exitCode = success ? 0 : 1;
      cleanup();
      resolve();
    };

    instance = render(
      createElement(TUIWrapper, { config, onComplete })
    );
  }).then(() => {
    process.exit(exitCode);
  });
}
```

**3. CLI Integration (`src/cli.ts`):**

```typescript
program
  .command("run")
  .description(/* ... */)
  .action(async () => {
    try {
      const configPath = path.join(process.cwd(), CONFIG_FILE_NAME);
      const configExists = await Bun.file(configPath).exists();
      const config = await loadConfigFile();

      if (configExists) {
        log.info(`Using config from ${CONFIG_FILE_NAME}`);
      } else {
        log.info("Using default config");
      }

      // TUI mode branch (dynamic import to avoid loading React when not needed)
      if (config.tui) {
        const { runWithTUI } = await import("@/ui/index");
        await runWithTUI(config);
        return; // runWithTUI handles exit
      }

      // Classic mode (unchanged)
      log.info("BMAD Orchestrator starting...");
      log.debug(`Config: verbose=${config.verbose}, onError=${config.onError}`, config.verbose);

      const result = await runPipeline(config.epic, {
        verbose: config.verbose,
        onError: config.onError,
        resume: config.resume,
        noCommit: !config.autoCommit,
        fromStory: config.fromStory ?? undefined,
        useSDK: config.useSDK,
        timeout: config.timeout,
      });

      if (!result.success) {
        log.error(`Pipeline failed with ${result.errors.length} error(s)`);
        process.exit(1);
      }

      log.info(`Pipeline completed successfully: ${result.storiesProcessed} stories`);
      process.exit(0);
    } catch (error) {
      if (error instanceof OrchestratorError) {
        log.error(`${error.code}: ${error.message}`);
        process.exit(1);
      }
      throw error;
    }
  });
```

### Testing Requirements

**Test file locations:**
- `__tests__/config/schema.test.ts` - Existing, add tui tests
- `__tests__/ui/index.test.tsx` - New file for runWithTUI

**Tests to write:**

1. **Config schema tests (`__tests__/config/schema.test.ts`):**
   ```typescript
   describe('ConfigFileSchema tui field', () => {
     test('defaults tui to false when not provided', () => {
       const result = ConfigFileSchema.parse({})
       expect(result.tui).toBe(false)
     })

     test('accepts tui: true', () => {
       const result = ConfigFileSchema.parse({ tui: true })
       expect(result.tui).toBe(true)
     })

     test('rejects non-boolean tui value', () => {
       expect(() => ConfigFileSchema.parse({ tui: 'yes' })).toThrow()
     })
   })

   test('DEFAULT_CONFIG_FILE includes tui: false', () => {
     expect(DEFAULT_CONFIG_FILE.tui).toBe(false)
   })
   ```

2. **runWithTUI tests (`__tests__/ui/index.test.tsx`):**
   - Test that function exports correctly
   - Test that it creates controller with eventHandler
   - Mock `runPipeline` and verify it receives eventHandler and controller
   - Test cleanup is called on completion

### Previous Story Learnings (10-5)

From Story 10-5 completion notes:
1. Use `ink-testing-library` for component testing
2. `deriveEpicsFromStories` handles NaN gracefully for malformed keys
3. All 1017 existing tests must pass - no regressions allowed
4. Use `createElement` from React when creating elements programmatically
5. `createEventHandler(dispatch)` is available for non-hook contexts
6. Pipeline events include optional `epics` metadata for all-epics mode

### Git Commit Intelligence

Recent commits show patterns:
- `feat(ui): implement display modes for TUI (Story 10.5)` - Component/hook pattern
- `feat(pipeline): implement PipelineController for pause/resume (Story 10.3)` - Factory function pattern
- `feat(pipeline): implement PipelineEventEmitter for TUI observation` - Event system

Established patterns:
- Dynamic imports with `await import('@/path')` for conditional loading
- Factory functions with options object: `createX(options)`
- Cleanup handlers for signals
- JSDoc comments for exported functions

### Known Issues / Gotchas

1. **Dynamic import:** Must use `await import("@/ui/index")` NOT static import to avoid loading React/Ink when TUI disabled

2. **useEffect cleanup:** The pipeline runs in useEffect, need to handle component unmount during execution

3. **Exit code handling:** `process.exit()` must be called AFTER Ink cleanup to avoid orphan processes

4. **Signal handling:** SIGINT handler must cleanup TUI before exiting

5. **Render lifecycle:** Ink's `render()` returns `{ waitUntilExit, unmount }` - use these for lifecycle

6. **State initialization:** Must use `createInitialState()` for fresh state, don't share across renders

7. **React in Bun:** Bun supports React, but need to ensure `@types/react` is in devDependencies (already added in Story 10-1)

8. **No barrel files:** Do NOT add `export * from` - keep direct exports only

9. **Element creation:** Use `createElement(Component, props)` instead of JSX in the index.tsx entry point for cleaner import handling

10. **Test mocking:** For runWithTUI tests, mock `runPipeline` from `@/pipeline/orchestrator`

### Critical Rules from project-context.md

- **NEVER use type casting (`as`)** - Fix the actual type (exception: `as const` is allowed)
- **NEVER use non-null assertion (`!`)** - Use nullish coalescing (`??`)
- **NEVER create barrel files** - Use direct imports
- **Always use OrchestratorError with error codes** - For any errors thrown
- **Always use the leveled logger** - Never console.log
- **Use @/ aliases for cross-module imports** - Direct imports only within same module
- **Run `bun typecheck && bun test` before commit** - Only code reviewer commits

### Epic Completion Note

This is the **final story of Epic 10 (TUI)**. After completion:
- Epic 10 will be marked as `done` in sprint-status.yaml
- The TUI feature will be fully functional
- Users can enable visual dashboard via `tui: true` in config

### Dependencies

**This story depends on:**
- Story 10-5 (Display Modes) - COMPLETED - Provides view components and state management
- Story 10-4 (Dashboard Components) - COMPLETED - Provides base components
- Story 10-3 (PipelineController) - COMPLETED - Provides pause/resume capability
- Story 10-2 (PipelineEventEmitter) - COMPLETED - Provides event system
- Story 10-1 (Ink Dependencies) - COMPLETED - Provides Ink/React dependencies

### References

- [Source: architecture.md#TUI-Feature-Architecture] - TUI architecture decisions
- [Source: architecture.md#CLI-Entry-Point-Modification] - CLI integration pattern
- [Source: architecture.md#Configuration] - Config option pattern
- [Source: project-context.md] - Critical implementation rules
- [Source: 10-5-implement-display-modes.md] - Previous story context
- [Source: src/config/schema.ts] - Current config schema implementation
- [Source: src/cli.ts] - Current CLI implementation
- [Source: src/ui/index.tsx] - Current TUI entry point (demo)
- [Source: src/ui/app.tsx] - App component structure
- [Source: src/ui/hooks/use-pipeline-state.ts] - State management hook
- [Source: src/pipeline/control.ts] - PipelineController implementation
- [Source: src/pipeline/orchestrator.ts] - Pipeline with event support

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

None

### Completion Notes List

1. **Task 1 Complete:** Added `tui: z.boolean().default(false)` to ConfigFileSchema and `tui: false` to DEFAULT_CONFIG_FILE in `src/config/schema.ts`. The ConfigFile type is automatically derived from the schema.

2. **Task 2 Complete:** Implemented `runWithTUI(config: ConfigFile)` function in `src/ui/index.tsx`. Created `TUIWrapper` React component that:
   - Uses `useReducer` with `pipelineReducer` and `createInitialState()`
   - Creates `eventHandler` via `createEventHandler(dispatch)`
   - Creates `controller` via `createPipelineController({ eventHandler, verbose })`
   - Starts pipeline in `useEffect` hook with proper cleanup on unmount
   - Passes all config options to `runPipeline`

3. **Task 3 Complete:** Integrated TUI mode in CLI by adding conditional check for `config.tui` in `src/cli.ts`. Uses dynamic import `await import("@/ui/index")` to avoid loading React/Ink when TUI is disabled.

4. **Task 4 Complete:** TUI exit and cleanup handling is built into `runWithTUI`:
   - `cleanup()` function calls `instance.unmount()`
   - SIGINT handler cleans up TUI before exiting with code 130
   - 500ms delay before cleanup allows final render
   - Exit code 0 on success, 1 on failure

5. **Task 5 Complete:** Added comprehensive tests:
   - Updated `__tests__/config/schema.test.ts` with 4 new tests for tui field
   - Created `__tests__/ui/index.test.tsx` with 11 tests covering exports, module structure, integration patterns, and config integration

6. **Task 6 Complete:** Verification passed:
   - `bun typecheck` passes with no errors
   - All 1033 tests pass (added 16 new tests, up from 1017)
   - Manual testing pending for user to verify TUI renders correctly

### File List

**Modified:**
- `src/config/schema.ts` - Added tui field to ConfigFileSchema and DEFAULT_CONFIG_FILE
- `src/ui/index.tsx` - Replaced demo code with runWithTUI function and TUIWrapper component
- `src/cli.ts` - Added conditional TUI mode branch with dynamic import
- `__tests__/config/schema.test.ts` - Added tests for tui field validation and DEFAULT_CONFIG_FILE.tui

**Created:**
- `__tests__/ui/index.test.tsx` - Tests for runWithTUI function and TUI module structure

## Change Log

| Date | Change |
|------|--------|
| 2026-01-23 | Initial implementation of Story 10.6 - TUI config option and CLI integration |
| 2026-01-23 | Code review fixes: Removed duplicate log message in cli.ts, fixed useEffect dependencies with useRef pattern, added error logging in catch block, made setTimeout cancelable, fixed SIGINT handler to properly resolve Promise, removed unused mocks in test file, improved test coverage for runPipeline options |
