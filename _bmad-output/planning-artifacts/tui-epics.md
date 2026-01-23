---
stepsCompleted: [1]
inputDocuments:
  - architecture.md (TUI Feature Architecture section)
featureName: TUI (Terminal User Interface)
project_name: bmad-orchestrator
date: '2026-01-23'
---

# bmad-orchestrator TUI Feature - Epic Breakdown

## Overview

This document provides the epic and story breakdown for the TUI (Terminal User Interface) feature, decomposing requirements from the Architecture document into implementable stories.

## Requirements Inventory

### Functional Requirements

FR-TUI-1: Visual dashboard showing current epic, stories, and their status
FR-TUI-2: Keyboard controls for Pause (p), Resume (r), and Quit (q)
FR-TUI-3: Single Epic view displaying story list with progress indicators
FR-TUI-4: All Epics view displaying progress bars per epic
FR-TUI-5: Visual status indicators with symbols and colors per story status
FR-TUI-6: Metrics panel displaying cost, tokens, and duration
FR-TUI-7: Event-based communication between TUI and pipeline (PipelineEventEmitter)
FR-TUI-8: Pause/Resume mechanism for pipeline execution (PipelineController)
FR-TUI-9: Config flag `tui: boolean` to enable/disable TUI mode
FR-TUI-10: Classic mode unchanged when `tui: false`

### Non-Functional Requirements

NFR-TUI-1: Compatible with Bun runtime
NFR-TUI-2: No performance impact on pipeline execution
NFR-TUI-3: Dynamic import to avoid loading React/Ink when TUI disabled
NFR-TUI-4: No circular dependencies between src/ui/ and src/pipeline/

### Additional Requirements (from Architecture)

- Use Ink (React for CLI) as TUI library
- Use @inkjs/ui for ready-made components (spinners, progress bars)
- Follow existing project patterns: kebab-case files, PascalCase components
- Store TUI code in src/ui/ directory
- Use React useState/useReducer for state (no external state library)

### FR Coverage Map

| FR | Story Coverage |
|----|----------------|
| FR-TUI-1 | 10-4 (Dashboard components) |
| FR-TUI-2 | 10-3 (Keyboard controls) |
| FR-TUI-3 | 10-5 (Single Epic view) |
| FR-TUI-4 | 10-5 (All Epics view) |
| FR-TUI-5 | 10-4 (Status indicators) |
| FR-TUI-6 | 10-4 (Metrics panel) |
| FR-TUI-7 | 10-2 (PipelineEventEmitter) |
| FR-TUI-8 | 10-3 (PipelineController) |
| FR-TUI-9 | 10-6 (Config integration) |
| FR-TUI-10 | 10-6 (CLI integration) |

## Epic List

- **Epic 10: Terminal User Interface (TUI)**

---

## Epic 10: Terminal User Interface (TUI)

**Goal:** Add a visual terminal interface to track story/epic progress with interactive controls, providing better visibility into pipeline execution without modifying core orchestrator logic.

**Dependencies:** None (extends existing functionality)

**Exit Criteria:**
- TUI renders correctly showing epic/story progress
- Keyboard controls (p/r/q) work as expected
- Both single-epic and all-epics views functional
- Classic mode unaffected when tui=false

---

### Story 10.1: Add Ink dependencies and base structure

As a developer,
I want to set up the TUI foundation with Ink and React,
So that I have the base structure to build TUI components.

**Acceptance Criteria:**

**Given** the project has no TUI dependencies
**When** I run the setup
**Then** ink, ink-spinner, react, and @inkjs/ui are added to dependencies
**And** @types/react is added to devDependencies

**Given** the dependencies are installed
**When** I check the project structure
**Then** src/ui/ directory exists with index.tsx, app.tsx, types.ts, and theme.ts
**And** src/ui/components/ directory exists
**And** src/ui/hooks/ directory exists

**Given** the base TUI is set up
**When** I import and render the App component
**Then** it displays "BMAD Orchestrator TUI" text in the terminal

