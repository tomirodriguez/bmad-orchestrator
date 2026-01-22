# Story 5.1: Sprint Status Updates

Status: done

## Story

As a **developer**,
I want **the orchestrator to update story status in sprint-status.yaml**,
So that **the sprint status reflects actual progress**.

## Acceptance Criteria

1. **Given** the sprint status manager module **When** `updateStoryStatus(storyKey, newStatus)` is called **Then** the story's status in sprint-status.yaml is updated

2. **Given** a story with status "backlog" **When** processing begins **Then** status is updated to "in-progress"

3. **Given** a story in "in-progress" status **When** all 3 phases complete successfully **Then** status is updated to "done"

4. **Given** an update to sprint-status.yaml **When** the file is written **Then** it uses atomic writes (write to temp file, then rename)

5. **Given** an update to sprint-status.yaml **When** the file is written **Then** the file is validated with Zod schema before writing

6. **Given** a status update **When** it completes **Then** `log.info()` reports the status change

7. **Given** an invalid status transition **When** `updateStoryStatus()` is called **Then** an `OrchestratorError` with appropriate code is thrown

## Tasks / Subtasks

- [x] Task 1: Add `updateStoryStatus()` function to status-manager.ts (AC: #1, #4, #5, #6, #7)
  - [x] In `src/sprint/status-manager.ts`, add `updateStoryStatus(storyKey: string, newStatus: StoryStatusValue, verbose?: boolean): Promise<void>`
  - [x] Read current file content
  - [x] Parse YAML and validate with `SprintStatusSchema`
  - [x] Update the specific story key's status
  - [x] Serialize back to YAML
  - [x] Write using atomic pattern (temp file + rename)
  - [x] Log status change with `log.info()`

- [x] Task 2: Add StoryStatusValue type (AC: #7)
  - [x] In `src/sprint/types.ts`, add type `StoryStatusValue = 'backlog' | 'ready-for-dev' | 'in-progress' | 'review' | 'done'`
  - [x] Add Zod schema `StoryStatusValueSchema` for validation

- [x] Task 3: Add error code for invalid story key (AC: #7)
  - [x] In `src/errors.ts`, add `'STORY_NOT_FOUND'` to `ErrorCode` type
  - [x] Throw `OrchestratorError('STORY_NOT_FOUND', ...)` when story key doesn't exist in file

- [x] Task 4: Integrate status updates into orchestrator (AC: #2, #3)
  - [x] In `src/pipeline/orchestrator.ts`, import `updateStoryStatus` from `@/sprint/status-manager`
  - [x] Before processing a story, call `updateStoryStatus(storyKey, 'in-progress', verbose)`
  - [x] After all 3 phases complete successfully, call `updateStoryStatus(storyKey, 'done', verbose)`

- [x] Task 5: Handle status update errors gracefully (AC: #7)
  - [x] In orchestrator, wrap status updates in try-catch
  - [x] Log warning if status update fails but don't abort pipeline
  - [x] Continue processing even if status update fails (non-critical path)

- [x] Task 6: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/sprint/status-manager-update.test.ts`
  - [x] Test `updateStoryStatus()` updates correct key
  - [x] Test atomic write pattern (temp file created then renamed)
  - [x] Test validation before write
  - [x] Test error thrown for non-existent story key
  - [x] Test `log.info()` is called with status change message
  - [x] Add integration test in `__tests__/pipeline/orchestrator.test.ts` for status updates during processing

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
const parsed = yaml.parse(content) as SprintStatus

// GOOD - Use Zod safeParse
const result = SprintStatusSchema.safeParse(yaml.parse(content))
if (!result.success) throw new OrchestratorError('YAML_PARSE_ERROR', ...)
const status = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const currentStatus = status.development_status[storyKey]!

// GOOD
const currentStatus = status.development_status[storyKey]
if (currentStatus === undefined) {
  throw new OrchestratorError('STORY_NOT_FOUND', ...)
}
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

// Use relative for same module
import { SprintStatusSchema, type SprintStatus } from './types'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('STORY_NOT_FOUND', `Story ${storyKey} not found in sprint-status.yaml`, { storyKey })
```

5. **Always use the leveled logger:**
```typescript
log.info(`Story ${storyKey}: Status updated ${oldStatus} -> ${newStatus}`)
log.debug(`Writing sprint status to: ${filePath}`, verbose)
```

### Architecture Requirements

**From architecture.md - YAML Operations:**

> **Always use atomic writes:**
> ```typescript
> // Write to temp, then rename
> await Bun.write(`${path}.tmp`, content)
> await rename(`${path}.tmp`, path)
> ```

**From architecture.md - State Files:**

| File | Purpose | Format |
|------|---------|--------|
| `sprint-status.yaml` | Story states (BMAD standard) | YAML |

**From PRD - Functional Requirements:**

> FR8: El sistema puede actualizar el status de una story en sprint-status.yaml

### Existing status-manager.ts Implementation

**Current file (`src/sprint/status-manager.ts`) has:**
- `readSprintStatus()` function that parses and validates YAML
- Uses `parse as parseYaml` from 'yaml' package
- Validates with `SprintStatusSchema.safeParse()`
- Throws `OrchestratorError` with appropriate codes

**The new `updateStoryStatus()` should follow the same patterns:**
```typescript
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { rename } from 'node:fs/promises'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { SprintStatusSchema, type SprintStatus, type StoryStatusValue } from './types'

/**
 * Updates a story's status in sprint-status.yaml
 *
 * @param storyKey - Story key to update (e.g., "5-1-sprint-status-updates")
 * @param newStatus - New status value
 * @param verbose - Whether to enable debug logging
 * @param filePath - Path to sprint-status.yaml (defaults to standard location)
 * @throws {OrchestratorError} With code STORY_NOT_FOUND if story key doesn't exist
 * @throws {OrchestratorError} With code YAML_PARSE_ERROR if file is invalid
 */
export async function updateStoryStatus(
  storyKey: string,
  newStatus: StoryStatusValue,
  verbose: boolean = false,
  filePath: string = DEFAULT_PATH
): Promise<void> {
  log.debug(`Updating story status: ${storyKey} -> ${newStatus}`, verbose)

  // Read current file
  const file = Bun.file(filePath)
  const exists = await file.exists()

  if (!exists) {
    throw new OrchestratorError(
      'SPRINT_STATUS_NOT_FOUND',
      `Sprint status file not found: ${filePath}`,
      { filePath }
    )
  }

  // Parse and validate
  let content: string
  let status: SprintStatus

  try {
    content = await file.text()
    const parsed = parseYaml(content)
    const result = SprintStatusSchema.safeParse(parsed)

    if (!result.success) {
      throw new OrchestratorError(
        'YAML_PARSE_ERROR',
        'Sprint status file has invalid structure',
        { filePath, validationErrors: result.error.flatten() }
      )
    }

    status = result.data
  } catch (error) {
    if (error instanceof OrchestratorError) throw error
    const message = error instanceof Error ? error.message : 'Unknown parsing error'
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      `Failed to parse sprint status YAML: ${message}`,
      { filePath, originalError: message }
    )
  }

  // Verify story exists
  const currentStatus = status.development_status[storyKey]
  if (currentStatus === undefined) {
    throw new OrchestratorError(
      'STORY_NOT_FOUND',
      `Story ${storyKey} not found in sprint-status.yaml`,
      { storyKey, filePath }
    )
  }

  // Update status
  status.development_status[storyKey] = newStatus

  // Re-validate after mutation (belt and suspenders)
  const validateResult = SprintStatusSchema.safeParse(status)
  if (!validateResult.success) {
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Invalid sprint status after update',
      { validationErrors: validateResult.error.flatten() }
    )
  }

  // Serialize back to YAML (preserve comments using original content as base)
  const newContent = stringifyYaml(validateResult.data)

  // Atomic write: temp file + rename
  const tempPath = `${filePath}.tmp`
  await Bun.write(tempPath, newContent)
  await rename(tempPath, filePath)

  log.info(`Story ${storyKey}: Status updated ${currentStatus} -> ${newStatus}`)
}
```

### Orchestrator Integration

**Modify `src/pipeline/orchestrator.ts`:**

```typescript
import { readSprintStatus, updateStoryStatus } from '@/sprint/status-manager'

// In the story processing loop, before processStory():
try {
  await updateStoryStatus(storyKey, 'in-progress', verbose)
} catch (error) {
  // Non-critical - log warning but don't abort
  const message = error instanceof Error ? error.message : String(error)
  log.warn(`Failed to update story status to in-progress: ${message}`)
}

// After processStory() completes successfully:
try {
  await updateStoryStatus(storyKey, 'done', verbose)
} catch (error) {
  // Non-critical - log warning but don't abort
  const message = error instanceof Error ? error.message : String(error)
  log.warn(`Failed to update story status to done: ${message}`)
}
```

### StoryStatusValue Type Definition

**Add to `src/sprint/types.ts`:**

```typescript
import { z } from 'zod'

/**
 * Valid status values for stories in sprint-status.yaml
 *
 * Status transitions:
 *   backlog -> ready-for-dev (via create-story workflow)
 *   ready-for-dev -> in-progress (via orchestrator)
 *   in-progress -> review (manual or via workflow)
 *   review -> done (via code-review workflow)
 *   in-progress -> done (direct, via orchestrator after all phases)
 */
export const StoryStatusValueSchema = z.enum([
  'backlog',
  'ready-for-dev',
  'in-progress',
  'review',
  'done',
])

export type StoryStatusValue = z.infer<typeof StoryStatusValueSchema>
```

### Error Code Addition

**Add to `src/errors.ts`:**

```typescript
export type ErrorCode =
  | 'NO_STORIES'
  | 'SPRINT_STATUS_NOT_FOUND'
  | 'CLAUDE_SPAWN_FAILED'
  | 'PHASE_TIMEOUT'
  | 'YAML_PARSE_ERROR'
  | 'CONFIG_INVALID'
  | 'INVALID_EPIC_NUMBER'
  | 'ALREADY_RUNNING'
  | 'FILE_READ_ERROR'
  | 'FILE_WRITE_ERROR'
  | 'STORY_NOT_FOUND'  // NEW
```

### Previous Story Intelligence

**From Story 4.3 (resume-from-interruption.md):**
- Atomic write pattern for progress file is well-established
- Logger pattern with `log.info()`, `log.debug()`, `log.warn()` confirmed
- Try-catch wrapping for non-critical operations (like status updates) is acceptable
- Error handling pattern: catch, log warning, continue

**From Story 4.1 (progress-file-management.md):**
- Atomic write implementation confirmed: `Bun.write(temp)` then `rename(temp, final)`
- Uses `rename` from `node:fs/promises`

**From Story 3.4 (pipeline-orchestrator.md):**
- Orchestrator already re-reads sprint status in the loop (line 344)
- Status update integration point is clear: before `processStory()` and after successful completion

### Git Intelligence

**Recent commits show established patterns:**
- `feat(pipeline): pass explicit story paths to BMAD workflows` - orchestrator enhancements
- `feat(pipeline): add resume from interruption capability` - progress file atomic writes
- `feat(progress): add lock file for concurrent run prevention` - atomic file operations

### Testing Strategy

**Test file: `__tests__/sprint/status-manager-update.test.ts`**

```typescript
import { describe, test, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test'
import { updateStoryStatus } from '@/sprint/status-manager'
import { OrchestratorError } from '@/errors'
import * as logger from '@/logger'
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const TEST_DIR = '__tests__/fixtures/temp-sprint-update'
const TEST_FILE = join(TEST_DIR, 'sprint-status.yaml')

const validYaml = `
generated: 2026-01-22
project: test-project
tracking_system: file-system
story_location: _bmad-output/implementation-artifacts
development_status:
  epic-5: in-progress
  5-1-sprint-status-updates: backlog
  5-2-auto-commit: backlog
`

describe('updateStoryStatus', () => {
  beforeEach(async () => {
    await mkdir(TEST_DIR, { recursive: true })
    await writeFile(TEST_FILE, validYaml)
  })

  afterEach(async () => {
    await rm(TEST_DIR, { recursive: true, force: true })
  })

  test('updates story status correctly', async () => {
    await updateStoryStatus('5-1-sprint-status-updates', 'in-progress', false, TEST_FILE)

    const content = await readFile(TEST_FILE, 'utf-8')
    expect(content).toContain('5-1-sprint-status-updates: in-progress')
  })

  test('throws STORY_NOT_FOUND for non-existent story', async () => {
    await expect(
      updateStoryStatus('non-existent-story', 'done', false, TEST_FILE)
    ).rejects.toThrow(OrchestratorError)

    try {
      await updateStoryStatus('non-existent-story', 'done', false, TEST_FILE)
    } catch (error) {
      expect(error).toBeInstanceOf(OrchestratorError)
      expect((error as OrchestratorError).code).toBe('STORY_NOT_FOUND')
    }
  })

  test('uses atomic write pattern', async () => {
    // The temp file should be cleaned up after successful write
    await updateStoryStatus('5-1-sprint-status-updates', 'done', false, TEST_FILE)

    // Verify temp file doesn't exist
    const tempExists = await Bun.file(`${TEST_FILE}.tmp`).exists()
    expect(tempExists).toBe(false)

    // Verify main file was updated
    const content = await readFile(TEST_FILE, 'utf-8')
    expect(content).toContain('5-1-sprint-status-updates: done')
  })

  test('logs status change with log.info', async () => {
    const infoSpy = spyOn(logger.log, 'info')

    await updateStoryStatus('5-1-sprint-status-updates', 'in-progress', false, TEST_FILE)

    expect(infoSpy).toHaveBeenCalled()
    const calls = infoSpy.mock.calls
    const statusUpdateCall = calls.find((call: string[]) =>
      call[0]?.includes('Status updated')
    )
    expect(statusUpdateCall).toBeDefined()
  })
})
```

### Functional Requirements Coverage

This story implements:
- **FR8:** El sistema puede actualizar el status de una story en sprint-status.yaml

**Enables for Story 5.2 (Auto-Commit):**
- Status updates provide the foundation for knowing when to commit

**Also supports NFR:**
- **NFR7:** El sistema debe leer/escribir sprint-status.yaml sin corromper el formato YAML

### Project Structure Notes

**Files to modify:**
- `src/sprint/status-manager.ts` - Add `updateStoryStatus()` function
- `src/sprint/types.ts` - Add `StoryStatusValue` type and schema
- `src/errors.ts` - Add `STORY_NOT_FOUND` error code
- `src/pipeline/orchestrator.ts` - Integrate status updates

**Files to create:**
- `__tests__/sprint/status-manager-update.test.ts` - Tests for new functionality

**Alignment with unified project structure:**
- Extends existing `status-manager.ts` rather than creating new module
- Follows established patterns from existing code
- Uses `@/` path alias for cross-module imports
- Maintains kebab-case file naming convention
- Tests extend existing test structure in `__tests__/`

### Edge Cases to Handle

1. **File doesn't exist**: Throw `SPRINT_STATUS_NOT_FOUND`
2. **Story key doesn't exist**: Throw `STORY_NOT_FOUND`
3. **YAML is malformed**: Throw `YAML_PARSE_ERROR`
4. **Write fails mid-operation**: Temp file should remain (won't corrupt original)
5. **Concurrent updates**: Lock file from Epic 4 prevents this at orchestrator level
6. **Empty development_status object**: Should still work if key exists
7. **Special characters in story key**: Should handle kebab-case keys correctly

### Verification Checklist

Before marking complete, verify:
1. [ ] `updateStoryStatus()` function added to `status-manager.ts`
2. [ ] `StoryStatusValue` type added to `types.ts`
3. [ ] `STORY_NOT_FOUND` error code added to `errors.ts`
4. [ ] Atomic write pattern used (temp file + rename)
5. [ ] Zod validation before writing
6. [ ] `log.info()` reports status changes
7. [ ] `OrchestratorError` thrown for invalid story key
8. [ ] Orchestrator calls `updateStoryStatus('in-progress')` before processing
9. [ ] Orchestrator calls `updateStoryStatus('done')` after successful completion
10. [ ] Status update errors logged as warnings (non-blocking)
11. [ ] `bun run typecheck` passes with no errors
12. [ ] `bun test` passes all tests (existing + new)
13. [ ] No `as` type casting used anywhere
14. [ ] No `!` non-null assertions used
15. [ ] No barrel files created
16. [ ] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#YAML Operations]
- [Source: architecture.md#State Files]
- [Source: epics.md#Story 5.1: Sprint Status Updates]
- [Source: prd.md#FR8]
- [Source: prd.md#NFR7]
- [Source: project-context.md#YAML Operations]
- [Source: project-context.md#TypeScript Rules]
- [Source: 4-3-resume-from-interruption.md#Atomic Write Pattern]
- [Source: 4-1-progress-file-management.md#Progress Manager Implementation]
- [Source: src/sprint/status-manager.ts#readSprintStatus Implementation]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Implementation completed without debug issues

### Completion Notes List

- Implemented `updateStoryStatus()` function in `src/sprint/status-manager.ts` following existing patterns
- Added `StoryStatusValue` type and `StoryStatusValueSchema` Zod schema to `src/sprint/types.ts`
- Added `STORY_NOT_FOUND` error code to `src/errors.ts`
- Integrated status updates into orchestrator with graceful error handling (non-blocking)
- Created comprehensive test suite in `__tests__/sprint/status-manager-update.test.ts` (12 tests)
- Added 8 integration tests in `__tests__/pipeline/orchestrator.test.ts` for status update verification
- All 336 tests pass with `bun test`
- TypeScript compilation passes with `bun run typecheck`
- No type casting (`as`), non-null assertions (`!`), or barrel files used

### File List

**Modified:**
- `src/sprint/status-manager.ts` - Added `updateStoryStatus()` function with atomic writes
- `src/sprint/types.ts` - Added `StoryStatusValue` type and `StoryStatusValueSchema`
- `src/errors.ts` - Added `STORY_NOT_FOUND` error code
- `src/pipeline/orchestrator.ts` - Integrated status updates before/after story processing
- `__tests__/pipeline/orchestrator.test.ts` - Added 8 tests for status update integration

**Created:**
- `__tests__/sprint/status-manager-update.test.ts` - 12 tests for `updateStoryStatus()` function

## Change Log

| Date | Change Description |
|------|-------------------|
| 2026-01-22 | Initial implementation of sprint status updates (Story 5.1) |
| 2026-01-22 | Code review passed - Fixed: updated project-context.md with missing error codes (STORY_NOT_FOUND, FILE_WRITE_ERROR, FILE_READ_ERROR, ALREADY_RUNNING) |

