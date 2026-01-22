# Story 4.1: Progress File Management

Status: done

## Story

As a **developer**,
I want **to persist pipeline progress to a file after each story**,
So that **progress is never lost if the orchestrator is interrupted**.

## Acceptance Criteria

1. **Given** the pipeline orchestrator from Epic 3 **When** progress persistence is added **Then** `progress.txt` is created/updated after each story completes

2. **Given** a story completes **When** saving progress **Then** progress file contains: current epic, last completed story, current phase, timestamp

3. **Given** any file write operation **When** writing progress **Then** progress file uses atomic writes (write to temp file, then rename)

4. **Given** progress needs to be saved **When** calling save function **Then** `saveProgress(state)` function writes current state

5. **Given** progress needs to be loaded **When** calling load function **Then** `loadProgress()` function reads saved state or returns null if no file

6. **Given** progress is saved **When** verbose mode is enabled **Then** `log.debug()` reports progress save operations

## Tasks / Subtasks

- [x] Task 1: Define progress types (AC: #2, #4, #5)
  - [x] Create `src/progress/types.ts` with `ProgressState` interface
  - [x] Define fields: `epicNumber`, `lastCompletedStoryKey`, `currentPhase`, `timestamp`, `storiesCompleted`
  - [x] Export types for use in other modules

- [x] Task 2: Create Zod schema for progress validation (AC: #5)
  - [x] Create `src/progress/schema.ts`
  - [x] Define `progressStateSchema` with all required fields
  - [x] Validate phase values against `Phase` type from pipeline/types.ts
  - [x] Export schema for use in loader

- [x] Task 3: Create progress manager module (AC: #3, #4, #5, #6)
  - [x] Create `src/progress/progress-manager.ts`
  - [x] Define `PROGRESS_FILE = 'progress.txt'` constant
  - [x] Implement `saveProgress(state: ProgressState, verbose?: boolean): Promise<void>`
  - [x] Implement `loadProgress(verbose?: boolean): Promise<ProgressState | null>`
  - [x] Implement `clearProgress(verbose?: boolean): Promise<void>`
  - [x] Use atomic writes: write to `progress.txt.tmp`, then rename
  - [x] Use `log.debug()` to report save/load operations when verbose

- [x] Task 4: Implement atomic write pattern (AC: #3)
  - [x] Import `rename` from `node:fs/promises`
  - [x] Write content to `{path}.tmp` first using `Bun.write()`
  - [x] Use `rename()` to atomically move temp file to final location
  - [x] Handle cleanup of temp file on error

- [x] Task 5: Integrate progress saving into orchestrator (AC: #1, #2)
  - [x] Import `saveProgress`, `loadProgress` from `@/progress/progress-manager`
  - [x] After each story completes successfully, call `saveProgress()`
  - [x] Pass current epic number, completed story key, next phase, timestamp
  - [x] Increment storiesCompleted counter

- [x] Task 6: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/progress/types.test.ts` - type validation tests
  - [x] Create `__tests__/progress/schema.test.ts` - Zod schema tests
  - [x] Create `__tests__/progress/progress-manager.test.ts`
  - [x] Test `saveProgress()` creates file with correct content
  - [x] Test `loadProgress()` returns null when no file exists
  - [x] Test `loadProgress()` returns parsed state when file exists
  - [x] Test `clearProgress()` removes the file
  - [x] Test atomic write behavior (temp file, rename)
  - [x] Test validation rejects invalid data

- [x] Task 7: Verify all modules compile and tests pass
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used
  - [x] Verify no barrel files created

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const state = data as ProgressState

// GOOD - Use Zod validation
const result = progressStateSchema.safeParse(data)
if (!result.success) throw new OrchestratorError('YAML_PARSE_ERROR', 'Invalid progress data')
const state = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const storyKey = state!.lastCompletedStoryKey

// GOOD
const storyKey = state?.lastCompletedStoryKey ?? ''
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import type { Phase } from '@/pipeline/types'

// Use relative for same module
import type { ProgressState } from './types'
import { progressStateSchema } from './schema'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('YAML_PARSE_ERROR', 'Failed to parse progress file', { filePath })
```

5. **Always use the leveled logger:**
```typescript
log.debug('Progress saved to progress.txt', verbose)
log.debug('No progress file found', verbose)
```

### Architecture Requirements

**From architecture.md - State Files:**

| File | Purpose | Format |
|------|---------|--------|
| `sprint-status.yaml` | Story states (BMAD standard) | YAML |
| `progress.txt` | Current execution state | Plain text |
| `.bmad-orchestrator.lock` | Prevent concurrent runs | PID + timestamp |

**From architecture.md - Atomic Write Pattern:**
> Write to temp file, then rename (prevents corruption on crash).

**New module location:**
```
src/
├── progress/
│   ├── types.ts           # ProgressState interface
│   ├── schema.ts          # Zod validation schema
│   └── progress-manager.ts # saveProgress, loadProgress, clearProgress
```

### Type Definitions

**src/progress/types.ts:**
```typescript
import type { Phase } from '@/pipeline/types'

/**
 * Current state of pipeline execution for persistence
 */
export interface ProgressState {
  /** Epic number being processed */
  epicNumber: number
  /** Key of the last successfully completed story */
  lastCompletedStoryKey: string
  /** Current phase when progress was saved (null if between stories) */
  currentPhase: Phase | null
  /** ISO timestamp of when progress was saved */
  timestamp: string
  /** Total count of stories completed in this run */
  storiesCompleted: number
}
```

### Schema Definition

**src/progress/schema.ts:**
```typescript
import { z } from 'zod'

/**
 * Valid phases for progress state
 */
const phaseSchema = z.enum(['create-story', 'dev-story', 'code-review'])

/**
 * Zod schema for validating progress state
 */
export const progressStateSchema = z.object({
  epicNumber: z.number().int().positive(),
  lastCompletedStoryKey: z.string().min(1),
  currentPhase: phaseSchema.nullable(),
  timestamp: z.string().datetime(),
  storiesCompleted: z.number().int().nonnegative(),
})

export type ProgressStateFromSchema = z.infer<typeof progressStateSchema>
```

### Progress Manager Implementation

**src/progress/progress-manager.ts:**
```typescript
import { rename, unlink } from 'node:fs/promises'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { progressStateSchema } from './schema'
import type { ProgressState } from './types'

/**
 * Default progress file path
 */
const PROGRESS_FILE = 'progress.txt'

/**
 * Saves progress state to file using atomic write
 *
 * @param state - Progress state to save
 * @param verbose - Enable verbose logging
 */
export async function saveProgress(
  state: ProgressState,
  verbose = false
): Promise<void> {
  const tempPath = `${PROGRESS_FILE}.tmp`
  const content = JSON.stringify(state, null, 2)

  try {
    // Write to temp file first
    await Bun.write(tempPath, content)

    // Atomic rename
    await rename(tempPath, PROGRESS_FILE)

    log.debug(`Progress saved: ${state.lastCompletedStoryKey}`, verbose)
  } catch (error) {
    // Clean up temp file if it exists
    try {
      await unlink(tempPath)
    } catch {
      // Ignore cleanup errors
    }

    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Failed to save progress file',
      { error: error instanceof Error ? error.message : String(error) }
    )
  }
}

/**
 * Loads progress state from file
 *
 * @param verbose - Enable verbose logging
 * @returns Progress state or null if no file exists
 */
export async function loadProgress(verbose = false): Promise<ProgressState | null> {
  const file = Bun.file(PROGRESS_FILE)
  const exists = await file.exists()

  if (!exists) {
    log.debug('No progress file found', verbose)
    return null
  }

  try {
    const content = await file.text()
    const data: unknown = JSON.parse(content)

    const result = progressStateSchema.safeParse(data)
    if (!result.success) {
      throw new OrchestratorError(
        'YAML_PARSE_ERROR',
        'Invalid progress file format',
        { errors: result.error.errors }
      )
    }

    log.debug(`Progress loaded: ${result.data.lastCompletedStoryKey}`, verbose)
    return result.data
  } catch (error) {
    if (error instanceof OrchestratorError) {
      throw error
    }
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Failed to read progress file',
      { error: error instanceof Error ? error.message : String(error) }
    )
  }
}

/**
 * Clears the progress file
 *
 * @param verbose - Enable verbose logging
 */
export async function clearProgress(verbose = false): Promise<void> {
  const file = Bun.file(PROGRESS_FILE)
  const exists = await file.exists()

  if (exists) {
    await unlink(PROGRESS_FILE)
    log.debug('Progress file cleared', verbose)
  }
}
```

### Orchestrator Integration

**Modify src/pipeline/orchestrator.ts:**
```typescript
import { saveProgress } from '@/progress/progress-manager'
import type { ProgressState } from '@/progress/types'

// Inside runPipeline, after story completes successfully:

storiesProcessed++

// Save progress after each story
const progressState: ProgressState = {
  epicNumber,
  lastCompletedStoryKey: storyKey,
  currentPhase: null, // Between stories
  timestamp: new Date().toISOString(),
  storiesCompleted: storiesProcessed,
}
await saveProgress(progressState, verbose)
```

### Previous Story Intelligence

**From Story 3.4 (orchestrator.ts):**
- `runPipeline()` processes stories in a while loop
- `storiesProcessed` counter tracks completed stories
- Story key available as `story.key` from `getNextStory()`
- Verbose flag passed through as `verbose` option

**From Story 1.2 (errors.ts):**
- `OrchestratorError` with codes: `YAML_PARSE_ERROR` for file parsing errors
- Pattern: `throw new OrchestratorError(code, message, context)`

**From Story 1.2 (logger.ts):**
- `log.debug(message, verbose)` only logs when verbose is true

### Testing Strategy

**Test file: `__tests__/progress/progress-manager.test.ts`**

```typescript
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { unlink } from 'node:fs/promises'
import { saveProgress, loadProgress, clearProgress } from '@/progress/progress-manager'
import type { ProgressState } from '@/progress/types'

const TEST_STATE: ProgressState = {
  epicNumber: 1,
  lastCompletedStoryKey: '1-1-project-scaffolding',
  currentPhase: null,
  timestamp: new Date().toISOString(),
  storiesCompleted: 1,
}

describe('progress-manager', () => {
  afterEach(async () => {
    // Clean up test files
    try {
      await unlink('progress.txt')
    } catch {
      // Ignore if doesn't exist
    }
    try {
      await unlink('progress.txt.tmp')
    } catch {
      // Ignore if doesn't exist
    }
  })

  describe('saveProgress', () => {
    test('creates progress file with correct content', async () => {
      await saveProgress(TEST_STATE)

      const file = Bun.file('progress.txt')
      const content = await file.text()
      const parsed = JSON.parse(content)

      expect(parsed.epicNumber).toBe(1)
      expect(parsed.lastCompletedStoryKey).toBe('1-1-project-scaffolding')
      expect(parsed.storiesCompleted).toBe(1)
    })

    test('uses atomic write (no temp file left behind)', async () => {
      await saveProgress(TEST_STATE)

      const tempFile = Bun.file('progress.txt.tmp')
      const tempExists = await tempFile.exists()

      expect(tempExists).toBe(false)
    })
  })

  describe('loadProgress', () => {
    test('returns null when no file exists', async () => {
      const result = await loadProgress()
      expect(result).toBeNull()
    })

    test('returns parsed state when file exists', async () => {
      await saveProgress(TEST_STATE)

      const result = await loadProgress()

      expect(result).not.toBeNull()
      expect(result?.epicNumber).toBe(1)
      expect(result?.lastCompletedStoryKey).toBe('1-1-project-scaffolding')
    })

    test('throws on invalid file format', async () => {
      await Bun.write('progress.txt', '{ invalid json }')

      await expect(loadProgress()).rejects.toThrow()
    })
  })

  describe('clearProgress', () => {
    test('removes progress file', async () => {
      await saveProgress(TEST_STATE)

      await clearProgress()

      const file = Bun.file('progress.txt')
      const exists = await file.exists()

      expect(exists).toBe(false)
    })

    test('does not throw when file does not exist', async () => {
      await expect(clearProgress()).resolves.not.toThrow()
    })
  })
})
```

### Functional Requirements Coverage

This story implements:
- **FR10:** El sistema puede guardar el progreso actual en un archivo de estado
- **FR13:** El sistema puede detectar si hay una ejecución previa incompleta (via loadProgress returning non-null)

**Partial coverage (foundations for Story 4.3):**
- **FR11:** El sistema puede resumir ejecución desde el punto donde se detuvo (progress file provides the data)

### Project Structure Notes

**New files to create:**
- `src/progress/types.ts` - ProgressState interface
- `src/progress/schema.ts` - Zod validation schema
- `src/progress/progress-manager.ts` - saveProgress, loadProgress, clearProgress

**Existing files to modify:**
- `src/pipeline/orchestrator.ts` - Add progress saving after each story
- `src/errors.ts` - No changes needed, using existing YAML_PARSE_ERROR code

**Test files to create:**
- `__tests__/progress/types.test.ts`
- `__tests__/progress/schema.test.ts`
- `__tests__/progress/progress-manager.test.ts`

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- New `progress/` module follows same pattern as `sprint/`, `pipeline/`, `executor/`
- Uses `@/` path alias for cross-module imports
- Uses relative imports within progress module
- Maintains kebab-case file naming convention
- Tests mirror src structure in `__tests__/`

### Error Codes Update

**Note:** This story uses existing error code `YAML_PARSE_ERROR` for progress file errors. No new error codes are needed since progress file parsing failures are conceptually similar to YAML parsing failures (data validation errors).

### Verification Checklist

Before marking complete, verify:
1. [x] `src/progress/types.ts` created with `ProgressState` interface
2. [x] `src/progress/schema.ts` created with `progressStateSchema`
3. [x] `src/progress/progress-manager.ts` created with `saveProgress`, `loadProgress`, `clearProgress`
4. [x] `progress.txt` created/updated after each story completes in orchestrator
5. [x] Progress file contains: epicNumber, lastCompletedStoryKey, currentPhase, timestamp, storiesCompleted
6. [x] Atomic writes implemented (write to .tmp, then rename)
7. [x] `loadProgress()` returns null when no file exists
8. [x] `loadProgress()` returns parsed state when file exists
9. [x] `clearProgress()` removes the file
10. [x] `log.debug()` reports save/load operations when verbose
11. [x] `bun run typecheck` passes with no errors
12. [x] `bun test` passes all tests (existing + new)
13. [x] No `as` type casting used anywhere
14. [x] No `!` non-null assertions used
15. [x] No barrel files created (no index.ts in progress/)
16. [x] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#State Persistence]
- [Source: architecture.md#YAML Operations]
- [Source: epics.md#Story 4.1: Progress File Management]
- [Source: prd.md#FR10, FR11, FR13]
- [Source: prd.md#State Persistence & Recovery]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#YAML Operations]
- [Source: 3-4-pipeline-orchestrator-with-observability.md#Implementation Pattern]
- [Source: 1-2-core-error-logging-infrastructure.md#Error Handling Patterns]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- All tests pass: 255 tests across 21 files
- Typecheck passes with no errors

### Completion Notes List

- Created `src/progress/types.ts` with `ProgressState` interface using `Phase` type from pipeline
- Created `src/progress/schema.ts` with Zod validation schema (positive int for epicNumber, non-negative for storiesCompleted, datetime for timestamp)
- Created `src/progress/progress-manager.ts` with `saveProgress`, `loadProgress`, `clearProgress` functions
- Implemented atomic writes using temp file + rename pattern
- Integrated progress saving into `src/pipeline/orchestrator.ts` after each story completes
- Created 26 comprehensive tests covering all AC requirements
- All project coding standards followed (no `as`, no `!`, no barrel files, `@/` path aliases)

### File List

**New files:**
- `src/progress/types.ts`
- `src/progress/schema.ts`
- `src/progress/progress-manager.ts`
- `__tests__/progress/types.test.ts`
- `__tests__/progress/schema.test.ts`
- `__tests__/progress/progress-manager.test.ts`

**Modified files:**
- `src/pipeline/orchestrator.ts` (added progress saving integration)
- `src/errors.ts` (added FILE_WRITE_ERROR, FILE_READ_ERROR codes - code review fix)

## Change Log

- 2026-01-22: Implemented progress file management with atomic writes and full test coverage
