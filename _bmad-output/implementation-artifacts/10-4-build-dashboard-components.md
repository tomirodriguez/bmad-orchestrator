# Story 10.4: Build Dashboard Components

Status: done

## Story

As a **user**,
I want **to see a visual dashboard with story progress and metrics**,
So that **I can monitor pipeline execution at a glance**.

## Acceptance Criteria

1. **Given** TUI is running
   **When** I view the dashboard
   **Then** I see the current epic name/number in the header

2. **Given** TUI is showing stories
   **When** I view the story list
   **Then** each story shows: status symbol, story key, title, and current phase
   **And** status symbols match: `○` (backlog/ready), `⟳` (in-progress), `◐` (review), `✓` (done), `✗` (error)
   **And** colors match: gray (backlog), white (ready), yellow (in-progress), cyan (review), green (done), red (error)

3. **Given** TUI is showing metrics
   **When** I view the metrics panel
   **Then** I see: stories completed/total, current phase, total cost, duration

4. **Given** TUI is running
   **When** I view the status bar
   **Then** I see keyboard hints: `[P] Pause [R] Resume [Q] Quit`

## Tasks / Subtasks

- [x] Task 1: Create state management hook (AC: #1, #2, #3)
  - [x] 1.1 Create `src/ui/hooks/use-pipeline-state.ts` with state interface
  - [x] 1.2 Define `PipelineState` type with stories, metrics, currentPhase, isPaused
  - [x] 1.3 Implement `usePipelineState()` hook using `useReducer`
  - [x] 1.4 Create action types for state updates from events
  - [x] 1.5 Export `createEventHandler()` factory that dispatches to reducer

- [x] Task 2: Create status mapping utilities (AC: #2)
  - [x] 2.1 Create `src/ui/utils/status-display.ts` for status to symbol/color mapping
  - [x] 2.2 Implement `getStatusSymbol(status: string)` function
  - [x] 2.3 Implement `getStatusColor(status: string)` function
  - [x] 2.4 Use existing `theme.ts` symbols and colors

- [x] Task 3: Build Dashboard component (AC: #1)
  - [x] 3.1 Create `src/ui/components/dashboard.tsx` with Ink Box layout
  - [x] 3.2 Add header section showing epic number/name
  - [x] 3.3 Use flexDirection="column" for vertical layout
  - [x] 3.4 Add border styling for visual separation

- [x] Task 4: Build StoryList component (AC: #2)
  - [x] 4.1 Create `src/ui/components/story-list.tsx`
  - [x] 4.2 Display each story with: symbol, key, title, phase
  - [x] 4.3 Apply correct colors using `getStatusColor()`
  - [x] 4.4 Add Spinner animation for in-progress stories using `ink-spinner`
  - [x] 4.5 Handle empty story list gracefully

- [x] Task 5: Build MetricsPanel component (AC: #3)
  - [x] 5.1 Create `src/ui/components/metrics-panel.tsx`
  - [x] 5.2 Display stories completed/total count
  - [x] 5.3 Display current phase name
  - [x] 5.4 Display total cost formatted as USD
  - [x] 5.5 Display duration formatted as `Xm Ys`

- [x] Task 6: Build StatusBar component (AC: #4)
  - [x] 6.1 Create `src/ui/components/status-bar.tsx`
  - [x] 6.2 Display keyboard hints: `[P] Pause [R] Resume [Q] Quit`
  - [x] 6.3 Add paused indicator when pipeline is paused
  - [x] 6.4 Use dimColor for secondary text

- [x] Task 7: Wire components in App (AC: #1, #2, #3, #4)
  - [x] 7.1 Update `src/ui/app.tsx` to accept props for state and controller
  - [x] 7.2 Import and compose Dashboard, StoryList, MetricsPanel, StatusBar
  - [x] 7.3 Integrate `useKeyboard` hook from Story 10-3
  - [x] 7.4 Connect pipeline state to components

- [x] Task 8: Write component tests (AC: #1, #2, #3, #4)
  - [x] 8.1 Create `__tests__/ui/components/dashboard.test.tsx`
  - [x] 8.2 Create `__tests__/ui/components/story-list.test.tsx`
  - [x] 8.3 Create `__tests__/ui/components/metrics-panel.test.tsx`
  - [x] 8.4 Create `__tests__/ui/components/status-bar.test.tsx`
  - [x] 8.5 Create `__tests__/ui/hooks/use-pipeline-state.test.ts`
  - [x] 8.6 Create `__tests__/ui/utils/status-display.test.ts`

## Dev Notes

### Technical Requirements

**From Architecture Document (TUI Feature Architecture section):**

**Dashboard Layout (Single Epic View):**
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

**Status Visual Mapping (from architecture.md and theme.ts):**

| Status | Symbol | Color |
|--------|--------|-------|
| `backlog` | ○ | gray |
| `ready-for-dev` | ○ | white |
| `in-progress` / `creating` | ⟳ (spinner) | yellow |
| `review` | ◐ | cyan |
| `done` | ✓ | green |
| `error` | ✗ | red |

### Architecture Compliance

**File locations (new files to create):**
- `src/ui/components/dashboard.tsx` - Main dashboard layout
- `src/ui/components/story-list.tsx` - Story list with status indicators
- `src/ui/components/metrics-panel.tsx` - Cost/tokens/duration display
- `src/ui/components/status-bar.tsx` - Bottom bar with controls hint
- `src/ui/hooks/use-pipeline-state.ts` - State management for pipeline
- `src/ui/utils/status-display.ts` - Status symbol/color mapping utilities

**Existing files to modify:**
- `src/ui/app.tsx` - Wire components together

**Naming conventions (from project-context.md):**
- Files: `kebab-case.tsx` (dashboard.tsx, story-list.tsx)
- Components: `PascalCase` (Dashboard, StoryList, MetricsPanel)
- Hooks: `use` prefix camelCase (usePipelineState)
- Utility functions: `camelCase` (getStatusSymbol, getStatusColor)

**Import patterns:**
- Use `@/` aliases for cross-module imports
- Components CAN import from `@/pipeline/types` for Phase type
- Components CAN import from `@/sprint/types` for Story type
- Components should NOT import from `@/pipeline/orchestrator` (use events)

### Current Implementation Context

**From Story 10-1 (Base Structure):**
- Ink, React, @inkjs/ui dependencies installed
- `src/ui/` directory structure exists
- Base `app.tsx` renders "BMAD Orchestrator TUI"
- `theme.ts` defines colors and symbols

**From Story 10-2 (PipelineEventEmitter):**
- Events system in `src/pipeline/events.ts`
- `PipelineEvent` types include all story/phase events
- `PipelineEventHandler` interface ready for integration

**From Story 10-3 (PipelineController):**
- `useKeyboard` hook created in `src/ui/hooks/use-keyboard.ts`
- Handles p/r/q keyboard shortcuts
- Controller integration pattern established

**Existing theme.ts (already implemented):**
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

**1. State Management (use-pipeline-state.ts):**

```typescript
import { useReducer, useCallback } from 'react'
import type { PipelineEvent, PipelineEventHandler } from '@/pipeline/events'
import type { Phase, PhaseMetrics } from '@/pipeline/types'

export interface StoryState {
  key: string
  title: string
  status: string
  currentPhase?: Phase
}

export interface PipelineState {
  epicNumber: number | null
  stories: StoryState[]
  storiesCompleted: number
  totalStories: number
  currentStoryKey: string | null
  currentPhase: Phase | null
  isPaused: boolean
  totalCostUsd: number
  durationMs: number
  startTime: number | null
}

type Action =
  | { type: 'PIPELINE_START'; epicNumber: number | null; totalStories: number }
  | { type: 'STORY_START'; storyKey: string; phase: Phase }
  | { type: 'STORY_PHASE_COMPLETE'; storyKey: string; phase: Phase; metrics?: PhaseMetrics }
  | { type: 'STORY_COMPLETE'; storyKey: string }
  | { type: 'STORY_ERROR'; storyKey: string; error: string }
  | { type: 'PIPELINE_COMPLETE' }
  | { type: 'PIPELINE_PAUSED' }
  | { type: 'PIPELINE_RESUMED' }

const initialState: PipelineState = {
  epicNumber: null,
  stories: [],
  storiesCompleted: 0,
  totalStories: 0,
  currentStoryKey: null,
  currentPhase: null,
  isPaused: false,
  totalCostUsd: 0,
  durationMs: 0,
  startTime: null,
}

function reducer(state: PipelineState, action: Action): PipelineState {
  // Implement state transitions based on action type
  // ...
}

export function usePipelineState() {
  const [state, dispatch] = useReducer(reducer, initialState)

  const eventHandler: PipelineEventHandler = {
    onEvent: (event: PipelineEvent) => {
      // Map events to actions and dispatch
    }
  }

  return { state, eventHandler }
}
```

**2. Status Display Utilities (status-display.ts):**

```typescript
import { theme } from '../theme'

type StatusKey = keyof typeof theme.colors

function normalizeStatus(status: string): StatusKey {
  // Convert status values to theme keys
  const mapping: Record<string, StatusKey> = {
    'backlog': 'backlog',
    'ready-for-dev': 'readyForDev',
    'in-progress': 'inProgress',
    'creating': 'inProgress',  // Alias
    'review': 'review',
    'done': 'done',
    'error': 'error',
  }
  return mapping[status] ?? 'backlog'
}

export function getStatusSymbol(status: string): string {
  const key = normalizeStatus(status)
  return theme.symbols[key]
}

export function getStatusColor(status: string): string {
  const key = normalizeStatus(status)
  return theme.colors[key]
}
```

**3. Dashboard Component (dashboard.tsx):**

```tsx
import { Box, Text } from 'ink'

interface DashboardProps {
  epicNumber: number | null
  children: React.ReactNode
}

export function Dashboard({ epicNumber, children }: DashboardProps) {
  return (
    <Box flexDirection="column" borderStyle="round" paddingX={1}>
      <Box borderStyle="single" borderBottom>
        <Text bold>
          BMAD Orchestrator {epicNumber ? `- Epic ${epicNumber}` : '- All Epics'}
        </Text>
      </Box>
      {children}
    </Box>
  )
}
```

**4. StoryList Component (story-list.tsx):**

```tsx
import { Box, Text } from 'ink'
import Spinner from 'ink-spinner'
import { getStatusSymbol, getStatusColor } from '../utils/status-display'
import type { StoryState } from '../hooks/use-pipeline-state'

interface StoryListProps {
  stories: StoryState[]
  currentStoryKey: string | null
}

export function StoryList({ stories, currentStoryKey }: StoryListProps) {
  if (stories.length === 0) {
    return (
      <Box paddingY={1}>
        <Text dimColor>No stories loaded</Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="column" paddingY={1}>
      <Text bold>Stories:</Text>
      {stories.map((story) => {
        const isActive = story.key === currentStoryKey
        const symbol = getStatusSymbol(story.status)
        const color = getStatusColor(story.status)

        return (
          <Box key={story.key} gap={1}>
            {isActive && story.status === 'in-progress' ? (
              <Text color={color}><Spinner type="dots" /></Text>
            ) : (
              <Text color={color}>{symbol}</Text>
            )}
            <Text>{story.key}</Text>
            <Text dimColor>{story.title}</Text>
            <Text color={color}>{story.currentPhase ?? story.status}</Text>
          </Box>
        )
      })}
    </Box>
  )
}
```

**5. MetricsPanel Component (metrics-panel.tsx):**

```tsx
import { Box, Text } from 'ink'
import type { Phase } from '@/pipeline/types'

interface MetricsPanelProps {
  storiesCompleted: number
  totalStories: number
  currentPhase: Phase | null
  totalCostUsd: number
  durationMs: number
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}m ${seconds}s`
}

function formatCost(usd: number): string {
  return `$${usd.toFixed(4)}`
}

export function MetricsPanel({
  storiesCompleted,
  totalStories,
  currentPhase,
  totalCostUsd,
  durationMs,
}: MetricsPanelProps) {
  return (
    <Box flexDirection="column" borderStyle="single" borderTop paddingX={1}>
      <Box gap={2}>
        <Text>Progress: {storiesCompleted}/{totalStories} stories</Text>
        <Text dimColor>│</Text>
        <Text>Phase: {currentPhase ?? 'idle'}</Text>
      </Box>
      <Box gap={2}>
        <Text>Cost: {formatCost(totalCostUsd)}</Text>
        <Text dimColor>│</Text>
        <Text>Duration: {formatDuration(durationMs)}</Text>
      </Box>
    </Box>
  )
}
```

**6. StatusBar Component (status-bar.tsx):**

```tsx
import { Box, Text } from 'ink'

interface StatusBarProps {
  isPaused: boolean
}

export function StatusBar({ isPaused }: StatusBarProps) {
  return (
    <Box borderStyle="single" borderTop paddingX={1} gap={2}>
      {isPaused && <Text color="yellow" bold>⏸ PAUSED</Text>}
      <Text dimColor>[P] Pause</Text>
      <Text dimColor>[R] Resume</Text>
      <Text dimColor>[Q] Quit</Text>
    </Box>
  )
}
```

**7. Updated App Component (app.tsx):**

```tsx
import { Box } from 'ink'
import { Dashboard } from './components/dashboard'
import { StoryList } from './components/story-list'
import { MetricsPanel } from './components/metrics-panel'
import { StatusBar } from './components/status-bar'
import { useKeyboard } from './hooks/use-keyboard'
import type { PipelineController } from '@/pipeline/control'
import type { PipelineState } from './hooks/use-pipeline-state'

interface AppProps {
  state: PipelineState
  controller?: PipelineController
  onExit: () => void
}

export default function App({ state, controller, onExit }: AppProps) {
  useKeyboard({ controller, onExit })

  return (
    <Dashboard epicNumber={state.epicNumber}>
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
      <StatusBar isPaused={state.isPaused} />
    </Dashboard>
  )
}
```

### Testing Requirements

**Test file locations:**
- `__tests__/ui/components/dashboard.test.tsx`
- `__tests__/ui/components/story-list.test.tsx`
- `__tests__/ui/components/metrics-panel.test.tsx`
- `__tests__/ui/components/status-bar.test.tsx`
- `__tests__/ui/hooks/use-pipeline-state.test.ts`
- `__tests__/ui/utils/status-display.test.ts`

**Tests to write:**

1. **Dashboard tests:**
   - Renders epic number in header
   - Renders children components
   - Handles null epic (all-epics mode)

2. **StoryList tests:**
   - Renders all stories with correct symbols
   - Applies correct colors based on status
   - Shows spinner for in-progress story
   - Handles empty stories array

3. **MetricsPanel tests:**
   - Displays correct story count
   - Formats duration correctly
   - Formats cost with 4 decimals
   - Shows current phase

4. **StatusBar tests:**
   - Shows keyboard hints
   - Shows PAUSED indicator when isPaused=true
   - Hides PAUSED when isPaused=false

5. **usePipelineState tests:**
   - Initial state is correct
   - PIPELINE_START action updates epicNumber and totalStories
   - STORY_START action updates currentStoryKey and currentPhase
   - STORY_COMPLETE increments storiesCompleted
   - PIPELINE_PAUSED/RESUMED toggle isPaused
   - Event handler correctly maps events to actions

6. **Status display utility tests:**
   - getStatusSymbol returns correct symbol for each status
   - getStatusColor returns correct color for each status
   - Handles unknown status gracefully (defaults to backlog)

**Example test (using Ink's testing utilities):**

```tsx
import { describe, test, expect } from 'bun:test'
import { render } from 'ink-testing-library'
import { MetricsPanel } from '@/ui/components/metrics-panel'

describe('MetricsPanel', () => {
  test('displays formatted duration', () => {
    const { lastFrame } = render(
      <MetricsPanel
        storiesCompleted={2}
        totalStories={5}
        currentPhase="dev-story"
        totalCostUsd={0.0234}
        durationMs={754000} // 12m 34s
      />
    )

    expect(lastFrame()).toContain('12m 34s')
    expect(lastFrame()).toContain('$0.0234')
    expect(lastFrame()).toContain('2/5 stories')
  })
})
```

### Project Structure Notes

**Files to create:**
- `src/ui/components/dashboard.tsx`
- `src/ui/components/story-list.tsx`
- `src/ui/components/metrics-panel.tsx`
- `src/ui/components/status-bar.tsx`
- `src/ui/hooks/use-pipeline-state.ts`
- `src/ui/utils/status-display.ts`

**Files to modify:**
- `src/ui/app.tsx` - Wire components together

**Test files to create:**
- `__tests__/ui/components/dashboard.test.tsx`
- `__tests__/ui/components/story-list.test.tsx`
- `__tests__/ui/components/metrics-panel.test.tsx`
- `__tests__/ui/components/status-bar.test.tsx`
- `__tests__/ui/hooks/use-pipeline-state.test.ts`
- `__tests__/ui/utils/status-display.test.ts`

**Boundaries:**
- Components should NOT import from `@/pipeline/orchestrator`
- Components CAN import types from `@/pipeline/types` and `@/sprint/types`
- Use `@/ui/utils/` for shared utilities within UI module
- State management stays within UI module (no Redux, just useReducer)

### Previous Story Learnings (10-3)

From the completed Story 10-3:
1. useKeyboard hook is ready and working - just import and use
2. Controller is passed as optional prop to components
3. Tests use `ink-testing-library` for rendering components
4. All 939+ existing tests must pass - no regressions allowed
5. Idempotent operations pattern (no-ops when already in state)
6. Error handling continues even if handler throws

### Dependencies for Future Stories

- Story 10-5 (Display Modes) will add `SingleEpicView` and `AllEpicsView` using these components
- Story 10-6 (CLI integration) will create index.tsx entry with `runWithTUI(config)` export
- The `usePipelineState` hook creates the event handler that will be passed to orchestrator

### Known Issues / Gotchas

1. **@inkjs/ui imports:** Use `import { Spinner } from 'ink-spinner'` (not @inkjs/ui for spinner in this project based on package.json)

2. **No barrel files:** Do NOT create index.ts in components/ or hooks/ or utils/

3. **Ink testing:** Use `ink-testing-library` for component testing, NOT React Testing Library

4. **Duration calculation:** The `durationMs` should be calculated from `Date.now() - startTime` and updated via a timer effect in the consuming component (Story 10-6), not in the state hook itself

5. **Type safety:** Use `as const` for theme object (already done), but avoid `as` type casting elsewhere

6. **React key:** Always use story.key as the React key in map iterations

7. **Color prop:** Ink's `<Text color={...}>` accepts color names directly, matches our theme

8. **Box borders:** Use `borderStyle` prop for Box borders (round, single, etc.)

9. **Testing framework:** Use Bun's built-in test runner with `bun test`

10. **Existing tests:** Run `bun test` and `bun typecheck` before considering work complete

### Critical Rules from project-context.md

- **NEVER use type casting (`as`)** - Fix the actual type (exception: `as const` is allowed)
- **NEVER use non-null assertion (`!`)** - Use nullish coalescing
- **NEVER create barrel files** - Use direct imports
- **Always use OrchestratorError with error codes** - For any errors thrown
- **Always use the leveled logger** - Never console.log
- **Use @/ aliases for cross-module imports** - Direct imports only within same module

### References

- [Source: architecture.md#TUI-Feature-Architecture] - Display modes and layout specification
- [Source: architecture.md#Story-Status-Visual-Mapping] - Symbol/color mapping table
- [Source: tui-epics.md#Story-10.4] - Original story requirements and acceptance criteria
- [Source: project-context.md] - Critical implementation rules and naming conventions
- [Source: 10-3-implement-pipeline-controller-pause-resume.md] - Previous story learnings
- [Source: src/ui/theme.ts] - Existing theme with colors and symbols
- [Source: src/pipeline/events.ts] - PipelineEvent types for state management
- [Source: src/pipeline/types.ts] - Phase, PhaseMetrics types
- [Source: @inkjs/ui docs](https://github.com/vadimdemedes/ink-ui) - Spinner and ProgressBar components

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - No debugging issues encountered

### Completion Notes List

- Implemented `usePipelineState` hook with full reducer pattern for state management
- Created `mapEventToAction` for clean event-to-action mapping
- Added `createEventHandler` factory for non-hook contexts
- Status display utilities properly normalize status strings and map to theme
- All components follow Ink patterns with proper TypeScript typing
- Dashboard uses `borderStyle="round"` for main container
- StoryList shows spinner only for active in-progress story
- MetricsPanel formats duration as "Xm Ys" and cost with 4 decimals
- StatusBar shows PAUSED indicator conditionally
- App component integrates useKeyboard hook from Story 10-3
- Updated index.tsx to use new App props (demo mode for Story 10-6)
- Added `ink-testing-library` dev dependency for component testing
- All 984 tests pass including 52 new UI tests (no regressions)
- TypeScript strict mode compliant, no type casting used

### File List

**New Files Created:**
- `src/ui/hooks/use-pipeline-state.ts`
- `src/ui/utils/status-display.ts`
- `src/ui/components/dashboard.tsx`
- `src/ui/components/story-list.tsx`
- `src/ui/components/metrics-panel.tsx`
- `src/ui/components/status-bar.tsx`
- `__tests__/ui/hooks/use-pipeline-state.test.ts`
- `__tests__/ui/utils/status-display.test.ts`
- `__tests__/ui/components/dashboard.test.tsx`
- `__tests__/ui/components/story-list.test.tsx`
- `__tests__/ui/components/metrics-panel.test.tsx`
- `__tests__/ui/components/status-bar.test.tsx`

**Modified Files:**
- `src/ui/app.tsx` - Updated to use new components and props
- `src/ui/index.tsx` - Updated to pass required props to App
- `package.json` - Added ink-testing-library dev dependency
- `bun.lock` - Updated with new dependency

## Change Log

- 2026-01-23: Story 10.4 implementation complete - All dashboard components built with tests
- 2026-01-23: Code review fixes - Removed duplicate title display, added createEventHandler tests, removed redundant Box wrapper

