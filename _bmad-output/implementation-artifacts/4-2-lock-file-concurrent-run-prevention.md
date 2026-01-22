# Story 4.2: Lock File & Concurrent Run Prevention

Status: done

## Story

As a **developer**,
I want **to prevent multiple orchestrator instances from running simultaneously**,
So that **there are no conflicts or race conditions**.

## Acceptance Criteria

1. **Given** the orchestrator starts **When** no lock file exists **Then** `.bmad-orchestrator.lock` is created with PID and start timestamp

2. **Given** the orchestrator starts **When** lock file exists AND PID is still running **Then** abort with error message and `OrchestratorError` code `ALREADY_RUNNING`

3. **Given** the orchestrator starts **When** lock file exists BUT PID is dead **Then** warn user, remove stale lock, and proceed

4. **Given** the pipeline completes normally **When** exiting **Then** lock file is removed

5. **Given** a signal is received (SIGINT/SIGTERM) **When** cleanup handler runs **Then** lock file is removed

6. **Given** lock file content **When** read **Then** contains PID (number) and startTimestamp (ISO string)

## Tasks / Subtasks

- [x] Task 1: Define lock file types (AC: #6)
  - [x] Create `src/progress/lock-types.ts` with `LockFileContent` interface
  - [x] Define fields: `pid: number`, `startTimestamp: string`
  - [x] Export types for use in lock manager

- [x] Task 2: Create Zod schema for lock file validation (AC: #6)
  - [x] Create `src/progress/lock-schema.ts`
  - [x] Define `lockFileContentSchema` with pid (positive integer) and startTimestamp (datetime)
  - [x] Export schema for use in lock manager

- [x] Task 3: Create lock manager module (AC: #1, #2, #3, #4, #5)
  - [x] Create `src/progress/lock-manager.ts`
  - [x] Define `LOCK_FILE = '.bmad-orchestrator.lock'` constant
  - [x] Implement `acquireLock(verbose?: boolean): Promise<void>` - creates lock or throws
  - [x] Implement `releaseLock(verbose?: boolean): Promise<void>` - removes lock file
  - [x] Implement `isProcessRunning(pid: number): boolean` - checks if PID is alive
  - [x] Use atomic writes: write to `.lock.tmp`, then rename

- [x] Task 4: Implement PID validation logic (AC: #2, #3)
  - [x] In `acquireLock()`, check if lock file exists
  - [x] If exists, read and parse lock file content
  - [x] Call `isProcessRunning(pid)` to check if process is still alive
  - [x] If alive: throw `OrchestratorError` with code `ALREADY_RUNNING`
  - [x] If dead: `log.warn()` about stale lock, remove it, create new lock

- [x] Task 5: Implement process liveness check (AC: #2, #3)
  - [x] Implement `isProcessRunning(pid)` using `process.kill(pid, 0)`
  - [x] Return `true` if process exists (no error thrown)
  - [x] Return `false` if `ESRCH` error (process not found)
  - [x] Return `false` if `EPERM` error (process exists but different user - treat as not our process)
  - [x] Handle edge cases gracefully

- [x] Task 6: Integrate lock file into orchestrator (AC: #1, #4)
  - [x] In `src/pipeline/orchestrator.ts`, import `acquireLock`, `releaseLock`
  - [x] Call `acquireLock()` at the START of `runPipeline()` before any processing
  - [x] Call `releaseLock()` at the END of `runPipeline()` after all processing completes (in finally block)

- [x] Task 7: Integrate lock cleanup into signal handlers (AC: #5)
  - [x] In `src/executor/process-manager.ts`, import `releaseLockSync`
  - [x] Call `releaseLockSync()` in `cleanup()` function before killing child processes
  - [x] Ensure lock release happens even if cleanup fails

- [x] Task 8: Add ALREADY_RUNNING error code (AC: #2)
  - [x] Add `'ALREADY_RUNNING'` to `ErrorCode` type in `src/errors.ts`

- [x] Task 9: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/progress/lock-types.test.ts` - type validation tests
  - [x] Create `__tests__/progress/lock-schema.test.ts` - Zod schema tests
  - [x] Create `__tests__/progress/lock-manager.test.ts`
  - [x] Test `acquireLock()` creates file with correct content
  - [x] Test `acquireLock()` throws `ALREADY_RUNNING` when lock exists with live PID
  - [x] Test `acquireLock()` removes stale lock and creates new one
  - [x] Test `releaseLock()` removes the lock file
  - [x] Test `releaseLock()` does not throw when no file exists
  - [x] Test `isProcessRunning()` returns true for current process PID
  - [x] Test `isProcessRunning()` returns false for non-existent PID (e.g., 999999)
  - [x] Test atomic write behavior (temp file, rename)

- [x] Task 10: Verify all modules compile and tests pass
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
const lock = data as LockFileContent

// GOOD - Use Zod validation
const result = lockFileContentSchema.safeParse(data)
if (!result.success) throw new OrchestratorError('YAML_PARSE_ERROR', 'Invalid lock file')
const lock = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const pid = lock!.pid

// GOOD
const pid = lock?.pid ?? 0
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

// Use relative for same module
import type { LockFileContent } from './lock-types'
import { lockFileContentSchema } from './lock-schema'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('ALREADY_RUNNING', 'Another orchestrator instance is running', { pid, lockFile })
```

5. **Always use the leveled logger:**
```typescript
log.warn('Removing stale lock file (PID no longer running)', verbose)
log.debug('Lock file acquired', verbose)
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

**New files location (same module as progress):**
```
src/
├── progress/
│   ├── types.ts           # ProgressState interface (existing)
│   ├── schema.ts          # Zod validation schema (existing)
│   ├── progress-manager.ts # saveProgress, loadProgress (existing)
│   ├── lock-types.ts      # LockFileContent interface (NEW)
│   ├── lock-schema.ts     # Zod lock schema (NEW)
│   └── lock-manager.ts    # acquireLock, releaseLock (NEW)
```

### Type Definitions

**src/progress/lock-types.ts:**
```typescript
/**
 * Content of the lock file for concurrent run prevention
 */
export interface LockFileContent {
  /** Process ID of the orchestrator holding the lock */
  pid: number
  /** ISO timestamp of when the lock was acquired */
  startTimestamp: string
}
```

### Schema Definition

**src/progress/lock-schema.ts:**
```typescript
import { z } from 'zod'

/**
 * Zod schema for validating lock file content
 */
export const lockFileContentSchema = z.object({
  pid: z.number().int().positive(),
  startTimestamp: z.string().datetime(),
})

export type LockFileContentFromSchema = z.infer<typeof lockFileContentSchema>
```

### Lock Manager Implementation

**src/progress/lock-manager.ts:**
```typescript
import { rename, unlink } from 'node:fs/promises'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { lockFileContentSchema } from './lock-schema'
import type { LockFileContent } from './lock-types'

/**
 * Lock file path for concurrent run prevention
 */
export const LOCK_FILE = '.bmad-orchestrator.lock'

/**
 * Checks if a process with the given PID is still running
 *
 * @param pid - Process ID to check
 * @returns true if process is running, false otherwise
 */
export function isProcessRunning(pid: number): boolean {
  try {
    // Sending signal 0 doesn't actually send a signal,
    // but checks if the process exists and we have permission
    process.kill(pid, 0)
    return true
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error) {
      const errnoError = error as { code?: string }
      // ESRCH: No such process
      // EPERM: No permission (process exists but different user - not our process)
      if (errnoError.code === 'ESRCH' || errnoError.code === 'EPERM') {
        return false
      }
    }
    // For any other error, assume process is not running
    return false
  }
}

/**
 * Acquires the lock file, preventing concurrent runs
 *
 * @param verbose - Enable verbose logging
 * @throws OrchestratorError with code ALREADY_RUNNING if lock is held by live process
 */
export async function acquireLock(verbose = false): Promise<void> {
  const file = Bun.file(LOCK_FILE)
  const exists = await file.exists()

  if (exists) {
    // Check if lock is stale
    try {
      const content = await file.text()
      const data: unknown = JSON.parse(content)
      const result = lockFileContentSchema.safeParse(data)

      if (result.success) {
        const { pid, startTimestamp } = result.data

        if (isProcessRunning(pid)) {
          throw new OrchestratorError(
            'ALREADY_RUNNING',
            `Another orchestrator instance is running (PID: ${pid}, started: ${startTimestamp})`,
            { pid, startTimestamp, lockFile: LOCK_FILE }
          )
        }

        // Process is dead, lock is stale
        log.warn(`Removing stale lock file (PID ${pid} no longer running)`)
        await unlink(LOCK_FILE)
      } else {
        // Invalid lock file format, remove it
        log.warn('Removing invalid lock file')
        await unlink(LOCK_FILE)
      }
    } catch (error) {
      if (error instanceof OrchestratorError) {
        throw error
      }
      // Error reading lock file, try to remove it
      log.warn('Error reading lock file, attempting to remove')
      try {
        await unlink(LOCK_FILE)
      } catch {
        // Ignore removal error
      }
    }
  }

  // Create new lock file
  const lockContent: LockFileContent = {
    pid: process.pid,
    startTimestamp: new Date().toISOString(),
  }

  const tempPath = `${LOCK_FILE}.tmp`
  const content = JSON.stringify(lockContent, null, 2)

  try {
    // Atomic write: temp file then rename
    await Bun.write(tempPath, content)
    await rename(tempPath, LOCK_FILE)
    log.debug(`Lock acquired (PID: ${process.pid})`, verbose)
  } catch (error) {
    // Clean up temp file if it exists
    try {
      await unlink(tempPath)
    } catch {
      // Ignore cleanup errors
    }
    throw new OrchestratorError(
      'FILE_WRITE_ERROR',
      'Failed to create lock file',
      { error: error instanceof Error ? error.message : String(error) }
    )
  }
}

/**
 * Releases the lock file
 *
 * @param verbose - Enable verbose logging
 */
export async function releaseLock(verbose = false): Promise<void> {
  const file = Bun.file(LOCK_FILE)
  const exists = await file.exists()

  if (exists) {
    try {
      await unlink(LOCK_FILE)
      log.debug('Lock released', verbose)
    } catch (error) {
      // Log but don't throw - we want cleanup to continue
      log.warn(`Failed to remove lock file: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}
```

### Orchestrator Integration

**Modify src/pipeline/orchestrator.ts:**
```typescript
import { acquireLock, releaseLock } from '@/progress/lock-manager'

export async function runPipeline(
  epicNumber: number,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  const { verbose = false, onError = 'abort', cwd } = options
  const startTime = Date.now()
  const errors: StoryError[] = []
  let storiesProcessed = 0

  // Acquire lock before any processing
  await acquireLock(verbose)

  try {
    log.info(`Epic ${epicNumber}: Starting...`)

    // ... existing pipeline logic ...

    return {
      storiesProcessed,
      success,
      errors,
      durationMs,
    }
  } finally {
    // Always release lock, even on error
    await releaseLock(verbose)
  }
}
```

### Process Manager Integration

**Modify src/executor/process-manager.ts:**
```typescript
import { releaseLock } from '@/progress/lock-manager'

export function cleanup(): void {
  // Prevent multiple concurrent cleanup calls
  if (cleanupInProgress) return
  cleanupInProgress = true

  // Release lock first (before killing child processes)
  // Use sync-safe approach since we're in signal handler
  try {
    // Note: For signal handlers, we need synchronous cleanup
    // But releaseLock is async. Best effort: queue it
    releaseLock().catch(() => {
      // Ignore errors during cleanup
    })
  } catch {
    // Ignore lock release errors during cleanup
  }

  // ... existing cleanup code for child processes ...
}
```

**Note:** Since signal handlers need synchronous execution, consider creating a synchronous `releaseLockSync()` variant:

```typescript
import { unlinkSync, existsSync } from 'node:fs'

/**
 * Synchronously releases the lock file (for use in signal handlers)
 */
export function releaseLockSync(): void {
  try {
    if (existsSync(LOCK_FILE)) {
      unlinkSync(LOCK_FILE)
    }
  } catch {
    // Ignore errors during cleanup
  }
}
```

### Previous Story Intelligence

**From Story 4.1 (progress-manager.ts):**
- Uses same atomic write pattern: write to `.tmp`, then `rename()`
- Uses `Bun.file().exists()` for file existence check
- Uses `Bun.write()` for writing content
- Error handling with `OrchestratorError` and specific codes
- `log.debug()` for verbose logging

**From Story 3.1 (process-manager.ts):**
- Signal handlers already installed for SIGINT/SIGTERM
- `cleanup()` function is the central cleanup handler
- Uses `process.kill(pid, 'SIGTERM')` pattern for killing processes
- Error handling distinguishes ESRCH (no such process) and EPERM (no permission)

**From Story 1.2 (errors.ts):**
- `OrchestratorError` class with `code`, `message`, `context`
- Need to add new error code `ALREADY_RUNNING`

### Git Intelligence

**Recent commits show patterns:**
- `feat(progress): add progress file management with atomic writes` - same module pattern
- `feat(executor): add process manager with PID tracking and signal handling` - signal patterns

### Testing Strategy

**Test file: `__tests__/progress/lock-manager.test.ts`**

```typescript
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { unlinkSync, existsSync } from 'node:fs'
import {
  acquireLock,
  releaseLock,
  isProcessRunning,
  LOCK_FILE,
} from '@/progress/lock-manager'
import { OrchestratorError } from '@/errors'

describe('lock-manager', () => {
  afterEach(() => {
    // Clean up lock files
    try {
      if (existsSync(LOCK_FILE)) unlinkSync(LOCK_FILE)
      if (existsSync(`${LOCK_FILE}.tmp`)) unlinkSync(`${LOCK_FILE}.tmp`)
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('isProcessRunning', () => {
    test('returns true for current process PID', () => {
      expect(isProcessRunning(process.pid)).toBe(true)
    })

    test('returns false for non-existent PID', () => {
      // Use a very high PID that's unlikely to exist
      expect(isProcessRunning(999999)).toBe(false)
    })

    test('returns false for PID 0', () => {
      expect(isProcessRunning(0)).toBe(false)
    })
  })

  describe('acquireLock', () => {
    test('creates lock file with correct content', async () => {
      await acquireLock()

      const file = Bun.file(LOCK_FILE)
      const exists = await file.exists()
      expect(exists).toBe(true)

      const content = await file.text()
      const data = JSON.parse(content)

      expect(data.pid).toBe(process.pid)
      expect(typeof data.startTimestamp).toBe('string')
    })

    test('throws ALREADY_RUNNING when lock exists with live PID', async () => {
      // Create lock with current PID (which is running)
      await Bun.write(
        LOCK_FILE,
        JSON.stringify({
          pid: process.pid,
          startTimestamp: new Date().toISOString(),
        })
      )

      await expect(acquireLock()).rejects.toThrow(OrchestratorError)

      try {
        await acquireLock()
      } catch (error) {
        expect(error).toBeInstanceOf(OrchestratorError)
        if (error instanceof OrchestratorError) {
          expect(error.code).toBe('ALREADY_RUNNING')
        }
      }
    })

    test('removes stale lock and creates new one', async () => {
      // Create lock with non-existent PID
      await Bun.write(
        LOCK_FILE,
        JSON.stringify({
          pid: 999999,
          startTimestamp: new Date().toISOString(),
        })
      )

      // Should not throw, should replace stale lock
      await acquireLock()

      const file = Bun.file(LOCK_FILE)
      const content = await file.text()
      const data = JSON.parse(content)

      expect(data.pid).toBe(process.pid)
    })

    test('uses atomic write (no temp file left behind)', async () => {
      await acquireLock()

      const tempExists = existsSync(`${LOCK_FILE}.tmp`)
      expect(tempExists).toBe(false)
    })
  })

  describe('releaseLock', () => {
    test('removes lock file', async () => {
      await acquireLock()
      await releaseLock()

      const file = Bun.file(LOCK_FILE)
      const exists = await file.exists()

      expect(exists).toBe(false)
    })

    test('does not throw when no file exists', async () => {
      await expect(releaseLock()).resolves.not.toThrow()
    })
  })
})
```

### Functional Requirements Coverage

This story implements:
- **FR12:** El sistema puede pausar la ejecución de forma controlada (lock prevents conflicts)
- **FR13:** El sistema puede detectar si hay una ejecución previa incompleta (lock + progress file combo)

**Also supports NFR:**
- **NFR1:** El sistema debe completar una ejecución de epic sin crashes no manejados (lock prevents race conditions)

### Project Structure Notes

**New files to create:**
- `src/progress/lock-types.ts` - LockFileContent interface
- `src/progress/lock-schema.ts` - Zod validation schema
- `src/progress/lock-manager.ts` - acquireLock, releaseLock, isProcessRunning

**Existing files to modify:**
- `src/errors.ts` - Add `ALREADY_RUNNING` error code
- `src/pipeline/orchestrator.ts` - Add lock acquisition/release
- `src/executor/process-manager.ts` - Add lock release to cleanup handler

**Test files to create:**
- `__tests__/progress/lock-types.test.ts`
- `__tests__/progress/lock-schema.test.ts`
- `__tests__/progress/lock-manager.test.ts`

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Lock manager lives in `progress/` module alongside progress-manager
- Uses `@/` path alias for cross-module imports
- Uses relative imports within progress module
- Maintains kebab-case file naming convention
- Tests mirror src structure in `__tests__/`

### Edge Cases to Handle

1. **Lock file corrupted/invalid JSON**: Remove and create new lock
2. **Lock file with invalid schema**: Remove and create new lock
3. **Lock file permission errors**: Throw appropriate error
4. **Signal received during lock acquisition**: Cleanup should still work
5. **Multiple rapid SIGINT/SIGTERM**: cleanupInProgress flag prevents double cleanup

### Verification Checklist

Before marking complete, verify:
1. [ ] `src/progress/lock-types.ts` created with `LockFileContent` interface
2. [ ] `src/progress/lock-schema.ts` created with `lockFileContentSchema`
3. [ ] `src/progress/lock-manager.ts` created with `acquireLock`, `releaseLock`, `isProcessRunning`
4. [ ] `ALREADY_RUNNING` error code added to `src/errors.ts`
5. [ ] `.bmad-orchestrator.lock` created when pipeline starts
6. [ ] Lock file contains: PID, startTimestamp
7. [ ] If lock exists with live PID, abort with `ALREADY_RUNNING` error
8. [ ] If lock exists with dead PID, warn and remove stale lock
9. [ ] Lock file removed on normal pipeline completion
10. [ ] Lock file removed in cleanup handler (signals)
11. [ ] Atomic writes implemented (write to .tmp, then rename)
12. [ ] `bun run typecheck` passes with no errors
13. [ ] `bun test` passes all tests (existing + new)
14. [ ] No `as` type casting used anywhere
15. [ ] No `!` non-null assertions used
16. [ ] No barrel files created (no index.ts in progress/)
17. [ ] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#State Persistence]
- [Source: architecture.md#Process Management]
- [Source: epics.md#Story 4.2: Lock File & Concurrent Run Prevention]
- [Source: prd.md#FR12, FR13]
- [Source: prd.md#Process Management (CRITICO)]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Process Management Rules (CRITICAL)]
- [Source: 4-1-progress-file-management.md#Atomic Write Pattern]
- [Source: 3-1-process-manager-signal-handling.md#Signal Handling Patterns]
- [Source: 1-2-core-error-logging-infrastructure.md#Error Handling Patterns]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - No debugging issues encountered

### Completion Notes List

- ✅ Implemented `LockFileContent` interface in `src/progress/lock-types.ts`
- ✅ Created Zod schema `lockFileContentSchema` in `src/progress/lock-schema.ts`
- ✅ Implemented lock manager with `acquireLock()`, `releaseLock()`, `releaseLockSync()`, and `isProcessRunning()` functions
- ✅ Added `ALREADY_RUNNING` error code to `src/errors.ts`
- ✅ Integrated lock acquisition/release into `runPipeline()` with try/finally pattern
- ✅ Added `releaseLockSync()` to signal handler cleanup in process-manager.ts
- ✅ Used `getErrorCode()` helper instead of type casting for NodeJS error codes
- ✅ Atomic writes implemented: write to `.tmp` then rename
- ✅ All 287 tests pass, typecheck passes
- ✅ No `as` type casting, no `!` assertions, no barrel files

### Code Review Fixes (2026-01-22)

- ✅ [H1] Removed `as` type casting from test file - replaced with Zod schema validation
- ✅ [M1] Extracted duplicated `getErrorCode()` helper to `src/errors.ts` (DRY principle)
- ✅ [M2] Added ISO timestamp format validation to stale lock test

### File List

**New files created:**
- `src/progress/lock-types.ts` - LockFileContent interface
- `src/progress/lock-schema.ts` - Zod validation schema
- `src/progress/lock-manager.ts` - Lock management functions
- `__tests__/progress/lock-types.test.ts` - Type tests
- `__tests__/progress/lock-schema.test.ts` - Schema validation tests
- `__tests__/progress/lock-manager.test.ts` - Lock manager tests

**Modified files:**
- `src/errors.ts` - Added ALREADY_RUNNING error code
- `src/pipeline/orchestrator.ts` - Integrated lock acquire/release
- `src/executor/process-manager.ts` - Added releaseLockSync to cleanup, refactored getErrorCode
- `__tests__/pipeline/orchestrator.test.ts` - Added lock manager mocking

## Change Log

- 2026-01-22: Code Review Complete - Story 4.2 Done
  - Fixed: Removed `as` type casting from tests (used Zod validation instead)
  - Fixed: Extracted duplicated `getErrorCode()` to `src/errors.ts`
  - Fixed: Added timestamp format validation to stale lock test
  - All 287 tests pass, typecheck passes
- 2026-01-22: Implemented Story 4.2 - Lock File & Concurrent Run Prevention
  - Created lock file types, schema, and manager modules
  - Added ALREADY_RUNNING error code
  - Integrated lock into orchestrator pipeline and signal handlers
  - Added comprehensive tests (16 new tests)
