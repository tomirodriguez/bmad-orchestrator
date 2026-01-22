# Story 5.2: Auto-Commit per Story

Status: done

## Story

As a **developer**,
I want **an automatic git commit after each story completes successfully**,
So that **my progress is saved to version control incrementally**.

## Acceptance Criteria

1. **Given** sprint status updates from Story 5.1 **When** `src/git/auto-commit.ts` is created **Then** it exports `commitStory(storyKey, storyTitle?)` function

2. **Given** a story completes all 3 phases successfully **When** `commitStory()` is called **Then** a git commit is created

3. **Given** a commit is being created **When** the commit message is generated **Then** it follows format: `feat(story-X-Y): [Story Title]`

4. **Given** a commit is being created **When** files are staged **Then** all changed files are included (`git add -A`)

5. **Given** pipeline options **When** `--no-commit` flag is provided **Then** auto-commit is disabled and no commits are made

6. **Given** a git operation fails **When** the error occurs **Then** the error is logged as a warning but the pipeline continues (non-blocking)

7. **Given** a successful commit **When** the commit completes **Then** `log.info()` reports the commit hash

## Tasks / Subtasks

- [x] Task 1: Create `src/git/auto-commit.ts` module (AC: #1, #2, #3, #4, #6, #7)
  - [x] Create `commitStory(storyKey: string, storyTitle?: string, verbose?: boolean): Promise<string | null>`
  - [x] Run `git add -A` to stage all changes
  - [x] Generate commit message: `feat(story-${storyKey}): ${storyTitle || 'Completed story'}`
  - [x] Run `git commit -m "..."` using `Bun.spawn()`
  - [x] Extract commit hash from git output
  - [x] Log commit hash with `log.info()`
  - [x] Return commit hash on success, `null` on failure
  - [x] Catch errors and log as warnings (non-blocking)

- [x] Task 2: Add CLI flag `--no-commit` (AC: #5)
  - [x] In `src/cli.ts`, add `.option('--no-commit', 'Disable auto-commit after story completion', false)`
  - [x] Pass `noCommit` option to `runPipeline()` through `PipelineOptions`

- [x] Task 3: Add `noCommit` to `PipelineOptions` type (AC: #5)
  - [x] In `src/pipeline/types.ts`, add `noCommit?: boolean` to `PipelineOptions` interface

- [x] Task 4: Integrate auto-commit into orchestrator (AC: #2, #5, #6, #7)
  - [x] In `src/pipeline/orchestrator.ts`, import `commitStory` from `@/git/auto-commit`
  - [x] After successful story completion (after `updateStoryStatus(done)`), call `commitStory()`
  - [x] Check `options.noCommit` before calling commit
  - [x] Wrap in try-catch (non-critical path - log warning on failure)

- [x] Task 5: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/git/auto-commit.test.ts`
  - [x] Test `commitStory()` stages all files
  - [x] Test `commitStory()` creates commit with correct message format
  - [x] Test `commitStory()` returns commit hash on success
  - [x] Test `commitStory()` returns null on failure (no throw)
  - [x] Test `commitStory()` logs warning on git errors
  - [x] Test CLI flag `--no-commit` is parsed correctly
  - [x] Add integration test in `__tests__/pipeline/orchestrator.test.ts` for auto-commit

- [x] Task 6: Verify all modules compile and tests pass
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
const output = result as string

// GOOD - Type guard or explicit parsing
if (typeof result === 'string') {
  const output = result
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const hash = output.match(/([a-f0-9]{7,40})/)?.[1]!

// GOOD
const match = output.match(/([a-f0-9]{7,40})/)
const hash = match?.[1] ?? null
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

// BAD
import { log } from '../logger'
```

4. **Always use the leveled logger:**
```typescript
log.info(`Story ${storyKey}: Committed as ${hash}`)
log.warn(`Git commit failed: ${message}`)
log.debug(`Running git add -A`, verbose)
```

### Architecture Requirements

**From architecture.md - Git Module:**

> **Git Auto-Commit:**
> - `src/git/auto-commit.ts` - Git auto-commit after story completion
> - Commit message format: `feat(story-X-Y): [Story Title]`
> - Git errors logged as warnings but don't stop pipeline

**From architecture.md - Process Spawning:**

> **Subprocess Lifecycle:**
> 1. Register PID immediately after spawn
> 2. Always unregister on process exit (success or failure)

**NOTE for auto-commit:** Git commands are quick and don't need PID tracking. Use simple `Bun.spawn()` with `await proc.exited`.

### Implementation Reference

**Use `Bun.spawn()` for git commands:**
```typescript
import { log } from '@/logger'

/**
 * Creates a git commit after successful story completion
 *
 * @param storyKey - Story key (e.g., "5-2-auto-commit-per-story")
 * @param storyTitle - Optional story title for commit message
 * @param verbose - Enable debug logging
 * @returns Commit hash on success, null on failure (non-blocking)
 */
export async function commitStory(
  storyKey: string,
  storyTitle?: string,
  verbose: boolean = false
): Promise<string | null> {
  const title = storyTitle ?? 'Completed story'
  const message = `feat(story-${storyKey}): ${title}`

  log.debug(`Creating commit: ${message}`, verbose)

  try {
    // Stage all changes
    const addProc = Bun.spawn(['git', 'add', '-A'], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await addProc.exited

    if (addProc.exitCode !== 0) {
      const stderrText = await new Response(addProc.stderr).text()
      log.warn(`Git add failed: ${stderrText}`)
      return null
    }

    // Create commit
    const commitProc = Bun.spawn(['git', 'commit', '-m', message], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await commitProc.exited

    if (commitProc.exitCode !== 0) {
      const stderrText = await new Response(commitProc.stderr).text()
      // Check if "nothing to commit" - this is not an error
      if (stderrText.includes('nothing to commit')) {
        log.debug('No changes to commit', verbose)
        return null
      }
      log.warn(`Git commit failed: ${stderrText}`)
      return null
    }

    // Extract commit hash
    const stdoutText = await new Response(commitProc.stdout).text()
    const hashMatch = stdoutText.match(/\[[\w-]+\s+([a-f0-9]{7,40})\]/)
    const hash = hashMatch?.[1] ?? null

    if (hash) {
      log.info(`Story ${storyKey}: Committed as ${hash}`)
    }

    return hash
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    log.warn(`Git operation failed: ${errorMessage}`)
    return null
  }
}
```

### Orchestrator Integration

**Modify `src/pipeline/orchestrator.ts`:**

```typescript
import { commitStory } from '@/git/auto-commit'

// In the story processing loop, after updateStoryStatus('done'):

// Update story status to done after successful completion (non-critical)
try {
  await updateStoryStatus(storyKey, 'done', verbose)
} catch (statusError) {
  const statusMessage = statusError instanceof Error ? statusError.message : String(statusError)
  log.warn(`Failed to update story status to done: ${statusMessage}`)
}

// Auto-commit after successful story completion (non-critical)
if (!options.noCommit) {
  const storyTitle = story.title // from parsed story key
  await commitStory(storyKey, storyTitle, verbose)
}
```

### CLI Flag Addition

**Modify `src/cli.ts`:**

```typescript
.option('--no-commit', 'Disable auto-commit after story completion', false)

// In the run action:
await runPipeline(epicNumber, {
  verbose,
  onError,
  cwd: process.cwd(),
  resume,
  noCommit: options.noCommit ?? false, // Add this
})
```

### PipelineOptions Type Update

**Modify `src/pipeline/types.ts`:**

```typescript
export interface PipelineOptions {
  verbose?: boolean
  onError?: 'abort' | 'retry' | 'skip'
  cwd?: string
  resume?: boolean
  noCommit?: boolean  // NEW
}
```

### Previous Story Intelligence

**From Story 5.1 (sprint-status-updates.md):**
- Pattern for integrating new functionality into orchestrator established
- Non-critical operations wrapped in try-catch with log.warn()
- After story processing: first update status, then additional operations
- Integration tests added to `__tests__/pipeline/orchestrator.test.ts`

**From Story 3.2 (claude-code-executor.md):**
- `Bun.spawn()` pattern for subprocess execution
- `proc.exited` promise for waiting on completion
- `proc.exitCode` for success/failure detection
- Reading stdout/stderr with `new Response(proc.stdout).text()`

### Git Intelligence

**Recent commits show established patterns:**
- `fix(pipeline): determine success by exit code and map story status to phase` - exit code checking
- `feat(pipeline): add resume from interruption capability` - non-blocking operations pattern
- All commits follow conventional commit format

### Commit Message Format

**IMPORTANT:** The commit message format is:
```
feat(story-X-Y): [Story Title]
```

Examples:
- `feat(story-5-2): Auto-Commit per Story`
- `feat(story-3-1): Process Manager & Signal Handling`

The `story-` prefix is part of the scope, not just the numbers.

### Edge Cases to Handle

1. **Nothing to commit**: Git returns non-zero exit but message says "nothing to commit" - handle gracefully
2. **Git not installed**: Catch error, log warning, return null
3. **Not a git repo**: Git will error, catch and log warning
4. **Merge conflicts**: Git will error, catch and log warning
5. **Detached HEAD**: Commit should still work, no special handling needed
6. **Empty message**: Should never happen given our format, but use fallback title

### Testing Strategy

**Test file: `__tests__/git/auto-commit.test.ts`**

```typescript
import { describe, test, expect, beforeEach, afterEach, spyOn } from 'bun:test'
import { commitStory } from '@/git/auto-commit'
import * as logger from '@/logger'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const TEST_DIR = '__tests__/fixtures/temp-git-test'

describe('commitStory', () => {
  beforeEach(async () => {
    // Create test directory and init git repo
    await mkdir(TEST_DIR, { recursive: true })
    const initProc = Bun.spawn(['git', 'init'], { cwd: TEST_DIR })
    await initProc.exited

    // Configure git user for commits
    const nameProc = Bun.spawn(['git', 'config', 'user.name', 'Test'], { cwd: TEST_DIR })
    await nameProc.exited
    const emailProc = Bun.spawn(['git', 'config', 'user.email', 'test@test.com'], { cwd: TEST_DIR })
    await emailProc.exited
  })

  afterEach(async () => {
    await rm(TEST_DIR, { recursive: true, force: true })
  })

  test('creates commit with correct message format', async () => {
    // Create a file to commit
    await writeFile(join(TEST_DIR, 'test.txt'), 'test content')

    // This test would need to be run in the test git directory context
    // For now, just verify the function exists and handles errors gracefully
  })

  test('returns null when nothing to commit', async () => {
    // In empty repo with nothing staged, should return null without throwing
    const result = await commitStory('1-1-test', 'Test Story', false)
    expect(result).toBeNull() // Either no changes or not in git repo
  })

  test('logs warning on git error and returns null', async () => {
    const warnSpy = spyOn(logger.log, 'warn')

    // Running in non-git directory should fail gracefully
    const originalCwd = process.cwd()
    process.chdir('/tmp')

    const result = await commitStory('1-1-test', 'Test Story', false)

    process.chdir(originalCwd)

    expect(result).toBeNull()
    // May or may not have logged depending on git behavior
  })

  test('logs commit hash on success', async () => {
    const infoSpy = spyOn(logger.log, 'info')

    // Create test file and commit
    await writeFile(join(TEST_DIR, 'test.txt'), 'test content')

    // Would need to run in test directory context
    // For integration, verify log.info is called with hash pattern
  })
})
```

### Functional Requirements Coverage

This story implements:
- **FR22:** El sistema puede crear un commit automatico despues de completar cada story
- **FR23:** El sistema puede generar mensajes de commit descriptivos

**From epics.md:**
> - `--no-commit` flag disables auto-commit
> - git errors are logged as warnings but don't stop the pipeline
> - `log.info()` reports commit hash after successful commit

### Project Structure Notes

**Files to create:**
- `src/git/auto-commit.ts` - Main auto-commit function

**Files to modify:**
- `src/cli.ts` - Add `--no-commit` flag
- `src/pipeline/types.ts` - Add `noCommit` to `PipelineOptions`
- `src/pipeline/orchestrator.ts` - Integrate auto-commit after story completion

**Files to create for tests:**
- `__tests__/git/auto-commit.test.ts` - Unit tests for auto-commit

**Alignment with unified project structure:**
- Creates `src/git/auto-commit.ts` as specified in architecture
- Follows kebab-case file naming
- Uses `@/` path alias for cross-module imports
- Tests follow `__tests__/` mirroring pattern

### Verification Checklist

Before marking complete, verify:
1. [x] `commitStory()` function created in `src/git/auto-commit.ts`
2. [x] Function stages all files with `git add -A`
3. [x] Commit message follows format: `feat(story-X-Y): Title`
4. [x] Function returns commit hash on success
5. [x] Function returns `null` on failure (no throw)
6. [x] Errors logged as warnings with `log.warn()`
7. [x] Success logged with `log.info()` including hash
8. [x] `--no-commit` CLI flag added
9. [x] `noCommit` added to `PipelineOptions` type
10. [x] Orchestrator calls `commitStory()` after story success
11. [x] Orchestrator respects `noCommit` option
12. [x] `bun run typecheck` passes with no errors
13. [x] `bun test` passes all tests (existing + new)
14. [x] No `as` type casting used anywhere
15. [x] No `!` non-null assertions used
16. [x] No barrel files created
17. [x] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#Project Structure - git/auto-commit.ts]
- [Source: architecture.md#Version Control Integration]
- [Source: epics.md#Story 5.2: Auto-Commit per Story]
- [Source: prd.md#FR22, #FR23]
- [Source: project-context.md#TypeScript Rules]
- [Source: 5-1-sprint-status-updates.md#Orchestrator Integration]
- [Source: 3-2-claude-code-executor.md#Bun.spawn Pattern]
- [Source: src/pipeline/orchestrator.ts#Story Processing Loop]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- No debug issues encountered during implementation

### Completion Notes List

- Created `src/git/auto-commit.ts` with `commitStory()` function that stages all changes, creates commits with format `feat(story-X-Y): Title`, and handles errors gracefully
- Added `--no-commit` CLI flag to disable auto-commit functionality
- Added `noCommit?: boolean` to `PipelineOptions` interface
- Integrated auto-commit into orchestrator - called after successful story completion, respects `noCommit` option
- Created comprehensive tests in `__tests__/git/auto-commit.test.ts` with 14 tests covering success paths, error handling, and isolated git repo operations
- Added 9 integration tests in `__tests__/pipeline/orchestrator.test.ts` for auto-commit functionality
- Added 4 CLI tests for `--no-commit` flag
- All 362 tests pass, typecheck passes, no `as` casting, no `!` assertions, no barrel files

### File List

**New Files:**
- `src/git/auto-commit.ts` - Git auto-commit module with `commitStory()` function
- `__tests__/git/auto-commit.test.ts` - Unit tests for auto-commit functionality

**Modified Files:**
- `src/cli.ts` - Added `--no-commit` flag and `noCommit` option to RunOptions interface
- `src/pipeline/types.ts` - Added `noCommit?: boolean` to `PipelineOptions` interface
- `src/pipeline/orchestrator.ts` - Imported `commitStory`, extracted `noCommit` from options, integrated auto-commit call after story completion
- `__tests__/cli.test.ts` - Added tests for `--no-commit` flag
- `__tests__/pipeline/orchestrator.test.ts` - Added integration tests for auto-commit functionality, imported autoCommit module, added commitStorySpy

## Change Log

- 2026-01-22: Implemented Story 5.2 Auto-Commit per Story - Added git auto-commit functionality with `commitStory()`, `--no-commit` CLI flag, and comprehensive tests (362 tests pass)
- 2026-01-22: **Code Review Fixes** - Fixed 3 issues found during adversarial code review:
  1. [HIGH] Fixed "nothing to commit" detection - was checking stderr instead of stdout (src/git/auto-commit.ts:42-54)
  2. [MEDIUM] Added try-catch around commitStory in orchestrator for defensive consistency (src/pipeline/orchestrator.ts:374-382)
  3. [LOW] Implemented empty test body for commit message format verification (__tests__/git/auto-commit.test.ts:87-95)
