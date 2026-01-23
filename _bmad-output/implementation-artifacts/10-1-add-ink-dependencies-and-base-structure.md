# Story 10.1: Add Ink dependencies and base structure

Status: done

## Story

As a **developer**,
I want **to set up the TUI foundation with Ink and React**,
So that **I have the base structure to build TUI components**.

## Acceptance Criteria

1. **Given** the project has no TUI dependencies
   **When** I run the setup
   **Then** ink, ink-spinner, react, and @inkjs/ui are added to dependencies
   **And** @types/react is added to devDependencies

2. **Given** the dependencies are installed
   **When** I check the project structure
   **Then** src/ui/ directory exists with index.tsx, app.tsx, types.ts, and theme.ts
   **And** src/ui/components/ directory exists
   **And** src/ui/hooks/ directory exists

3. **Given** the base TUI is set up
   **When** I import and render the App component
   **Then** it displays "BMAD Orchestrator TUI" text in the terminal

## Tasks / Subtasks

- [x] Task 1: Install TUI dependencies (AC: #1)
  - [x] 1.1 Run `bun add ink ink-spinner react @inkjs/ui`
  - [x] 1.2 Run `bun add -D @types/react`
  - [x] 1.3 Verify all dependencies are in package.json

- [x] Task 2: Create directory structure (AC: #2)
  - [x] 2.1 Create src/ui/ directory
  - [x] 2.2 Create src/ui/components/ directory
  - [x] 2.3 Create src/ui/hooks/ directory

- [x] Task 3: Create base files (AC: #2, #3)
  - [x] 3.1 Create src/ui/types.ts with TUI-specific types
  - [x] 3.2 Create src/ui/theme.ts with color constants
  - [x] 3.3 Create src/ui/app.tsx with basic App component
  - [x] 3.4 Create src/ui/index.tsx with Ink render() entry point

- [x] Task 4: Verify setup (AC: #3)
  - [x] 4.1 Run `bun run src/ui/index.tsx` and verify "BMAD Orchestrator TUI" displays
  - [x] 4.2 Run `bun typecheck` to ensure no TypeScript errors

## Dev Notes

### Technical Requirements

**Dependencies to install:**
```bash
bun add ink ink-spinner react @inkjs/ui
bun add -D @types/react
```

**Package versions (as of 2026-01):**
- ink: ^6.6.0 (latest stable)
- react: ^18.x or ^19.x (Ink 6.x supports React 18+)
- @inkjs/ui: latest
- @types/react: latest

### Architecture Compliance

**From Architecture Document (TUI Feature Architecture section):**

- TUI code goes in `src/ui/` directory
- Use Ink (React for CLI) as the TUI library
- Use @inkjs/ui for ready-made components
- Follow existing project patterns: kebab-case files, PascalCase components
- Use React useState/useReducer for state (no external state library)

**File naming convention:**
- Files: `kebab-case.tsx` (e.g., `epic-progress.tsx`)
- Components: `PascalCase` (e.g., `EpicProgress`)
- Hooks: `camelCase` with `use` prefix (e.g., `usePipelineState`)

### File Structure Requirements

**Target structure after this story:**
```
src/ui/
├── index.tsx          # TUI entry point, Ink render()
├── app.tsx            # Root App component
├── types.ts           # TUI-specific types
├── theme.ts           # Color/style configuration
├── components/        # (empty, ready for future stories)
└── hooks/             # (empty, ready for future stories)
```

### Implementation Details

**src/ui/index.tsx:**
```typescript
// Entry point for TUI mode
// Uses Ink's render() function to mount the App component
// Export runWithTUI(config) for CLI integration in Story 10-6
import { render } from 'ink'
import App from './app'

// Basic render for testing this story
const { waitUntilExit } = render(<App />)
await waitUntilExit()
```

**src/ui/app.tsx:**
```typescript
// Root App component
// For this story: simple text output "BMAD Orchestrator TUI"
// Future stories will add dashboard, story list, etc.
import { Box, Text } from 'ink'

export default function App() {
  return (
    <Box>
      <Text>BMAD Orchestrator TUI</Text>
    </Box>
  )
}
```

**src/ui/types.ts:**
```typescript
// TUI-specific types
// Placeholder for future story types (display mode, etc.)
export type DisplayMode = 'single-epic' | 'all-epics'

export interface TUIConfig {
  epicNumber: number | null
  verbose: boolean
}
```

**src/ui/theme.ts:**
```typescript
// Color constants matching status visual mapping from architecture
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

### Project Structure Notes

- New `src/ui/` module is independent from existing modules
- No modifications to existing code required for this story
- Future stories will add integration with `src/pipeline/` via events (Story 10-2)
- TUI code should NOT import from `src/pipeline/` directly (architecture boundary)

### Testing Requirements

- Run `bun typecheck` to verify TypeScript compilation
- Run `bun run src/ui/index.tsx` to verify basic render works
- No unit tests required for this story (UI verification is manual)

### Known Issues / Gotchas

1. **Bun + React JSX:** Ensure tsconfig.json has proper JSX configuration:
   ```json
   {
     "compilerOptions": {
       "jsx": "react-jsx",
       "jsxImportSource": "react"
     }
   }
   ```

2. **Dynamic import for production:** In Story 10-6, the TUI will be dynamically imported to avoid loading React/Ink when TUI is disabled. For this story, direct execution via `bun run src/ui/index.tsx` is sufficient.

3. **@inkjs/ui vs ink-ui:** The correct package is `@inkjs/ui` (scoped package), not `ink-ui`.

### References

- [Source: architecture.md#TUI-Technology-Decision] - Ink selected as TUI library
- [Source: architecture.md#TUI-Project-Structure] - Directory structure specification
- [Source: architecture.md#Story-Status-Visual-Mapping] - Theme colors and symbols
- [Source: tui-epics.md#Story-10.1] - Original story requirements
- [Source: project-context.md#Naming-Conventions] - File naming patterns
- [Ink GitHub](https://github.com/vadimdemedes/ink) - Ink library documentation
- [@inkjs/ui GitHub](https://github.com/vadimdemedes/ink-ui) - UI component library

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - No debugging required

### Completion Notes List

- Installed TUI dependencies: ink@6.6.0, ink-spinner@5.0.0, react@19.2.3, @inkjs/ui@2.0.0
- Added @types/react@19.2.9 to devDependencies
- Updated tsconfig.json with JSX configuration (jsx: "react-jsx", jsxImportSource: "react")
- Created src/ui/ directory structure with components/ and hooks/ subdirectories
- Created types.ts with DisplayMode and TUIConfig types
- Created theme.ts with color and symbol constants matching architecture spec
- Created app.tsx with basic App component rendering "BMAD Orchestrator TUI"
- Created index.tsx as TUI entry point with Ink render()
- Verified TypeScript compilation passes (bun typecheck)
- Verified TUI renders correctly (bun run src/ui/index.tsx outputs "BMAD Orchestrator TUI")
- All 879 existing tests pass (no regressions)

### File List

**New Files:**
- src/ui/index.tsx
- src/ui/app.tsx
- src/ui/types.ts
- src/ui/theme.ts
- src/ui/components/.gitkeep
- src/ui/hooks/.gitkeep

**Modified Files:**
- package.json (added dependencies)
- tsconfig.json (added JSX configuration)
- bun.lock (lockfile updated)

## Senior Developer Review (AI)

**Reviewer:** Claude Opus 4.5
**Date:** 2026-01-23
**Outcome:** ✅ APPROVED (with fixes applied)

### Review Summary

| Category | Count |
|----------|-------|
| Critical Issues | 0 |
| Medium Issues (fixed) | 3 |
| Low Issues | 1 |

### Issues Found & Fixed

1. **[MEDIUM][FIXED]** Empty directories (`components/`, `hooks/`) won't persist in git - Added `.gitkeep` files
2. **[MEDIUM][FIXED]** File List documented `bun.lockb` but actual file is `bun.lock` - Corrected in File List
3. **[MEDIUM][FIXED]** File List documented directories instead of .gitkeep files - Updated to list .gitkeep files

### Acceptance Criteria Validation

| AC | Status | Evidence |
|----|--------|----------|
| AC1 | ✅ PASS | Dependencies in package.json: ink@6.6.0, ink-spinner@5.0.0, react@19.2.3, @inkjs/ui@2.0.0, @types/react@19.2.9 |
| AC2 | ✅ PASS | src/ui/ structure verified: index.tsx, app.tsx, types.ts, theme.ts, components/.gitkeep, hooks/.gitkeep |
| AC3 | ✅ PASS | app.tsx renders "BMAD Orchestrator TUI" via Ink Text component |

### Code Quality Notes

- TypeScript compiles without errors (`bun typecheck` passes)
- No `as` type casting violations (only `as const` which is allowed)
- No barrel files created
- Follows kebab-case file naming convention
- Theme constants match architecture spec

## Change Log

| Date | Change |
|------|--------|
| 2026-01-23 | Story 10.1 implemented: Added Ink TUI dependencies and created base structure (index.tsx, app.tsx, types.ts, theme.ts) |
| 2026-01-23 | Code Review: Added .gitkeep files to empty directories, corrected File List documentation, status → done |