**Tasks:**
1. Run `bun add ink ink-spinner react @inkjs/ui`
2. Run `bun add -D @types/react`
3. Create src/ui/index.tsx with Ink render() entry point
4. Create src/ui/app.tsx with basic App component
5. Create src/ui/types.ts for TUI-specific types
6. Create src/ui/theme.ts with color constants
7. Create src/ui/components/.gitkeep
8. Create src/ui/hooks/.gitkeep
9. Verify TUI renders with `bun run src/ui/index.tsx`

---

### Story 10.2: Implement PipelineEventEmitter

As a developer,
I want an event-based communication system between pipeline and TUI,
So that the TUI can observe pipeline state without modifying core logic.

**Acceptance Criteria:**

**Given** the pipeline needs to communicate state changes
**When** I create the event system
**Then** src/pipeline/events.ts exists with PipelineEvent type and PipelineEventHandler interface

**Given** the event types are defined
**When** I review the types
**Then** events exist for: pipeline:start, story:start, story:phase-complete, story:complete, story:error, pipeline:complete, pipeline:paused, pipeline:resumed

**Given** the orchestrator has an optional eventHandler
**When** the pipeline runs with an eventHandler provided
**Then** events are emitted at: pipeline start, before each story, after each phase, after story complete, on error, at pipeline end

**Given** the orchestrator runs without eventHandler
**When** I check existing behavior
**Then** classic mode works unchanged (no errors from missing handler)

**Tasks:**
1. Create src/pipeline/events.ts with PipelineEvent union type
2. Create PipelineEventHandler interface
3. Add optional eventHandler to PipelineOptions type
4. Add emit helper function that safely calls eventHandler.onEvent()
5. Add pipeline:start event emission in runPipeline before main loop
6. Add story:start event emission before processStory
7. Add story:phase-complete event emission after each phase
8. Add story:complete event emission after story completes
9. Add story:error event emission in catch block
10. Add pipeline:complete event emission at end
11. Write unit tests for event emission

---

### Story 10.3: Implement PipelineController (pause/resume)

As a user,
I want to pause and resume pipeline execution,
So that I can take breaks or investigate issues without losing progress.

**Acceptance Criteria:**

**Given** the pipeline is running
**When** I call controller.pause()
**Then** the pipeline pauses after the current phase completes
**And** a pipeline:paused event is emitted

**Given** the pipeline is paused
**When** I call controller.resume()
**Then** the pipeline continues execution
**And** a pipeline:resumed event is emitted

**Given** the pipeline controller is integrated
**When** I check the orchestrator main loop
**Then** it checks isPaused() and waits while paused

**Given** TUI is active
**When** I press 'p' key
**Then** controller.pause() is called

**Given** TUI is active and pipeline is paused
**When** I press 'r' key
**Then** controller.resume() is called

**Given** TUI is active
**When** I press 'q' key
**Then** graceful exit is triggered with cleanup

**Tasks:**
1. Create src/pipeline/control.ts with PipelineController interface
2. Implement createPipelineController() factory function
3. Add pause state tracking with isPaused() method
4. Add pause() method that sets paused flag
5. Add resume() method that clears paused flag
6. Integrate pause check in orchestrator main loop (while isPaused await sleep)
7. Emit pipeline:paused and pipeline:resumed events
8. Create src/ui/hooks/use-keyboard.ts with useInput hook
9. Wire keyboard 'p' to pause, 'r' to resume, 'q' to exit
10. Write unit tests for controller

---

### Story 10.4: Build dashboard components

As a user,
I want to see a visual dashboard with story progress and metrics,
So that I can monitor pipeline execution at a glance.

**Acceptance Criteria:**

**Given** TUI is running
**When** I view the dashboard
**Then** I see the current epic name/number in the header

**Given** TUI is showing stories
**When** I view the story list
**Then** each story shows: status symbol, story key, title, and current phase
**And** status symbols match: ○ (backlog/ready), ⟳ (in-progress), ◐ (review), ✓ (done), ✗ (error)
**And** colors match: gray (backlog), white (ready), yellow (in-progress), cyan (review), green (done), red (error)

