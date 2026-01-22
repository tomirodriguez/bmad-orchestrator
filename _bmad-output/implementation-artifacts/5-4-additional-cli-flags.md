# Story 5.4: Additional CLI Flags

Status: review

## Story

As a **developer**,
I want **additional CLI options for flexible pipeline control**,
So that **I can start from a specific story**.

## Acceptance Criteria

1. **Given** the CLI **When** `--from-story <key>` is provided **Then** processing starts from the specified story (e.g., `--from-story 1-3`)

2. **Given** `--from-story 2-3` **When** pipeline runs **Then** stories 2-1 and 2-2 are skipped and processing starts from 2-3

3. **Given** an invalid story key **When** `--from-story invalid-key` is provided **Then** an error is shown with available story keys for the epic

4. **Given** the CLI **When** `--help` is executed **Then** all available flags are documented including `--from-story`

## Tasks / Subtasks

- [x] Task 1: Add `fromStory` to PipelineOptions type (AC: #1)
  - [x] In `src/pipeline/types.ts`, add `fromStory?: string` to `PipelineOptions` interface
  - [x] Add JSDoc comment explaining the option

- [x] Task 2: Add `--from-story` CLI option (AC: #1, #4)
  - [x] In `src/cli.ts`, add `.option('-f, --from-story <key>', 'Start from specific story (e.g., 1-3 or 1-3-setup)')` to run command
  - [x] Add `fromStory` to `RunOptions` interface
  - [x] Pass `fromStory` option to `runPipeline()` call

- [x] Task 3: Add story key validation function (AC: #3)
  - [x] In `src/sprint/story-selector.ts`, add `validateStoryKeyInEpic(status, epicNumber, storyKey, verbose): Story` function
  - [x] Function finds story by key in development_status
  - [x] Supports partial key (e.g., "1-3" matches "1-3-setup") for convenience
  - [x] If not found, throws `OrchestratorError` with code `STORY_NOT_FOUND` and list of available keys
  - [x] Returns the matched Story object

- [x] Task 4: Integrate `--from-story` into orchestrator (AC: #1, #2)
  - [x] In `src/pipeline/orchestrator.ts`, destructure `fromStory` from options
  - [x] After getting `allStories`, if `fromStory` is provided:
    - [x] Call `validateStoryKeyInEpic()` to validate and get the story
    - [x] Find the index of the matched story in `allStories`
    - [x] Set `startIndex` to that index
    - [x] Log: `Starting from story: ${storyKey}`
  - [x] Ensure `fromStory` takes precedence over resume (if both provided)

- [x] Task 5: Write comprehensive unit tests (AC: all)
  - [x] In `__tests__/sprint/story-selector.test.ts`, add tests for `validateStoryKeyInEpic()`
  - [x] Test: finds story by full key (e.g., "1-3-setup")
  - [x] Test: finds story by partial key (e.g., "1-3")
  - [x] Test: throws STORY_NOT_FOUND for invalid key with available keys in message
  - [x] Test: throws STORY_NOT_FOUND when key is for wrong epic
  - [x] In `__tests__/pipeline/orchestrator.test.ts`, add integration tests
  - [x] Test: `fromStory` skips earlier stories
  - [x] Test: `fromStory` with invalid key fails with helpful error
  - [x] In `__tests__/cli.test.ts` (if exists), verify `--from-story` option is parsed

- [x] Task 6: Verify `--help` output (AC: #4)
  - [x] Run `bun run src/cli.ts run --help` and verify `--from-story` is documented
  - [x] Verify description is clear and includes example

- [x] Task 7: Verify all modules compile and tests pass
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass (411 pass, 0 fail)
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used
  - [x] Verify no barrel files created

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const story = foundStory as Story

// GOOD - Type guard or explicit check
const story = foundStory
if (!story) {
  throw new OrchestratorError('STORY_NOT_FOUND', ...)
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const story = stories.find(s => s.key.startsWith(key))!

// GOOD
const story = stories.find(s => s.key.startsWith(key))
if (!story) {
  throw new OrchestratorError('STORY_NOT_FOUND', ...)
}
```

3. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { validateStoryKeyInEpic } from '@/sprint/story-selector'

// BAD
import { validateStoryKeyInEpic } from '../sprint/story-selector'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('STORY_NOT_FOUND', `Story "${storyKey}" not found in Epic ${epicNumber}`, {
  availableKeys: stories.map(s => s.key)
})

// BAD
throw new Error(`Story not found: ${storyKey}`)
```

5. **Always use the leveled logger:**
```typescript
log.info(`Starting from story: ${storyKey}`)
log.debug(`Found ${stories.length} stories in epic`, verbose)
```

### Architecture Requirements

**From architecture.md - CLI Interface:**

> **FR20:** El usuario puede especificar story inicial con `--from-story <key>`

**From epics.md - Story 5.4:**
> - `--from-story <key>` starts processing from specific story
> - `--from-story` skips stories before the specified one
> - invalid story key shows error with available story keys

### Implementation Reference

**Add to `src/pipeline/types.ts`:**
```typescript
export interface PipelineOptions {
  verbose?: boolean
  onError?: ErrorMode
  cwd?: string
  resume?: boolean
  noCommit?: boolean
  fromStory?: string  // NEW - Start from specific story key
}
```

**Add to `src/sprint/story-selector.ts`:**
```typescript
import { OrchestratorError } from '@/errors'

/**
 * Validates that a story key exists in the specified epic
 *
 * Supports both full keys (e.g., "1-3-setup") and partial keys (e.g., "1-3")
 * for user convenience.
 *
 * @param status - Parsed SprintStatus object
 * @param epicNumber - Epic number to search within
 * @param storyKey - Full or partial story key to find
 * @param verbose - Whether to enable debug logging
 * @returns The matched Story
 * @throws OrchestratorError with STORY_NOT_FOUND if key not found
 */
export function validateStoryKeyInEpic(
  status: SprintStatus,
  epicNumber: number,
  storyKey: string,
  verbose: boolean = false
): Story {
  log.debug(`Validating story key "${storyKey}" in Epic ${epicNumber}`, verbose)

  // Get all stories for the epic
  const epicStories: Story[] = []

  for (const [key, storyStatus] of Object.entries(status.development_status)) {
    const parsed = parseStoryKey(key)
    if (!parsed || parsed.epicNumber !== epicNumber) continue

    epicStories.push({
      key,
      epicNumber: parsed.epicNumber,
      storyNumber: parsed.storyNumber,
      title: parsed.title,
      status: storyStatus,
    })
  }

  // Sort by story number
  epicStories.sort((a, b) => a.storyNumber - b.storyNumber)

  // Try exact match first
  const exactMatch = epicStories.find(s => s.key === storyKey)
  if (exactMatch) {
    log.debug(`Found exact match: ${exactMatch.key}`, verbose)
    return exactMatch
  }

  // Try partial match (e.g., "1-3" matches "1-3-setup")
  const partialMatch = epicStories.find(s => s.key.startsWith(`${storyKey}-`))
  if (partialMatch) {
    log.debug(`Found partial match: ${partialMatch.key}`, verbose)
    return partialMatch
  }

  // Not found - throw with available keys
  const availableKeys = epicStories.map(s => s.key)
  throw new OrchestratorError(
    'STORY_NOT_FOUND',
    `Story "${storyKey}" not found in Epic ${epicNumber}. Available stories: ${availableKeys.join(', ')}`,
    { storyKey, epicNumber, availableKeys }
  )
}
```

**Modify `src/cli.ts`:**
```typescript
interface RunOptions {
  epic: string
  verbose: boolean
  onError: 'abort' | 'retry' | 'skip'
  resume: boolean
  noCommit: boolean
  fromStory?: string  // NEW
}

program
  .command('run')
  .description('Run the orchestration pipeline for an epic')
  .requiredOption('-e, --epic <number>', 'Epic number to process')
  .option('-v, --verbose', 'Enable verbose debug output', false)
  .option(
    '--on-error <mode>',
    'Error handling mode (abort, retry, skip)',
    // ... existing validator
    'abort'
  )
  .option('-r, --resume', 'Auto-resume from previous progress without prompting', false)
  .option('--no-commit', 'Disable auto-commit after story completion', false)
  .option('-f, --from-story <key>', 'Start from specific story (e.g., 1-3 or 1-3-setup)')  // NEW
  .action(async (options: RunOptions) => {
    // ... existing code ...

    const result = await runPipeline(epicNumber, {
      verbose: options.verbose,
      onError: options.onError,
      resume: options.resume,
      noCommit: options.noCommit,
      fromStory: options.fromStory,  // NEW
    })

    // ... rest of existing code ...
  })
```

**Modify `src/pipeline/orchestrator.ts`:**
```typescript
import { getNextStory, parseStoryKey, validateStoryKeyInEpic } from '@/sprint/story-selector'

export async function runPipeline(
  epicNumber: number,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  const {
    verbose = false,
    onError = 'abort',
    cwd,
    resume = false,
    noCommit = false,
    fromStory  // NEW
  } = options

  // ... existing code until after allStories is populated ...

  // Determine starting index
  let startIndex = 0

  // Handle --from-story flag (takes precedence over resume)
  if (fromStory) {
    const targetStory = validateStoryKeyInEpic(status, epicNumber, fromStory, verbose)
    const targetIndex = allStories.findIndex(s => s.key === targetStory.key)

    if (targetIndex === -1) {
      // This shouldn't happen since validateStoryKeyInEpic validates, but be defensive
      throw new OrchestratorError(
        'STORY_NOT_FOUND',
        `Story "${fromStory}" not found in stories list`,
        { fromStory, epicNumber }
      )
    }

    startIndex = targetIndex
    log.info(`Starting from story: ${targetStory.key}`)

    // Skip stories before the target
    if (startIndex > 0) {
      const skippedStories = allStories.slice(0, startIndex).map(s => s.key)
      log.debug(`Skipping ${startIndex} stories: ${skippedStories.join(', ')}`, verbose)
    }
  } else if (skipCompletedStories && lastCompletedKey) {
    // Existing resume logic (only if --from-story not provided)
    startIndex = findResumeStartIndex(allStories, lastCompletedKey)
    log.debug(`Resume: Starting from story index ${startIndex}`, verbose)
    // ... rest of existing resume logic ...
  }

  // ... rest of existing code ...
}
```

### Previous Story Intelligence

**From Story 5.3 (epic-completion-detection.md):**
- Pattern for adding new functionality to orchestrator established
- `checkEpicCompletion()` pattern shows how to add a validation function to story-selector.ts
- Non-critical operations wrapped in try-catch with log.warn()
- All tests pass (382 tests)
- Import pattern: `import { ... } from '@/sprint/story-selector'`

**From Story 5.2 (auto-commit-per-story.md):**
- Pattern for adding new CLI options established
- Options passed through to `runPipeline()` call
- New fields added to `PipelineOptions` interface

**From Story 5.1 (sprint-status-updates.md):**
- Pattern for iterating through `development_status` entries
- Use of `parseStoryKey()` to filter story entries

### Git Intelligence

**Recent commits show established patterns:**
- All commits follow conventional commit format: `feat(story-X-Y): [Title]`
- Code follows project-context.md rules strictly
- Tests added for all new functionality

### Error Code Reference

From `src/errors.ts`, the `STORY_NOT_FOUND` error code is already defined and should be used for this story.

### Existing Code Patterns

**From `src/sprint/story-selector.ts`:**
- `parseStoryKey()` - Parse story key into components (already exists, reuse)
- `getNextStory()` - Find next backlog story (pattern for iterating stories)

**From `src/pipeline/orchestrator.ts`:**
- `getStoriesForEpic()` - Get all stories for an epic (already exists, can reference)
- `findResumeStartIndex()` - Similar pattern for finding start index

### Edge Cases to Handle

1. **Partial key support:** `--from-story 1-3` should match `1-3-configuration-schema-loader`
2. **Story in wrong epic:** `--from-story 2-1` with `--epic 1` should error
3. **Story doesn't exist:** `--from-story 1-99` should error with available keys
4. **Combined with resume:** `--from-story` should take precedence over `--resume`
5. **Story already done:** Should still start from that story (respects user intent)

### Testing Strategy

**Unit tests for `validateStoryKeyInEpic()`:**
```typescript
describe('validateStoryKeyInEpic', () => {
  const mockStatus: SprintStatus = {
    generated: '2026-01-22',
    project: 'test',
    tracking_system: 'file-system',
    story_location: 'test',
    development_status: {
      'epic-1': 'in-progress',
      '1-1-setup': 'done',
      '1-2-config': 'done',
      '1-3-logging': 'backlog',
      'epic-1-retrospective': 'optional',
    },
  }

  test('finds story by full key', () => {
    const story = validateStoryKeyInEpic(mockStatus, 1, '1-3-logging', false)
    expect(story.key).toBe('1-3-logging')
  })

  test('finds story by partial key', () => {
    const story = validateStoryKeyInEpic(mockStatus, 1, '1-3', false)
    expect(story.key).toBe('1-3-logging')
  })

  test('throws STORY_NOT_FOUND for invalid key', () => {
    expect(() => validateStoryKeyInEpic(mockStatus, 1, '1-99', false))
      .toThrow(OrchestratorError)

    try {
      validateStoryKeyInEpic(mockStatus, 1, '1-99', false)
    } catch (error) {
      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('STORY_NOT_FOUND')
      expect(orchError.context?.availableKeys).toContain('1-1-setup')
    }
  })

  test('throws STORY_NOT_FOUND for key in wrong epic', () => {
    expect(() => validateStoryKeyInEpic(mockStatus, 2, '1-1-setup', false))
      .toThrow(OrchestratorError)
  })
})
```

**Integration tests for orchestrator:**
```typescript
describe('runPipeline with fromStory', () => {
  test('skips stories before fromStory', async () => {
    // Mock setup...
    const result = await runPipeline(1, { fromStory: '1-3' })
    // Verify stories 1-1 and 1-2 were skipped
  })

  test('throws error for invalid fromStory', async () => {
    await expect(runPipeline(1, { fromStory: '1-99' }))
      .rejects.toThrow(OrchestratorError)
  })
})
```

### Functional Requirements Coverage

This story implements:
- **FR20:** El usuario puede especificar story inicial con `--from-story <key>`

**From epics.md:**
> - `--from-story <key>` starts processing from specific story (e.g., `--from-story 1-3`)
> - `--from-story` skips stories before the specified one
> - invalid story key shows error with available story keys
> - `--help` documents all available flags

### Project Structure Notes

**Files to modify:**
- `src/pipeline/types.ts` - Add `fromStory` to `PipelineOptions`
- `src/cli.ts` - Add `--from-story` option to run command
- `src/sprint/story-selector.ts` - Add `validateStoryKeyInEpic()` function
- `src/pipeline/orchestrator.ts` - Integrate `fromStory` option

**Test files to modify:**
- `__tests__/sprint/story-selector.test.ts` - Add tests for `validateStoryKeyInEpic()`
- `__tests__/pipeline/orchestrator.test.ts` - Add integration tests for `fromStory`

**Alignment with unified project structure:**
- Adds function to existing `src/sprint/story-selector.ts` (no new files needed)
- Uses `@/` path alias for imports
- Tests follow `__tests__/` mirroring pattern
- Follows kebab-case naming conventions

### Verification Checklist

Before marking complete, verify:
1. [x] `fromStory?: string` added to `PipelineOptions` type
2. [x] `--from-story <key>` option added to CLI with `-f` shorthand
3. [x] `validateStoryKeyInEpic()` function created in story-selector.ts
4. [x] Function supports both full and partial key matching
5. [x] Function throws `STORY_NOT_FOUND` with available keys on error
6. [x] Orchestrator uses `fromStory` to set `startIndex`
7. [x] `fromStory` takes precedence over `--resume`
8. [x] Log message shows which story pipeline starts from
9. [x] `--help` output includes `--from-story` with description
10. [x] All new code uses `@/` path alias for cross-module imports
11. [x] `bun run typecheck` passes with no errors
12. [x] `bun test` passes all tests (existing + new)
13. [x] No `as` type casting used anywhere
14. [x] No `!` non-null assertions used
15. [x] No barrel files created

### References

- [Source: architecture.md#CLI Interface - FR20]
- [Source: epics.md#Story 5.4: Additional CLI Flags]
- [Source: prd.md#FR20]
- [Source: project-context.md#TypeScript Rules]
- [Source: 5-3-epic-completion-detection.md#Implementation Pattern]
- [Source: src/cli.ts#RunOptions Interface]
- [Source: src/pipeline/types.ts#PipelineOptions Interface]
- [Source: src/sprint/story-selector.ts#parseStoryKey Function]
- [Source: src/pipeline/orchestrator.ts#getStoriesForEpic Function]
- [Source: src/errors.ts#ErrorCode Type]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- All tests pass: 411 pass, 0 fail
- Typecheck passes with no errors
- No `as` type casting used
- No `!` non-null assertions used
- No barrel files created

### Completion Notes List

- Added `fromStory?: string` to `PipelineOptions` interface in `src/pipeline/types.ts`
- Added `-f, --from-story <key>` CLI option to `src/cli.ts` with example in description
- Created `validateStoryKeyInEpic()` function in `src/sprint/story-selector.ts`:
  - Supports full key matching (e.g., "1-3-logging")
  - Supports partial key matching (e.g., "1-3" matches "1-3-logging")
  - Throws `STORY_NOT_FOUND` error with available keys on failure
- Integrated `fromStory` option into `src/pipeline/orchestrator.ts`:
  - `fromStory` takes precedence over resume
  - Logs "Starting from story: {key}" when used
  - Skips stories before the target story
- Added comprehensive tests:
  - 12 new tests for `validateStoryKeyInEpic()` in `__tests__/sprint/story-selector.test.ts`
  - 6 new tests for `fromStory` option in `__tests__/pipeline/orchestrator.test.ts`
  - 5 new tests for `--from-story` CLI option in `__tests__/cli.test.ts`
  - 2 new tests for `fromStory` in `PipelineOptions` in `__tests__/pipeline/types.test.ts`

### Code Review Fixes (2026-01-22)

**Issues Fixed:**
- Removed `as` type casting in tests - replaced with proper type guards using `instanceof`
- Replaced anti-pattern `expect(true).toBe(false)` with proper error capture pattern
- Added missing edge case test: `fromStory` with already-done story respects user intent
- Updated Verification Checklist to reflect completed status

### File List

**Modified:**
- `src/pipeline/types.ts` - Added `fromStory?: string` to `PipelineOptions`
- `src/cli.ts` - Added `-f, --from-story` option to run command
- `src/sprint/story-selector.ts` - Added `validateStoryKeyInEpic()` function
- `src/pipeline/orchestrator.ts` - Integrated `fromStory` logic
- `__tests__/pipeline/types.test.ts` - Added tests for `fromStory` in `PipelineOptions`
- `__tests__/cli.test.ts` - Added tests for `--from-story` CLI option
- `__tests__/sprint/story-selector.test.ts` - Added tests for `validateStoryKeyInEpic()` (refactored to remove `as` casting)
- `__tests__/pipeline/orchestrator.test.ts` - Added tests for `fromStory` integration (added edge case test)

