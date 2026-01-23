# Story 10.5: Implement Display Modes

Status: done

## Story

As a **user**,
I want **to see different views based on whether I'm running one epic or all epics**,
So that **the display is optimized for my current workflow**.

## Acceptance Criteria

1. **Given** config has epic set to a number (single epic mode)
   **When** TUI renders
   **Then** Single Epic view is shown with story list and individual story status

2. **Given** config has epic set to null (all epics mode)
   **When** TUI renders
   **Then** All Epics view is shown with progress bars per epic

3. **Given** All Epics view is active
   **When** I view epic progress
   **Then** each epic shows: epic number, title, progress bar, percentage complete

4. **Given** either view is active
   **When** a story status changes
   **Then** the display updates in real-time

## Tasks / Subtasks

- [x] Task 1: Extend PipelineState for all-epics tracking (AC: #2, #3, #4)
  - [x] 1.1 Add `epics: EpicState[]` to `PipelineState` in `use-pipeline-state.ts`
  - [x] 1.2 Create `EpicState` interface with `epicNumber`, `title`, `storiesTotal`, `storiesCompleted`
  - [x] 1.3 Update reducer to populate `epics` from story data (derive epic progress from stories)
  - [x] 1.4 Calculate completion percentage as `Math.round((storiesCompleted / storiesTotal) * 100)`

- [x] Task 2: Create EpicProgress component (AC: #3)
  - [x] 2.1 Create `src/ui/components/epic-progress.tsx`
  - [x] 2.2 Add props: `epicNumber`, `title`, `storiesCompleted`, `storiesTotal`, `percentage`
  - [x] 2.3 Implement progress bar using Ink Box with dynamic width
  - [x] 2.4 Display format: `Epic {n}: {title} [####____] {percentage}%`
  - [x] 2.5 Use theme colors (green for filled, gray for empty)

- [x] Task 3: Create SingleEpicView component (AC: #1)
  - [x] 3.1 Create `src/ui/components/single-epic-view.tsx`
  - [x] 3.2 Render existing StoryList component with stories filtered to current epic
  - [x] 3.3 Include MetricsPanel at bottom
  - [x] 3.4 Props: `state: PipelineState` (all data needed from state)

- [x] Task 4: Create AllEpicsView component (AC: #2, #3)
  - [x] 4.1 Create `src/ui/components/all-epics-view.tsx`
  - [x] 4.2 Render EpicProgress for each epic in `state.epics`
  - [x] 4.3 Add "Current:" line showing current story and phase
  - [x] 4.4 Include MetricsPanel with totals at bottom
  - [x] 4.5 Handle empty epics array gracefully

- [x] Task 5: Implement mode detection and switching in App (AC: #1, #2)
  - [x] 5.1 Update `src/ui/app.tsx` to detect mode from `state.epicNumber`
  - [x] 5.2 If `epicNumber !== null` -> render SingleEpicView
  - [x] 5.3 If `epicNumber === null` -> render AllEpicsView
  - [x] 5.4 Keep Dashboard wrapper and StatusBar for both modes

- [x] Task 6: Derive epic data from sprint-status in orchestrator (AC: #3, #4)
  - [x] 6.1 Modify `pipeline:start` event to include epic metadata if available
  - [x] 6.2 Update `PipelineEvent['pipeline:start']` to include optional `epics` array
  - [x] 6.3 Parse sprint-status.yaml to extract epic numbers and story counts
  - [x] 6.4 Pass epic data through event emitter for TUI consumption

- [x] Task 7: Write component tests (AC: #1, #2, #3, #4)
  - [x] 7.1 Create `__tests__/ui/components/epic-progress.test.tsx`
  - [x] 7.2 Create `__tests__/ui/components/single-epic-view.test.tsx`
  - [x] 7.3 Create `__tests__/ui/components/all-epics-view.test.tsx`
  - [x] 7.4 Add tests for mode switching in app.test.tsx
  - [x] 7.5 Test reducer handles epic state updates correctly

- [x] Task 8: Verification (AC: #1, #2, #3, #4)
  - [x] 8.1 Run `bun typecheck` - must pass with no errors
  - [x] 8.2 Run `bun test` - all tests must pass (including all existing 984+ tests)
  - [x] 8.3 Manual verification of both views rendering correctly

## Dev Notes

### Technical Requirements

**From Architecture Document (TUI Feature Architecture section):**

**Mode 1: Single Epic View Layout:**
```
┌─────────────────────────────────────────────────┐
│  BMAD Orchestrator - Epic 2                     │
├─────────────────────────────────────────────────┤
│  Stories:                                       │
│  ✓ 2-1 Setup authentication      done          │
│  ✓ 2-2 Create login form         done          │
│  ⟳ 2-3 Add session management    dev-story     │
│  ○ 2-4 Implement logout          ready-for-dev │
│  ○ 2-5 Add password reset        backlog       │
├─────────────────────────────────────────────────┤
│  Progress: 2/5 stories │ Phase: dev-story      │
│  Cost: $0.0234 │ Duration: 12m 34s             │
├─────────────────────────────────────────────────┤
│  [P] Pause  [R] Resume  [Q] Quit               │
└─────────────────────────────────────────────────┘
```

**Mode 2: All Epics View Layout:**
```
┌─────────────────────────────────────────────────┐
│  BMAD Orchestrator - All Epics                  │
├─────────────────────────────────────────────────┤
│  Epic 1: Project Setup          [████████] 100% │
│  Epic 2: Authentication         [████░░░░]  50% │
│  Epic 3: Dashboard              [░░░░░░░░]   0% │
│  Epic 4: API Integration        [░░░░░░░░]   0% │
├─────────────────────────────────────────────────┤
│  Current: Epic 2, Story 2-3 (dev-story)        │
│  Total: 5/20 stories │ Cost: $0.1234           │
├─────────────────────────────────────────────────┤
│  [P] Pause  [R] Resume  [Q] Quit               │
└─────────────────────────────────────────────────┘
```

### Architecture Compliance

**File locations (new files to create):**
- `src/ui/components/epic-progress.tsx` - Progress bar for single epic
- `src/ui/components/single-epic-view.tsx` - Single epic mode container
- `src/ui/components/all-epics-view.tsx` - All epics mode container

**Existing files to modify:**
- `src/ui/app.tsx` - Add mode detection and conditional rendering
- `src/ui/hooks/use-pipeline-state.ts` - Add `epics` to state, update reducer
- `src/pipeline/events.ts` - Optional: extend `pipeline:start` event with epic data

**Naming conventions (from project-context.md):**
- Files: `kebab-case.tsx` (epic-progress.tsx, single-epic-view.tsx)
- Components: `PascalCase` (EpicProgress, SingleEpicView, AllEpicsView)
- Type interfaces: `PascalCase` (EpicState)
- Utility functions: `camelCase` (calculatePercentage)

**Import patterns:**
- Use `@/` aliases for cross-module imports
- Components CAN import from `@/pipeline/types` for Phase type
- Components CAN import from `@/sprint/types` for Story type
- Use relative imports within `src/ui/`

### Current Implementation Context

**From Story 10-4 (Dashboard Components) - COMPLETED:**
- `usePipelineState` hook fully implemented with reducer pattern
- `PipelineState` includes: `epicNumber`, `stories`, `storiesCompleted`, `totalStories`, `currentStoryKey`, `currentPhase`, `isPaused`, `totalCostUsd`, `durationMs`
- `StoryState` includes: `key`, `title`, `status`, `currentPhase`
- All dashboard components (Dashboard, StoryList, MetricsPanel, StatusBar) working
- `mapEventToAction` handles all pipeline events

**From Story 10-3 (PipelineController) - COMPLETED:**
- `useKeyboard` hook handles p/r/q keyboard shortcuts
- Controller integration working

**From Story 10-2 (PipelineEventEmitter) - COMPLETED:**
- Events system in `src/pipeline/events.ts` fully working
- `PipelineEvent` types defined for all story/phase events

**Existing theme.ts:**
```typescript
export const theme = {
  colors: {
    backlog: 'gray',
    readyForDev: 'white',
    inProgress: 'yellow',
    review: 'cyan',
    done: 'green',
    error: 'red',
  },
  symbols: {
    backlog: '○',
    readyForDev: '○',
    inProgress: '⟳',
    review: '◐',
    done: '✓',
    error: '✗',
  },
} as const
```

**Existing types.ts (TUI-specific):**
```typescript
export type DisplayMode = 'single-epic' | 'all-epics'

export interface TUIConfig {
  epicNumber: number | null
  verbose: boolean
}
```

### Implementation Details

**1. Extended PipelineState (use-pipeline-state.ts):**

```typescript
/**
 * Represents progress for a single epic in all-epics view
 */
export interface EpicState {
  /** Epic number (1-based) */
  epicNumber: number
  /** Epic title derived from first story or "Epic {n}" */
  title: string
  /** Total stories in this epic */
  storiesTotal: number
  /** Completed stories in this epic */
  storiesCompleted: number
}

export interface PipelineState {
  // ... existing fields ...
  /** Epic progress data for all-epics mode */
  epics: EpicState[]
}
```

**2. EpicProgress Component (epic-progress.tsx):**

```tsx
import { Box, Text } from 'ink'
import { theme } from '../theme'

interface EpicProgressProps {
  epicNumber: number
  title: string
  storiesCompleted: number
  storiesTotal: number
}

const PROGRESS_BAR_WIDTH = 10

export function EpicProgress({
  epicNumber,
  title,
  storiesCompleted,
  storiesTotal,
}: EpicProgressProps) {
  const percentage = storiesTotal > 0
    ? Math.round((storiesCompleted / storiesTotal) * 100)
    : 0

  const filled = Math.round((percentage / 100) * PROGRESS_BAR_WIDTH)
  const empty = PROGRESS_BAR_WIDTH - filled

  return (
    <Box gap={1}>
      <Text>Epic {epicNumber}:</Text>
      <Text>{title.padEnd(20)}</Text>
      <Text>[</Text>
      <Text color={theme.colors.done}>{'█'.repeat(filled)}</Text>
      <Text color={theme.colors.backlog}>{'░'.repeat(empty)}</Text>
      <Text>]</Text>
      <Text>{String(percentage).padStart(3)}%</Text>
    </Box>
  )
}
```

**3. SingleEpicView Component (single-epic-view.tsx):**

```tsx
import { Box } from 'ink'
import { StoryList } from './story-list'
import { MetricsPanel } from './metrics-panel'
import type { PipelineState } from '../hooks/use-pipeline-state'

interface SingleEpicViewProps {
  state: PipelineState
}

export function SingleEpicView({ state }: SingleEpicViewProps) {
  return (
    <Box flexDirection="column">
      <StoryList
        stories={state.stories}
        currentStoryKey={state.currentStoryKey}
      />
      <MetricsPanel
        storiesCompleted={state.storiesCompleted}
        totalStories={state.totalStories}
        currentPhase={state.currentPhase}
        totalCostUsd={state.totalCostUsd}
        durationMs={state.durationMs}
      />
    </Box>
  )
}
```

**4. AllEpicsView Component (all-epics-view.tsx):**

```tsx
import { Box, Text } from 'ink'
import { EpicProgress } from './epic-progress'
import { MetricsPanel } from './metrics-panel'
import type { PipelineState } from '../hooks/use-pipeline-state'

interface AllEpicsViewProps {
  state: PipelineState
}

export function AllEpicsView({ state }: AllEpicsViewProps) {
  const totalStoriesAll = state.epics.reduce((sum, e) => sum + e.storiesTotal, 0)
  const completedStoriesAll = state.epics.reduce((sum, e) => sum + e.storiesCompleted, 0)

  // Find current story's epic for display
  const currentEpicNum = state.currentStoryKey
    ? Number.parseInt(state.currentStoryKey.split('-')[0], 10)
    : null

  return (
    <Box flexDirection="column">
      <Box flexDirection="column" paddingY={1}>
        {state.epics.length === 0 ? (
          <Text dimColor>No epics loaded</Text>
        ) : (
          state.epics.map((epic) => (
            <EpicProgress
              key={epic.epicNumber}
              epicNumber={epic.epicNumber}
              title={epic.title}
              storiesCompleted={epic.storiesCompleted}
              storiesTotal={epic.storiesTotal}
            />
          ))
        )}
      </Box>

      {state.currentStoryKey && (
        <Box borderStyle="single" borderTop paddingX={1}>
          <Text>
            Current: Epic {currentEpicNum}, Story {state.currentStoryKey} ({state.currentPhase ?? 'idle'})
          </Text>
        </Box>
      )}

      <MetricsPanel
        storiesCompleted={completedStoriesAll}
        totalStories={totalStoriesAll}
        currentPhase={state.currentPhase}
        totalCostUsd={state.totalCostUsd}
        durationMs={state.durationMs}
      />
    </Box>
  )
}
```

**5. Updated App Component (app.tsx):**

```tsx
import { Dashboard } from "./components/dashboard";
import { SingleEpicView } from "./components/single-epic-view";
import { AllEpicsView } from "./components/all-epics-view";
import { StatusBar } from "./components/status-bar";
import { useKeyboard } from "./hooks/use-keyboard";
import type { PipelineController } from "@/pipeline/control";
import type { PipelineState } from "./hooks/use-pipeline-state";

interface AppProps {
  state: PipelineState;
  controller?: PipelineController;
  onExit: () => void;
}

export default function App({ state, controller, onExit }: AppProps) {
  useKeyboard({ controller, onExit });

  // Mode detection: epicNumber !== null = single epic, null = all epics
  const isSingleEpicMode = state.epicNumber !== null;

  return (
    <Dashboard epicNumber={state.epicNumber}>
      {isSingleEpicMode ? (
        <SingleEpicView state={state} />
      ) : (
        <AllEpicsView state={state} />
      )}
      <StatusBar isPaused={state.isPaused} />
    </Dashboard>
  );
}
```

**6. Deriving Epic Data from Stories:**

The reducer needs to update `epics` array whenever stories change. Two approaches:

**Option A (Recommended): Derive epics from stories in reducer**
```typescript
function deriveEpicsFromStories(stories: StoryState[]): EpicState[] {
  const epicMap = new Map<number, { total: number; completed: number; title: string }>()

  for (const story of stories) {
    const epicNum = Number.parseInt(story.key.split('-')[0], 10)
    if (Number.isNaN(epicNum)) continue

    const existing = epicMap.get(epicNum) ?? { total: 0, completed: 0, title: `Epic ${epicNum}` }
    existing.total += 1
    if (story.status === 'done') existing.completed += 1
    epicMap.set(epicNum, existing)
  }

  return Array.from(epicMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([epicNumber, data]) => ({
      epicNumber,
      title: data.title,
      storiesTotal: data.total,
      storiesCompleted: data.completed,
    }))
}
```

**Option B: Extend pipeline:start event with epic metadata**
- Requires modifying orchestrator to parse sprint-status for epic info
- More complex but provides accurate epic titles

### Testing Requirements

**Test file locations:**
- `__tests__/ui/components/epic-progress.test.tsx`
- `__tests__/ui/components/single-epic-view.test.tsx`
- `__tests__/ui/components/all-epics-view.test.tsx`
- Update existing `__tests__/ui/hooks/use-pipeline-state.test.ts`

**Tests to write:**

1. **EpicProgress tests:**
   - Renders epic number and title
   - Calculates correct percentage
   - Progress bar shows correct filled/empty ratio
   - Handles 0% and 100% edge cases
   - Handles zero total stories (0/0 = 0%)

2. **SingleEpicView tests:**
   - Renders StoryList with stories
   - Renders MetricsPanel with correct data
   - Passes currentStoryKey to StoryList

3. **AllEpicsView tests:**
   - Renders EpicProgress for each epic
   - Shows "No epics loaded" when empty
   - Calculates total stories across all epics
   - Shows current story info when active
   - MetricsPanel shows aggregated totals

4. **App mode switching tests:**
   - Renders SingleEpicView when epicNumber is set
   - Renders AllEpicsView when epicNumber is null
   - Dashboard shows correct header for each mode

5. **usePipelineState tests (additions):**
   - Initial state has empty `epics` array
   - Epics are derived when stories are added
   - Epic completion count updates when story completes

**Example test:**

```tsx
import { describe, test, expect } from 'bun:test'
import { render } from 'ink-testing-library'
import { EpicProgress } from '@/ui/components/epic-progress'

describe('EpicProgress', () => {
  test('displays correct percentage for partial completion', () => {
    const { lastFrame } = render(
      <EpicProgress
        epicNumber={2}
        title="Authentication"
        storiesCompleted={3}
        storiesTotal={6}
      />
    )

    expect(lastFrame()).toContain('Epic 2')
    expect(lastFrame()).toContain('Authentication')
    expect(lastFrame()).toContain('50%')
    expect(lastFrame()).toContain('█████')  // 5 filled (50% of 10)
    expect(lastFrame()).toContain('░░░░░')  // 5 empty
  })

  test('handles zero stories gracefully', () => {
    const { lastFrame } = render(
      <EpicProgress
        epicNumber={3}
        title="Empty Epic"
        storiesCompleted={0}
        storiesTotal={0}
      />
    )

    expect(lastFrame()).toContain('0%')
  })
})
```

### Project Structure Notes

**Files to create:**
- `src/ui/components/epic-progress.tsx`
- `src/ui/components/single-epic-view.tsx`
- `src/ui/components/all-epics-view.tsx`
- `__tests__/ui/components/epic-progress.test.tsx`
- `__tests__/ui/components/single-epic-view.test.tsx`
- `__tests__/ui/components/all-epics-view.test.tsx`

**Files to modify:**
- `src/ui/app.tsx` - Add mode detection and conditional rendering
- `src/ui/hooks/use-pipeline-state.ts` - Add EpicState type and epics array
- `__tests__/ui/hooks/use-pipeline-state.test.ts` - Add tests for epic derivation

**Boundaries:**
- New view components should NOT import from `@/pipeline/orchestrator`
- View components CAN import from sibling components (`./story-list`, `./metrics-panel`)
- Epic derivation logic stays in the state hook, not in components
- Components receive all data via props from parent

### Previous Story Learnings (10-4)

From the completed Story 10-4:
1. Use `ink-testing-library` for component testing (already in devDependencies)
2. Status display utilities (`getStatusSymbol`, `getStatusColor`) already exist in `src/ui/utils/status-display.ts`
3. MetricsPanel formats cost with 4 decimals (`$0.0234`) and duration as `Xm Ys`
4. All 984+ existing tests must pass - no regressions allowed
5. Use `borderStyle` prop for Box borders
6. Avoid duplicate title display (only show if different from key)
7. Theme uses `as const` assertion for type safety

### Git Commit Intelligence

Recent commits show established patterns:
- `feat(ui): build dashboard components for TUI (Story 10.4)` - Component creation pattern
- `feat(pipeline): implement PipelineController for pause/resume (Story 10.3)` - Hook integration
- `feat(pipeline): implement PipelineEventEmitter for TUI observation` - Event system

Established patterns:
- Ink Box with `flexDirection="column"` for vertical layouts
- Props interfaces defined above component functions
- JSDoc comments for exported functions
- Direct imports (no barrel files)
- Tests mirror src structure

### Known Issues / Gotchas

1. **Progress bar width:** Use fixed width (10 characters recommended) for consistent display across terminals

2. **Epic title extraction:** Story keys only contain kebab-case title, not epic name. Options:
   - Use "Epic {n}" as default title
   - Parse from sprint-status.yaml comments (complex)
   - Accept title from extended event (if implemented)

3. **Division by zero:** Always guard `storiesTotal === 0` when calculating percentage

4. **Mode detection:** `epicNumber === null` means all-epics mode, NOT `epicNumber === undefined`

5. **React key:** Use `epic.epicNumber` as React key in map iterations

6. **Existing tests:** 984+ tests must continue to pass. Run `bun test` frequently

7. **Type exports:** Export `EpicState` from `use-pipeline-state.ts` for use in components

8. **No barrel files:** Do NOT create index.ts in components/

9. **Ink Text color:** Use color name string directly: `<Text color="green">` or `<Text color={theme.colors.done}>`

10. **Deriving epics:** The `epics` array must update whenever `stories` changes in the reducer

### Critical Rules from project-context.md

- **NEVER use type casting (`as`)** - Fix the actual type (exception: `as const` is allowed)
- **NEVER use non-null assertion (`!`)** - Use nullish coalescing (`??`)
- **NEVER create barrel files** - Use direct imports
- **Always use OrchestratorError with error codes** - For any errors thrown
- **Always use the leveled logger** - Never console.log
- **Use @/ aliases for cross-module imports** - Direct imports only within same module

### Dependencies for Story 10-6

Story 10-6 (Config and CLI Integration) will:
- Create `runWithTUI(config)` export in `src/ui/index.tsx`
- Add `tui: boolean` to config schema
- Wire event handler and controller to pipeline in TUI mode
- Handle TUI cleanup on exit

This story (10-5) provides the view components that 10-6 will render.

### References

- [Source: architecture.md#TUI-Feature-Architecture] - Display modes mockups
- [Source: architecture.md#Display-Modes] - Mode 1 and Mode 2 layouts
- [Source: tui-epics.md#Story-10.5] - Original story requirements and acceptance criteria
- [Source: project-context.md] - Critical implementation rules and naming conventions
- [Source: 10-4-build-dashboard-components.md] - Previous story implementation and learnings
- [Source: src/ui/hooks/use-pipeline-state.ts] - Current state management implementation
- [Source: src/ui/components/dashboard.tsx] - Dashboard component structure
- [Source: src/ui/theme.ts] - Color and symbol definitions
- [Source: src/pipeline/events.ts] - PipelineEvent types

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

No debug issues encountered.

### Completion Notes List

- Implemented dual display modes for TUI: SingleEpicView and AllEpicsView
- Extended PipelineState with `epics: EpicState[]` for all-epics mode tracking
- Created `deriveEpicsFromStories` function to dynamically calculate epic progress from story data
- Added `EpicMetadata` type and `getEpicMetadata` function in story-selector.ts for orchestrator integration
- Extended `pipeline:start` event to include optional `epics` metadata for all-epics mode
- EpicProgress component displays visual progress bar with percentage (10-char width, uses theme colors)
- SingleEpicView renders StoryList + MetricsPanel for single epic workflows
- AllEpicsView renders EpicProgress bars for all epics + current story info + aggregated MetricsPanel
- App.tsx now detects mode from `state.epicNumber` (null = all-epics, number = single-epic)
- All 1017 tests pass (33 new tests added for new components and reducer functionality)
- No type casting or non-null assertions used per project rules
- Code review fixes: NaN handling for malformed story keys, improved test assertions

### File List

**New files created:**
- src/ui/components/epic-progress.tsx
- src/ui/components/single-epic-view.tsx
- src/ui/components/all-epics-view.tsx
- __tests__/ui/components/epic-progress.test.tsx
- __tests__/ui/components/single-epic-view.test.tsx
- __tests__/ui/components/all-epics-view.test.tsx
- __tests__/ui/app.test.tsx

**Modified files:**
- src/ui/app.tsx (mode detection and conditional rendering)
- src/ui/hooks/use-pipeline-state.ts (EpicState interface, epics array, deriveEpicsFromStories function)
- src/pipeline/events.ts (EpicMetadata interface, extended pipeline:start event)
- src/pipeline/orchestrator.ts (import getEpicMetadata, emit epics in pipeline:start)
- src/sprint/story-selector.ts (getEpicMetadata function)
- __tests__/ui/hooks/use-pipeline-state.test.ts (new tests for epic derivation)

## Change Log

- 2026-01-23: Implemented display modes (Story 10.5) - Added SingleEpicView and AllEpicsView components with mode detection in App, extended PipelineState with epics tracking, integrated epic metadata in orchestrator events
- 2026-01-23: Code Review - Fixed 6 issues (3 HIGH, 3 MEDIUM):
  - H1: Fixed NaN handling in currentEpicNum parsing (all-epics-view.tsx)
  - H2: Documented intentional pattern divergence between deriveEpicsFromStories and getEpicMetadata
  - H3: Added edge case tests for malformed story keys
  - M3: Added duration format verification to single-epic-view tests
  - M4: Made epic assertions more explicit with defined checks
  - Added 3 new tests for edge cases, total tests: 1017