**Given** TUI is showing metrics
**When** I view the metrics panel
**Then** I see: stories completed/total, current phase, total cost, duration

**Given** TUI is running
**When** I view the status bar
**Then** I see keyboard hints: [P] Pause [R] Resume [Q] Quit

**Tasks:**
1. Create src/ui/components/dashboard.tsx with main layout using Ink Box
2. Create src/ui/components/story-list.tsx with story rendering
3. Implement status symbol mapping function
4. Implement status color mapping function
5. Create src/ui/components/metrics-panel.tsx
6. Create src/ui/components/status-bar.tsx with keyboard hints
7. Create src/ui/hooks/use-pipeline-state.ts for state management
8. Wire components together in app.tsx
9. Add spinner animation for in-progress stories using ink-spinner
10. Write component tests

---

### Story 10.5: Implement display modes

As a user,
I want to see different views based on whether I'm running one epic or all epics,
So that the display is optimized for my current workflow.

**Acceptance Criteria:**

**Given** config has epic set to a number (single epic mode)
**When** TUI renders
**Then** Single Epic view is shown with story list and individual story status

**Given** config has epic set to null (all epics mode)
**When** TUI renders
**Then** All Epics view is shown with progress bars per epic

**Given** All Epics view is active
**When** I view epic progress
**Then** each epic shows: epic number, title, progress bar, percentage complete

**Given** either view is active
**When** a story status changes
**Then** the display updates in real-time

**Tasks:**
1. Create src/ui/components/epic-progress.tsx for progress bar rendering
2. Create src/ui/components/single-epic-view.tsx
3. Create src/ui/components/all-epics-view.tsx
4. Add mode detection based on epicNumber (null = all, number = single)
5. Implement progress bar component using @inkjs/ui or custom Box
6. Calculate epic completion percentage from story statuses
7. Wire mode switching in app.tsx
8. Update use-pipeline-state to track all epics data
9. Write tests for both views

---

### Story 10.6: Add config option and CLI integration

As a user,
I want to enable TUI mode via config,
So that I can choose between TUI and classic output modes.

**Acceptance Criteria:**

**Given** config schema exists
**When** I check the schema
**Then** `tui` option exists as boolean with default false

**Given** config has tui: true
**When** I run `bmad-orchestrator run`
**Then** TUI mode is activated and dashboard renders

**Given** config has tui: false or missing
**When** I run `bmad-orchestrator run`
**Then** classic console output mode is used (unchanged behavior)

**Given** TUI mode is disabled
**When** the CLI loads
**Then** React and Ink are NOT imported (dynamic import)

**Given** TUI is running
**When** pipeline completes or user quits
**Then** TUI exits cleanly and returns to normal terminal

**Tasks:**
1. Add `tui: z.boolean().default(false)` to src/config/schema.ts
2. Update ConfigSchema type export
3. Modify src/cli.ts run command to check config.tui
4. Add dynamic import for src/ui/index.tsx when tui=true
5. Create src/ui/index.tsx runWithTUI(config) export function
6. Wire eventHandler and controller to pipeline in TUI mode
7. Handle TUI cleanup on exit (Ink unmount)
8. Integration test: verify classic mode unchanged
9. Integration test: verify TUI mode renders
10. Update README with TUI config option

---

## Implementation Notes

**Story Dependencies:**
- 10.1 → 10.2, 10.3, 10.4 (base setup needed first)
- 10.2 + 10.3 → 10.4 (events and control needed for dashboard)
- 10.4 → 10.5 (dashboard components needed for views)
- 10.1 through 10.5 → 10.6 (all components needed for integration)

**Recommended Execution Order:**
1. Story 10.1 (dependencies and structure)
2. Story 10.2 (event emitter) - can parallel with 10.3
3. Story 10.3 (pause/resume controller)
4. Story 10.4 (dashboard components)
5. Story 10.5 (display modes)
6. Story 10.6 (config and CLI integration)

**Testing Strategy:**
- Unit tests for each component and hook
- Integration tests for full TUI render
- Manual verification of visual output
