# Story 2.3: Story Selector

Status: done

## Story

As a **developer**,
I want **to identify the next story to process based on status and epic filter**,
So that **the pipeline knows which story to execute**.

## Acceptance Criteria

1. **Given** a parsed `SprintStatus` from Story 2.2 **When** `src/sprint/story-selector.ts` is created **Then** `getNextStory(epicNumber)` returns the first story with status `backlog` in the specified epic

2. **Given** the development_status entries **When** querying for next story **Then** stories are processed in order as defined in sprint-status.yaml

3. **Given** no stories with `backlog` status in the epic **When** `getNextStory()` is called **Then** returns `null` when no stories are available for processing

4. **Given** a story is selected **When** returning the result **Then** `log.info()` reports which story was selected

5. **Given** the `--epic` filter is applied **When** selecting stories **Then** only stories from that epic are considered (FR5, FR19)

## Tasks / Subtasks

- [x] Task 1: Define Story type and helper types (AC: #1, #5)
  - [x] Create or extend `src/sprint/types.ts` with `Story` type containing key, epicNumber, storyNumber, title, status
  - [x] Add type for story key pattern (e.g., "1-2-user-auth")
  - [x] Add regex pattern constant for parsing story keys

- [x] Task 2: Create story-selector.ts with getNextStory function (AC: #1, #2, #3, #4, #5)
  - [x] Create `src/sprint/story-selector.ts`
  - [x] Import SprintStatus from `./types`
  - [x] Import log from `@/logger`
  - [x] Implement `getNextStory(status: SprintStatus, epicNumber: number, verbose?: boolean): Story | null`
  - [x] Parse development_status keys to extract epic number and filter by specified epic
  - [x] Process entries in insertion order (Object.entries maintains order in modern JS)
  - [x] Find first story key matching pattern `{epicNumber}-{n}-{name}` with status `backlog`
  - [x] Return parsed Story object or null if no stories found
  - [x] Use `log.info()` to report selected story

- [x] Task 3: Implement story key parsing utility (AC: #1, #2)
  - [x] Create `parseStoryKey(key: string): { epicNumber: number, storyNumber: number, title: string } | null`
  - [x] Use regex to match pattern: `/^(\d+)-(\d+)-(.+)$/`
  - [x] Return null for non-story keys (epic-N, epic-N-retrospective patterns)
  - [x] Handle edge cases (invalid keys, malformed patterns)

- [x] Task 4: Implement epic filtering logic (AC: #5)
  - [x] Filter development_status entries by epic number
  - [x] Skip entries where key doesn't start with `{epicNumber}-`
  - [x] Skip epic entries (pattern: `epic-{n}`)
  - [x] Skip retrospective entries (pattern: `epic-{n}-retrospective`)

- [x] Task 5: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/sprint/story-selector.test.ts`
  - [x] Test selecting first backlog story from epic
  - [x] Test order preservation (first backlog wins)
  - [x] Test returning null when no backlog stories
  - [x] Test filtering by epic number
  - [x] Test skipping epic and retrospective entries
  - [x] Test logging when story is selected
  - [x] Test with various story key patterns

- [x] Task 6: Create test fixtures (AC: all)
  - [x] Create or extend `__tests__/fixtures/sprint-status.yaml` with multiple epics and stories
  - [x] Include stories in various states: backlog, ready-for-dev, in-progress, done
  - [x] Include epic and retrospective entries to test filtering

- [x] Task 7: Verify all modules compile and tests pass
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const epicNum = parts[0] as number

// GOOD - Use parseInt with validation
const epicNum = parseInt(parts[0], 10)
if (Number.isNaN(epicNum)) return null
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const match = key.match(STORY_PATTERN)!

// GOOD
const match = key.match(STORY_PATTERN)
if (!match) return null
```

3. **NEVER create barrel files (index.ts)** - Use direct imports:
```typescript
// GOOD - Direct imports
import { getNextStory, Story } from '@/sprint/story-selector'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// Note: This module returns null for "no stories" case, not an error
// Errors are only for unexpected failures
```

5. **Always use the leveled logger:**
```typescript
// GOOD
log.info(`Selected story: ${storyKey}`)
log.debug(`Scanning ${Object.keys(status.development_status).length} entries`, verbose)

// BAD
console.log(`Selected story: ${storyKey}`)
```

6. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'

// BAD
import { log } from '../logger'
```

### Architecture Requirements

**From architecture.md - Sprint Module Structure:**

```
src/sprint/
├── status-manager.ts   # Read/write sprint-status.yaml (Story 2-2 - DONE)
├── story-selector.ts   # Next story selection logic (THIS STORY)
└── types.ts            # Sprint-specific types
```

**From architecture.md - Story Selection:**
- Stories are processed in order as defined in sprint-status.yaml
- The `--epic` filter restricts selection to specified epic only
- Returns first story with `backlog` status in the filtered set

### sprint-status.yaml Key Patterns

**From actual sprint-status.yaml analysis:**

```yaml
development_status:
  # Epic entries: epic-{n} - SKIP these
  epic-1: in-progress
  epic-2: in-progress

  # Story entries: {epicNum}-{storyNum}-{kebab-name} - SELECT from these
  1-1-project-scaffolding: done
  1-2-core-error-logging-infrastructure: done
  2-1-cli-setup-with-run-command: done
  2-2-sprint-status-reader: done
  2-3-story-selector: backlog  # <- This would be selected for epic 2

  # Retrospective entries: epic-{n}-retrospective - SKIP these
  epic-1-retrospective: optional
```

**Key Pattern Regex:**
```typescript
// Story key: {epicNum}-{storyNum}-{title}
const STORY_KEY_PATTERN = /^(\d+)-(\d+)-(.+)$/

// Examples:
// "1-1-project-scaffolding" -> { epicNumber: 1, storyNumber: 1, title: "project-scaffolding" }
// "2-3-story-selector" -> { epicNumber: 2, storyNumber: 3, title: "story-selector" }
```

**Keys to Skip:**
```typescript
// Epic keys
const isEpicKey = (key: string) => /^epic-\d+$/.test(key)
// Examples: "epic-1", "epic-2"

// Retrospective keys
const isRetroKey = (key: string) => /^epic-\d+-retrospective$/.test(key)
// Examples: "epic-1-retrospective"
```

### Story Type Definition

**Extend `src/sprint/types.ts` with:**
```typescript
/**
 * Represents a parsed story from sprint-status.yaml
 */
export interface Story {
  /** Full key from sprint-status.yaml, e.g., "2-3-story-selector" */
  key: string
  /** Epic number extracted from key */
  epicNumber: number
  /** Story number within epic */
  storyNumber: number
  /** Story title in kebab-case */
  title: string
  /** Current status value */
  status: string
}
```

### Implementation Pattern

**story-selector.ts structure:**
```typescript
import { log } from '@/logger'
import type { SprintStatus, Story } from './types'

/**
 * Regex pattern for story keys: {epicNum}-{storyNum}-{title}
 */
const STORY_KEY_PATTERN = /^(\d+)-(\d+)-(.+)$/

/**
 * Parses a story key into its components
 *
 * @param key - The key from development_status
 * @returns Parsed story components or null if not a valid story key
 */
export function parseStoryKey(key: string): Pick<Story, 'epicNumber' | 'storyNumber' | 'title'> | null {
  const match = key.match(STORY_KEY_PATTERN)
  if (!match) return null

  const epicNumber = parseInt(match[1], 10)
  const storyNumber = parseInt(match[2], 10)
  const title = match[3]

  if (Number.isNaN(epicNumber) || Number.isNaN(storyNumber)) return null

  return { epicNumber, storyNumber, title }
}

/**
 * Gets the next story to process from sprint status
 *
 * @param status - Parsed SprintStatus object
 * @param epicNumber - Epic number to filter by
 * @param verbose - Whether to enable debug logging
 * @returns The next Story to process or null if none available
 */
export function getNextStory(
  status: SprintStatus,
  epicNumber: number,
  verbose: boolean = false
): Story | null {
  log.debug(`Scanning for next backlog story in Epic ${epicNumber}`, verbose)

  const entries = Object.entries(status.development_status)
  log.debug(`Found ${entries.length} entries in development_status`, verbose)

  for (const [key, storyStatus] of entries) {
    // Parse the key to check if it's a story
    const parsed = parseStoryKey(key)

    // Skip if not a valid story key (epic entries, retrospectives, etc.)
    if (!parsed) {
      log.debug(`Skipping non-story key: ${key}`, verbose)
      continue
    }

    // Skip if not in the requested epic
    if (parsed.epicNumber !== epicNumber) {
      continue
    }

    // Skip if not in backlog status
    if (storyStatus !== 'backlog') {
      log.debug(`Skipping ${key} (status: ${storyStatus})`, verbose)
      continue
    }

    // Found the next story!
    const story: Story = {
      key,
      epicNumber: parsed.epicNumber,
      storyNumber: parsed.storyNumber,
      title: parsed.title,
      status: storyStatus,
    }

    log.info(`Selected story: ${key}`)
    return story
  }

  log.info(`No backlog stories found in Epic ${epicNumber}`)
  return null
}
```

### Previous Story Intelligence (Story 2-2)

**Learnings from Story 2-2:**
- `readSprintStatus()` returns validated `SprintStatus` with `development_status` record
- Schema uses `z.record(z.string(), z.string())` - keys and values are strings
- Existing code style: no semicolons, single quotes, explicit return types
- Tests use direct imports with `@/` path alias
- Bun test runner with `describe`, `test`, `expect`
- Test fixtures in `__tests__/fixtures/`

**Code style from existing files:**
```typescript
// No semicolons
// Single quotes for strings
// Explicit return types on functions
// JSDoc comments for exported functions
// Imports grouped: external packages first, then internal
```

**Existing SprintStatus structure:**
```typescript
export interface SprintStatus {
  generated: string
  project: string
  tracking_system: string
  story_location: string
  development_status: Record<string, string>  // { "1-1-setup": "done", ... }
}
```

### Git Commits Pattern

**Recent commits follow this pattern:**
```
feat(sprint): add sprint status reader with YAML parsing and validation
feat(cli): add run command with epic option and error modes
feat(config): add configuration schema and loader module
```

**For this story, expect:**
```
feat(sprint): add story selector for next backlog story selection
```

### Testing Strategy

**Test file location:** `__tests__/sprint/story-selector.test.ts`

**Test structure:**
```typescript
import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { getNextStory, parseStoryKey } from '@/sprint/story-selector'
import { log } from '@/logger'
import type { SprintStatus } from '@/sprint/types'

describe('story-selector', () => {
  describe('parseStoryKey', () => {
    test('parses valid story key', () => {
      const result = parseStoryKey('2-3-story-selector')
      expect(result).toEqual({
        epicNumber: 2,
        storyNumber: 3,
        title: 'story-selector',
      })
    })

    test('returns null for epic key', () => {
      expect(parseStoryKey('epic-1')).toBeNull()
    })

    test('returns null for retrospective key', () => {
      expect(parseStoryKey('epic-1-retrospective')).toBeNull()
    })

    test('returns null for invalid format', () => {
      expect(parseStoryKey('invalid')).toBeNull()
    })
  })

  describe('getNextStory', () => {
    const mockStatus: SprintStatus = {
      generated: '2026-01-22',
      project: 'test-project',
      tracking_system: 'file-system',
      story_location: '_bmad-output/implementation-artifacts',
      development_status: {
        'epic-1': 'in-progress',
        '1-1-setup': 'done',
        '1-2-config': 'backlog',
        'epic-1-retrospective': 'optional',
        'epic-2': 'backlog',
        '2-1-cli': 'done',
        '2-2-reader': 'done',
        '2-3-selector': 'backlog',
      },
    }

    test('returns first backlog story in specified epic', () => {
      const story = getNextStory(mockStatus, 1)
      expect(story).not.toBeNull()
      expect(story?.key).toBe('1-2-config')
      expect(story?.epicNumber).toBe(1)
      expect(story?.status).toBe('backlog')
    })

    test('filters by epic number', () => {
      const story = getNextStory(mockStatus, 2)
      expect(story).not.toBeNull()
      expect(story?.key).toBe('2-3-selector')
      expect(story?.epicNumber).toBe(2)
    })

    test('returns null when no backlog stories in epic', () => {
      const statusNoBacklog: SprintStatus = {
        ...mockStatus,
        development_status: {
          'epic-3': 'backlog',
          '3-1-feature': 'done',
          '3-2-another': 'in-progress',
        },
      }
      const story = getNextStory(statusNoBacklog, 3)
      expect(story).toBeNull()
    })

    test('preserves order - returns first backlog story', () => {
      const statusMultipleBacklog: SprintStatus = {
        ...mockStatus,
        development_status: {
          '1-1-first': 'done',
          '1-2-second': 'backlog',  // Should be selected
          '1-3-third': 'backlog',
        },
      }
      const story = getNextStory(statusMultipleBacklog, 1)
      expect(story?.key).toBe('1-2-second')
    })

    test('skips epic entries', () => {
      const story = getNextStory(mockStatus, 1)
      // Should not return epic-1, should return 1-2-config
      expect(story?.key).not.toBe('epic-1')
    })

    test('logs selected story', () => {
      const infoSpy = spyOn(log, 'info')
      getNextStory(mockStatus, 2)
      expect(infoSpy).toHaveBeenCalledWith('Selected story: 2-3-selector')
      infoSpy.mockRestore()
    })
  })
})
```

### Integration Notes

**This module is used by:**
- Story 3.4 (Pipeline Orchestrator) will call `getNextStory()` in the main loop
- Story 5.1 (Sprint Status Updates) will update status after story completion

**Function signature must match pipeline expectations:**
```typescript
// Pipeline will call:
const story = getNextStory(status, options.epic, options.verbose)
if (!story) {
  log.info('No more stories to process')
  break
}
```

### Functional Requirements Coverage

This story implements:
- **FR5:** El sistema puede filtrar la ejecución a una epic específica
- **FR7:** El sistema puede identificar la próxima story a procesar basado en status y prioridad
- **FR19:** El usuario puede especificar una epic con `--epic <n>` (integration aspect)

### Project Structure Notes

**File locations (kebab-case naming):**
- `src/sprint/story-selector.ts` (CREATE) - Main module
- `src/sprint/types.ts` (MODIFY) - Add Story interface

**Test locations:**
- `__tests__/sprint/story-selector.test.ts` (CREATE)
- `__tests__/fixtures/sprint-status.yaml` (MODIFY if needed)

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Uses `@/` path alias for cross-module imports
- Maintains kebab-case file naming convention
- Tests mirror src structure in `__tests__/`

### Verification Checklist

Before marking complete, verify:
1. [x] `src/sprint/story-selector.ts` created with `getNextStory()` and `parseStoryKey()` functions
2. [x] `src/sprint/types.ts` extended with `Story` interface
3. [x] `bun run typecheck` passes with no errors
4. [x] `bun test` passes all tests (existing + new)
5. [x] `getNextStory()` returns first backlog story in specified epic
6. [x] `getNextStory()` returns null when no backlog stories available
7. [x] Story keys are parsed correctly (epicNumber, storyNumber, title)
8. [x] Epic and retrospective entries are skipped
9. [x] `log.info()` is called when story is selected
10. [x] No `as` type casting used anywhere
11. [x] No `!` non-null assertions used
12. [x] No barrel files created
13. [x] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#Project Structure]
- [Source: architecture.md#Sprint Module Structure]
- [Source: epics.md#Story 2.3: Story Selector]
- [Source: prd.md#FR5, FR7, FR19 - Sprint Status Management]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Error Handling Rules]
- [Source: 2-2-sprint-status-reader.md#Completion Notes]
- [Bun Test Documentation](https://bun.sh/docs/cli/test)

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Typecheck: PASS (no errors)
- Tests: 103/103 PASS (26 new tests for story-selector)

### Completion Notes List

- **Task 1:** Extended `src/sprint/types.ts` with `Story`, `ParsedStoryKey` interfaces and `STORY_KEY_PATTERN` regex constant
- **Task 2-4:** Created `src/sprint/story-selector.ts` with:
  - `parseStoryKey()`: Parses story keys like "2-3-selector" into components, returns null for epic/retro keys
  - `getNextStory()`: Returns first backlog story in specified epic, logs selection with `log.info()`
- **Task 5:** Created comprehensive test suite with 26 test cases covering:
  - Story key parsing (valid keys, epic keys, retrospective keys, edge cases)
  - Story selection (filtering, order preservation, null returns, logging)
- **Task 6:** Extended `__tests__/fixtures/sprint-status.yaml` with multiple epics
- **Task 7:** Verified typecheck and all 103 tests pass

### File List

- `src/sprint/types.ts` (MODIFIED) - Added Story, ParsedStoryKey interfaces and STORY_KEY_PATTERN
- `src/sprint/story-selector.ts` (CREATED) - Main module with getNextStory and parseStoryKey
- `__tests__/sprint/story-selector.test.ts` (CREATED) - Comprehensive unit tests
- `__tests__/fixtures/sprint-status.yaml` (MODIFIED) - Extended with multiple epics

### Code Review (AI)

**Reviewer:** Claude Opus 4.5 (claude-opus-4-5-20251101)
**Date:** 2026-01-22
**Outcome:** APPROVED

**Issues Found:** 0 High, 1 Medium, 1 Low

**Fixed:**
- M1: Refactored test assertions to use `toMatchObject()` instead of optional chaining on verified non-null values

**Not Changed (Acceptable):**
- L1: Defensive null check for regex groups is harmless and adds safety

**All 103 tests pass after fixes.**
