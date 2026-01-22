# Story 4.3: Resume from Interruption

Status: done

## Story

As a **developer**,
I want **to resume pipeline execution from where it was interrupted**,
So that **overnight runs can recover from crashes or manual stops**.

## Acceptance Criteria

1. **Given** the orchestrator starts **When** `progress.txt` exists **Then** display message "Resume from Story X-Y?" (prompt user)

2. **Given** the orchestrator starts with `--resume` flag **When** `progress.txt` exists **Then** auto-resume without prompting

3. **Given** resume is confirmed (prompt or flag) **When** processing begins **Then** skip already-completed stories

4. **Given** resume is confirmed **When** progress file shows mid-phase interruption **Then** start from the exact phase where it stopped

5. **Given** resume is confirmed **When** processing stories **Then** log "Resuming from Story X-Y, phase: {phase}"

6. **Given** the orchestrator starts **When** no `progress.txt` exists **Then** start fresh from first backlog story

7. **Given** user declines resume prompt **When** no `--resume` flag **Then** clear progress file and start fresh

## Tasks / Subtasks

- [x] Task 1: Add `--resume` CLI flag (AC: #2)
  - [x] In `src/cli.ts`, add `--resume` option to `run` command
  - [x] Pass `resume` option to `runPipeline()` via `PipelineOptions`
  - [x] Document flag in `--help` output

- [x] Task 2: Extend PipelineOptions type (AC: #2, #4)
  - [x] In `src/pipeline/types.ts`, add `resume?: boolean` to `PipelineOptions`

- [x] Task 3: Add prompt utility for resume confirmation (AC: #1, #7)
  - [x] Create `src/progress/prompt.ts`
  - [x] Implement `promptResume(state: ProgressState): Promise<boolean>`
  - [x] Use Bun's built-in readline or simple stdin read
  - [x] Display last completed story and timestamp
  - [x] Accept `y/n` input (default: y)

- [x] Task 4: Extend ProgressState to track current phase (AC: #4)
  - [x] Verify `currentPhase` field exists in `src/progress/types.ts` (already exists)
  - [x] Verify `progressStateSchema` validates phase field (already exists)
  - [x] Ensure phase is saved when interruption happens mid-phase

- [x] Task 5: Implement findResumeStartIndex function (AC: #3)
  - [x] Create `src/sprint/resume-helper.ts`
  - [x] Implement `findResumeStartIndex(stories: Story[], lastCompletedKey: string): number`
  - [x] Return index of first story AFTER the last completed one
  - [x] Return 0 if last completed key not found (start fresh)

- [x] Task 6: Modify orchestrator to support resume (AC: #1, #2, #3, #4, #5, #6)
  - [x] In `src/pipeline/orchestrator.ts`, add `loadProgress()` call at start
  - [x] If progress exists AND `--resume` flag → auto-resume
  - [x] If progress exists AND NO `--resume` flag → call `promptResume()`
  - [x] If user declines prompt → call `clearProgress()` and start fresh
  - [x] If resuming → log "Resuming from Story X-Y, phase: {phase}"
  - [x] Skip stories that have already been completed based on progress
  - [x] If `currentPhase` is set, skip phases before it for the resume story

- [x] Task 7: Save progress during phase execution (AC: #4)
  - [x] Modify `processStory()` to save progress BEFORE each phase starts
  - [x] Include `currentPhase` in the saved progress
  - [x] This allows resuming mid-story from exact phase

- [x] Task 8: Handle phase-level resume (AC: #4)
  - [x] In `processStory()`, accept optional `startFromPhase` parameter
  - [x] If `startFromPhase` is 'dev-story', skip create-story phase
  - [x] If `startFromPhase` is 'code-review', skip create-story and dev-story phases
  - [x] Log which phases are being skipped

- [x] Task 9: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/progress/prompt.test.ts`
  - [x] Create `__tests__/sprint/resume-helper.test.ts`
  - [x] Test `findResumeStartIndex()` finds correct story index
  - [x] Test `findResumeStartIndex()` returns 0 for unknown key
  - [x] Test orchestrator skips completed stories when resuming
  - [x] Test orchestrator starts from correct phase when resuming mid-story
  - [x] Test orchestrator prompts when progress exists without --resume
  - [x] Test orchestrator auto-resumes with --resume flag
  - [x] Test fresh start when no progress file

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
const phase = data.currentPhase as Phase

// GOOD - Use type guard
function isValidPhase(value: unknown): value is Phase {
  return value === 'create-story' || value === 'dev-story' || value === 'code-review'
}
const phase = isValidPhase(data.currentPhase) ? data.currentPhase : null
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const storyKey = progress!.lastCompletedStoryKey

// GOOD
const storyKey = progress?.lastCompletedStoryKey ?? ''
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { loadProgress, clearProgress } from '@/progress/progress-manager'
import { log } from '@/logger'

// Use relative for same module
import type { ProgressState } from './types'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('FILE_READ_ERROR', 'Failed to read progress file', { path })
```

5. **Always use the leveled logger:**
```typescript
log.info('Resuming from Story 4-2, phase: dev-story')
log.debug('Skipping create-story phase (already completed)', verbose)
```

### Architecture Requirements

**From architecture.md - State Persistence:**

| File | Purpose | Format |
|------|---------|--------|
| `sprint-status.yaml` | Story states (BMAD standard) | YAML |
| `progress.txt` | Current execution state | Plain text (JSON) |
| `.bmad-orchestrator.lock` | Prevent concurrent runs | PID + timestamp |

**Resume flow from PRD:**
> FR11: El sistema puede resumir ejecución desde el punto donde se detuvo
> NFR4: Al resumir, el sistema debe continuar exactamente donde se detuvo

### Existing ProgressState Interface

**From `src/progress/types.ts` (already implemented):**
```typescript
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

### Existing Orchestrator Flow

**From `src/pipeline/orchestrator.ts`:**
- Already saves progress after each story completes
- `currentPhase` is set to `null` between stories
- Uses `loadProgress()` import but doesn't check for resume yet
- Lock management already integrated

### CLI Flag Implementation

**Modify `src/cli.ts`:**
```typescript
program
  .command('run')
  .description('Run the orchestration pipeline for an epic')
  .requiredOption('-e, --epic <number>', 'Epic number to process')
  .option('-v, --verbose', 'Enable verbose debug output', false)
  .option('-r, --resume', 'Auto-resume from previous progress without prompting', false)
  .option('--on-error <mode>', 'Error handling mode (abort, retry, skip)', 'abort')
  .action(async (options: RunOptions) => {
    // ... existing code ...
    const result = await runPipeline(epicNumber, {
      verbose: options.verbose,
      onError: options.onError,
      resume: options.resume,
    })
  })
```

### Prompt Implementation

**Create `src/progress/prompt.ts`:**
```typescript
import { log } from '@/logger'
import type { ProgressState } from './types'

/**
 * Prompts user to confirm resume from previous progress
 *
 * @param state - Previous progress state
 * @returns Promise resolving to true if user wants to resume
 */
export async function promptResume(state: ProgressState): Promise<boolean> {
  const phaseInfo = state.currentPhase
    ? `, phase: ${state.currentPhase}`
    : ''
  const timeAgo = getTimeAgo(state.timestamp)

  console.log('')
  console.log(`Previous progress found:`)
  console.log(`  Epic: ${state.epicNumber}`)
  console.log(`  Last completed: ${state.lastCompletedStoryKey}${phaseInfo}`)
  console.log(`  Stories completed: ${state.storiesCompleted}`)
  console.log(`  Saved: ${timeAgo}`)
  console.log('')

  const answer = await question('Resume from this point? [Y/n]: ')
  const normalized = answer.trim().toLowerCase()

  // Empty or 'y' means yes
  return normalized === '' || normalized === 'y' || normalized === 'yes'
}

/**
 * Reads a line from stdin
 */
async function question(prompt: string): Promise<string> {
  process.stdout.write(prompt)

  return new Promise((resolve) => {
    let input = ''
    process.stdin.setEncoding('utf8')
    process.stdin.resume()
    process.stdin.once('data', (data: string) => {
      input = data
      process.stdin.pause()
      resolve(input.trim())
    })
  })
}

/**
 * Formats timestamp as relative time
 */
function getTimeAgo(isoTimestamp: string): string {
  const date = new Date(isoTimestamp)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffDays > 0) return `${diffDays} day(s) ago`
  if (diffHours > 0) return `${diffHours} hour(s) ago`
  if (diffMins > 0) return `${diffMins} minute(s) ago`
  return 'just now'
}
```

### Resume Helper Implementation

**Create `src/sprint/resume-helper.ts`:**
```typescript
import type { Story } from './types'

/**
 * Finds the index to start processing from when resuming
 *
 * @param stories - Ordered array of stories to process
 * @param lastCompletedKey - Key of the last completed story
 * @returns Index of first story to process (after lastCompletedKey)
 */
export function findResumeStartIndex(
  stories: Story[],
  lastCompletedKey: string
): number {
  const lastIndex = stories.findIndex(s => s.key === lastCompletedKey)

  // If not found, start from beginning
  if (lastIndex === -1) return 0

  // Start from the story AFTER the last completed one
  return lastIndex + 1
}
```

### Modified Orchestrator Flow

**Key changes to `src/pipeline/orchestrator.ts`:**

```typescript
import { loadProgress, saveProgress, clearProgress } from '@/progress/progress-manager'
import { promptResume } from '@/progress/prompt'

export async function runPipeline(
  epicNumber: number,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  const { verbose = false, onError = 'abort', cwd, resume = false } = options
  const startTime = Date.now()
  const errors: StoryError[] = []
  let storiesProcessed = 0
  let startFromPhase: Phase | null = null
  let skipStories: Set<string> = new Set()

  // Acquire lock before any processing
  await acquireLock(verbose)

  try {
    // Check for existing progress
    const existingProgress = await loadProgress(verbose)

    if (existingProgress) {
      // Validate epic matches
      if (existingProgress.epicNumber !== epicNumber) {
        log.warn(`Progress file is for Epic ${existingProgress.epicNumber}, but running Epic ${epicNumber}`)
        log.warn('Clearing progress and starting fresh')
        await clearProgress(verbose)
      } else {
        // Determine whether to resume
        let shouldResume = resume

        if (!shouldResume) {
          shouldResume = await promptResume(existingProgress)
        }

        if (shouldResume) {
          const phaseInfo = existingProgress.currentPhase
            ? `, phase: ${existingProgress.currentPhase}`
            : ''
          log.info(`Resuming from Story ${existingProgress.lastCompletedStoryKey}${phaseInfo}`)

          // Track completed stories to skip
          storiesProcessed = existingProgress.storiesCompleted

          // If we have a currentPhase, we were interrupted mid-story
          if (existingProgress.currentPhase) {
            startFromPhase = existingProgress.currentPhase
          }
        } else {
          log.info('User declined resume, starting fresh')
          await clearProgress(verbose)
        }
      }
    }

    log.info(`Epic ${epicNumber}: Starting...`)

    // ... rest of pipeline logic with resume support ...
  } finally {
    await releaseLock(verbose)
  }
}
```

### Phase-Level Save (Before Each Phase)

**Modified `processStory()` with phase tracking:**

```typescript
async function processStory(
  storyKey: string,
  epicNumber: number,
  options: PhaseOptions,
  startFromPhase: Phase | null = null,
  currentStoriesCompleted: number = 0
): Promise<void> {
  const { verbose = false } = options

  const phases: Phase[] = ['create-story', 'dev-story', 'code-review']
  const startIndex = startFromPhase ? phases.indexOf(startFromPhase) : 0

  if (startIndex > 0) {
    const skippedPhases = phases.slice(0, startIndex)
    log.debug(`Skipping completed phases: ${skippedPhases.join(', ')}`, verbose)
  }

  for (let i = startIndex; i < phases.length; i++) {
    const phase = phases[i]

    // Save progress BEFORE starting phase (so we can resume from here)
    const progressState: ProgressState = {
      epicNumber,
      lastCompletedStoryKey: storyKey,
      currentPhase: phase,
      timestamp: new Date().toISOString(),
      storiesCompleted: currentStoriesCompleted,
    }
    await saveProgress(progressState, verbose)

    log.info(`Story ${storyKey}: ${getPhaseLabel(phase)} phase`)

    switch (phase) {
      case 'create-story':
        await executeCreateStory(storyKey, options)
        break
      case 'dev-story':
        await executeDevStory(storyKey, options)
        break
      case 'code-review':
        await executeCodeReview(storyKey, options)
        break
    }
  }

  log.info(`Story ${storyKey}: ✓ Complete`)
}

function getPhaseLabel(phase: Phase): string {
  switch (phase) {
    case 'create-story':
      return 'Create Story'
    case 'dev-story':
      return 'Dev Story'
    case 'code-review':
      return 'Code Review'
    default:
      return phase
  }
}
```

### Previous Story Intelligence

**From Story 4.2 (lock-manager.ts):**
- Lock acquisition/release pattern integrated into orchestrator
- `acquireLock()` called at start, `releaseLock()` in finally block
- Atomic writes for file operations

**From Story 4.1 (progress-manager.ts):**
- `saveProgress()`, `loadProgress()`, `clearProgress()` functions ready
- Atomic write pattern implemented
- `ProgressState` includes `currentPhase` field

**From Story 3.4 (orchestrator.ts):**
- Main pipeline loop already processes stories sequentially
- Progress saved after each story (but not before each phase)
- `processStory()` function handles all three phases

### Git Intelligence

**Recent commits show patterns:**
- `feat(progress): add lock file for concurrent run prevention` - lock pattern
- `feat(progress): add progress file management with atomic writes` - progress pattern
- `feat(pipeline): add orchestrator with sequential story processing` - orchestrator structure

### Testing Strategy

**Test file: `__tests__/sprint/resume-helper.test.ts`**

```typescript
import { describe, test, expect } from 'bun:test'
import { findResumeStartIndex } from '@/sprint/resume-helper'
import type { Story } from '@/sprint/types'

describe('findResumeStartIndex', () => {
  const mockStories: Story[] = [
    { key: '4-1-progress-file', epicNumber: 4, storyNumber: 1, title: 'progress-file', status: 'done' },
    { key: '4-2-lock-file', epicNumber: 4, storyNumber: 2, title: 'lock-file', status: 'done' },
    { key: '4-3-resume', epicNumber: 4, storyNumber: 3, title: 'resume', status: 'backlog' },
  ]

  test('returns index after last completed story', () => {
    const index = findResumeStartIndex(mockStories, '4-2-lock-file')
    expect(index).toBe(2) // Should start from 4-3-resume
  })

  test('returns 0 when last completed key not found', () => {
    const index = findResumeStartIndex(mockStories, 'unknown-key')
    expect(index).toBe(0)
  })

  test('returns 0 for empty stories array', () => {
    const index = findResumeStartIndex([], '4-1-progress-file')
    expect(index).toBe(0)
  })

  test('returns length when last story was completed', () => {
    const index = findResumeStartIndex(mockStories, '4-3-resume')
    expect(index).toBe(3) // Past the end, no more stories
  })
})
```

### Functional Requirements Coverage

This story implements:
- **FR11:** El sistema puede resumir ejecución desde el punto donde se detuvo
- **FR13:** El sistema puede detectar si hay una ejecución previa incompleta

**Also supports NFR:**
- **NFR4:** Al resumir, el sistema debe continuar exactamente donde se detuvo

### Project Structure Notes

**New files to create:**
- `src/progress/prompt.ts` - User prompt for resume confirmation
- `src/sprint/resume-helper.ts` - Resume index calculation

**Existing files to modify:**
- `src/cli.ts` - Add `--resume` flag
- `src/pipeline/types.ts` - Add `resume` to PipelineOptions
- `src/pipeline/orchestrator.ts` - Integrate resume logic

**Test files to create:**
- `__tests__/progress/prompt.test.ts`
- `__tests__/sprint/resume-helper.test.ts`

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Prompt utility in `progress/` module alongside progress-manager
- Resume helper in `sprint/` module alongside story-selector
- Uses `@/` path alias for cross-module imports
- Maintains kebab-case file naming convention
- Tests mirror src structure in `__tests__/`

### Edge Cases to Handle

1. **Progress file for different epic**: Warn and clear, start fresh
2. **Progress file corrupted/invalid**: Treat as no progress, start fresh
3. **Last completed story no longer exists in sprint-status**: Start from beginning
4. **Resume but all stories already done**: Exit cleanly with summary
5. **Resume with currentPhase pointing to non-existent phase**: Start fresh
6. **SIGINT during prompt**: Should still cleanup properly (lock release)
7. **stdin not available (piped execution)**: Default to --resume behavior if flag present

### Verification Checklist

Before marking complete, verify:
1. [ ] `--resume` flag added to CLI with correct behavior
2. [ ] `PipelineOptions` extended with `resume?: boolean`
3. [ ] `promptResume()` function implemented with user-friendly output
4. [ ] `findResumeStartIndex()` correctly finds resume point
5. [ ] Orchestrator checks for progress on startup
6. [ ] Auto-resume works with `--resume` flag
7. [ ] User prompt appears without `--resume` flag
8. [ ] Declining prompt clears progress and starts fresh
9. [ ] Resume logs "Resuming from Story X-Y, phase: {phase}"
10. [ ] Completed stories are skipped during resume
11. [ ] Phase-level resume works (start from exact phase)
12. [ ] Progress saved BEFORE each phase starts (not just after story)
13. [ ] `bun run typecheck` passes with no errors
14. [ ] `bun test` passes all tests (existing + new)
15. [ ] No `as` type casting used anywhere
16. [ ] No `!` non-null assertions used
17. [ ] No barrel files created
18. [ ] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#State Persistence]
- [Source: epics.md#Story 4.3: Resume from Interruption]
- [Source: prd.md#FR11, FR13]
- [Source: prd.md#NFR4]
- [Source: project-context.md#TypeScript Rules]
- [Source: 4-2-lock-file-concurrent-run-prevention.md#Lock Management Patterns]
- [Source: 4-1-progress-file-management.md#Progress Manager Implementation]
- [Source: 3-4-pipeline-orchestrator-with-observability.md#Orchestrator Loop]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Implementation was straightforward

### Completion Notes List

- Implemented `--resume` CLI flag in `src/cli.ts`
- Extended `PipelineOptions` with `resume?: boolean` in `src/pipeline/types.ts`
- Created `src/progress/prompt.ts` with `promptResume()` function for user confirmation
- Created `src/sprint/resume-helper.ts` with `findResumeStartIndex()` function
- Completely rewrote `src/pipeline/orchestrator.ts` to support:
  - Loading and checking existing progress on startup
  - Auto-resume with `--resume` flag (skips user prompt)
  - User prompt for resume confirmation without flag
  - Phase-level resume (starting from exact interrupted phase)
  - Progress saved BEFORE each phase starts (not just after story)
  - Skipping already-completed stories
- All 312 tests pass (after code review fixes)
- TypeScript compiles without errors
- No `as` type casting used
- No `!` non-null assertions used
- No barrel files created

### File List

**New files:**
- `src/progress/prompt.ts` - User prompt for resume confirmation
- `src/sprint/resume-helper.ts` - Resume index calculation
- `__tests__/progress/prompt.test.ts` - Tests for prompt module
- `__tests__/sprint/resume-helper.test.ts` - Tests for resume helper

**Modified files:**
- `src/cli.ts` - Added `--resume` flag
- `src/pipeline/types.ts` - Added `resume` to `PipelineOptions`
- `src/pipeline/orchestrator.ts` - Complete rewrite with resume support
- `__tests__/pipeline/orchestrator.test.ts` - Added resume functionality tests

## Senior Developer Review (AI)

**Reviewer:** Claude Opus 4.5
**Date:** 2026-01-22
**Outcome:** ✅ APPROVED (after fixes)

### Issues Found and Fixed

| # | Severity | File | Issue | Fix |
|---|----------|------|-------|-----|
| H1 | HIGH | prompt.ts:13-19 | `console.log` violates logging rules | Replaced with `log.info()` |
| H3 | HIGH | prompt.test.ts | No real tests for `getTimeAgo` function | Added 8 unit tests for `getTimeAgo` |
| H4 | HIGH | orchestrator.ts:343 | `Object.assign` mutation pattern | Removed unnecessary mutation |
| M1 | MEDIUM | prompt.ts | Missing logger import | Added `import { log } from '@/logger'` |
| M2 | MEDIUM | prompt.ts | `getTimeAgo` not exported for testing | Exported function |

### Verification

- `bun run typecheck` ✓ passes
- `bun test` ✓ 312 tests pass
- No `as` type casting
- No `!` non-null assertions
- No barrel files
- All ACs validated against implementation
