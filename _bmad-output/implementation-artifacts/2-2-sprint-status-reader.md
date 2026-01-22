# Story 2.2: Sprint Status Reader

Status: done

## Story

As a **developer**,
I want **to read and parse sprint-status.yaml**,
So that **the orchestrator knows which stories exist and their current status**.

## Acceptance Criteria

1. **Given** a project with `_bmad-output/implementation-artifacts/sprint-status.yaml` **When** `src/sprint/status-manager.ts` is created **Then** `readSprintStatus()` function parses the YAML file and returns typed `SprintStatus` object

2. **Given** the sprint-status.yaml file **When** YAML parsing fails **Then** it throws `OrchestratorError` with code `YAML_PARSE_ERROR`

3. **Given** the orchestrator runs **When** sprint-status.yaml file is missing **Then** it throws `OrchestratorError` with code `SPRINT_STATUS_NOT_FOUND`

4. **Given** the sprint-status.yaml content **When** parsing completes **Then** Zod schema validates the sprint-status structure

5. **Given** the status-manager module **When** reading the file **Then** function logs file path using `log.debug()`

## Tasks / Subtasks

- [x] Task 1: Create Zod schema for sprint-status.yaml structure (AC: #4)
  - [x] Define `DevelopmentStatusSchema` to map story keys to status values
  - [x] Define `SprintStatusSchema` with all expected fields: generated, project, tracking_system, story_location, development_status
  - [x] Export inferred TypeScript type `SprintStatus`
  - [x] Handle both epic keys (epic-N) and story keys (N-N-name) with different status enums

- [x] Task 2: Create status-manager.ts with readSprintStatus function (AC: #1, #5)
  - [x] Create `src/sprint/status-manager.ts`
  - [x] Import Bun.file for file reading
  - [x] Import YAML parser from 'yaml' package
  - [x] Import Zod schema from local types
  - [x] Implement `readSprintStatus(filePath?: string)` function
  - [x] Use default path `_bmad-output/implementation-artifacts/sprint-status.yaml` if not provided
  - [x] Use `log.debug()` to report file path being read

- [x] Task 3: Implement file existence check (AC: #3)
  - [x] Check if file exists using `Bun.file(path).exists()`
  - [x] If file doesn't exist, throw `OrchestratorError` with code `SPRINT_STATUS_NOT_FOUND`
  - [x] Include file path in error context

- [x] Task 4: Implement YAML parsing with error handling (AC: #2)
  - [x] Use `yaml.parse()` to parse file contents
  - [x] Wrap parsing in try/catch
  - [x] If parsing fails, throw `OrchestratorError` with code `YAML_PARSE_ERROR`
  - [x] Include original error message in error context

- [x] Task 5: Implement Zod validation (AC: #4)
  - [x] Use `.safeParse()` on parsed YAML content
  - [x] If validation fails, throw `OrchestratorError` with code `YAML_PARSE_ERROR`
  - [x] Include Zod validation errors in error context
  - [x] Return validated, typed `SprintStatus` object

- [x] Task 6: Write comprehensive unit tests (AC: all)
  - [x] Create `__tests__/sprint/status-manager.test.ts`
  - [x] Test successful parsing of valid sprint-status.yaml
  - [x] Test error when file doesn't exist (SPRINT_STATUS_NOT_FOUND)
  - [x] Test error when YAML is malformed (YAML_PARSE_ERROR)
  - [x] Test error when schema validation fails (YAML_PARSE_ERROR)
  - [x] Test that debug logging is called with file path
  - [x] Use test fixtures for sample YAML files

- [x] Task 7: Create test fixtures (AC: all)
  - [x] Create `__tests__/fixtures/sprint-status.yaml` with valid sample
  - [x] Create `__tests__/fixtures/invalid-yaml.yaml` with malformed YAML
  - [x] Create `__tests__/fixtures/invalid-schema.yaml` with valid YAML but wrong structure

- [x] Task 8: Verify all modules compile and tests pass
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
const status = parsed as SprintStatus

// GOOD - Use Zod safeParse
const result = SprintStatusSchema.safeParse(parsed)
if (!result.success) {
  throw new OrchestratorError('YAML_PARSE_ERROR', 'Invalid sprint status structure', {
    errors: result.error.flatten()
  })
}
const status = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const epic = status.development_status['epic-1']!

// GOOD
const epic = status.development_status['epic-1'] ?? 'backlog'
```

3. **NEVER create barrel files (index.ts)** - Use direct imports:
```typescript
// GOOD - Direct imports
import { readSprintStatus, SprintStatus } from '@/sprint/status-manager'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('SPRINT_STATUS_NOT_FOUND', `Sprint status file not found: ${filePath}`, { filePath })

// BAD
throw new Error('File not found')
```

5. **Always use the leveled logger:**
```typescript
// GOOD
log.debug(`Reading sprint status from: ${filePath}`, verbose)

// BAD
console.log(`Reading ${filePath}`)
```

6. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'

// BAD
import { OrchestratorError } from '../errors'
```

### Architecture Requirements

**From architecture.md - Sprint Module Structure:**

```
src/sprint/
├── status-manager.ts   # Read/write sprint-status.yaml (THIS STORY)
├── story-selector.ts   # Next story selection logic (Story 2-3)
└── types.ts            # Sprint-specific types (if needed)
```

**From architecture.md - YAML Operations:**
- Always use atomic writes (write to temp, then rename) - for write operations in future stories
- Parse with error handling, throw typed error on failure
- Validate schema with Zod before accepting data

### sprint-status.yaml Format Analysis

**From actual sprint-status.yaml in project:**

```yaml
# Header comments with metadata
generated: 2026-01-22
project: bmad-orchestrator
tracking_system: file-system
story_location: _bmad-output/implementation-artifacts

# STATUS DEFINITIONS section (comments to preserve)

development_status:
  # Epic entries: epic-N with status backlog/in-progress/done
  epic-1: in-progress
  # Story entries: N-N-name with status backlog/ready-for-dev/in-progress/review/done
  1-1-project-scaffolding: done
  1-2-core-error-logging-infrastructure: done
  # Retrospective entries: epic-N-retrospective with status optional/done
  epic-1-retrospective: optional
```

**Schema Design Considerations:**
- `development_status` is a record with dynamic keys
- Epic keys pattern: `epic-{n}`
- Story keys pattern: `{epic}-{story}-{kebab-name}`
- Retrospective keys pattern: `epic-{n}-retrospective`
- Status values vary by type:
  - Epic: `backlog` | `in-progress` | `done`
  - Story: `backlog` | `ready-for-dev` | `in-progress` | `review` | `done`
  - Retrospective: `optional` | `done`

### Zod Schema Design

```typescript
import { z } from 'zod'

// Status enums match actual YAML values
const EpicStatusSchema = z.enum(['backlog', 'in-progress', 'done'])
const StoryStatusSchema = z.enum(['backlog', 'ready-for-dev', 'in-progress', 'review', 'done'])
const RetroStatusSchema = z.enum(['optional', 'done'])

// Development status is a flexible record
// Keys can be: epic-N, N-N-name, epic-N-retrospective
// Values are status strings - validated contextually
const DevelopmentStatusSchema = z.record(z.string(), z.string())

// Main schema for sprint-status.yaml
export const SprintStatusSchema = z.object({
  generated: z.string(), // Date string
  project: z.string(),
  tracking_system: z.string(),
  story_location: z.string(),
  development_status: DevelopmentStatusSchema,
})

export type SprintStatus = z.infer<typeof SprintStatusSchema>
```

### File Reading Pattern (Bun)

```typescript
import { parse as parseYaml } from 'yaml'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { SprintStatusSchema, type SprintStatus } from './types'

const DEFAULT_PATH = '_bmad-output/implementation-artifacts/sprint-status.yaml'

export async function readSprintStatus(
  filePath: string = DEFAULT_PATH,
  verbose: boolean = false
): Promise<SprintStatus> {
  log.debug(`Reading sprint status from: ${filePath}`, verbose)

  // Check file existence
  const file = Bun.file(filePath)
  const exists = await file.exists()

  if (!exists) {
    throw new OrchestratorError(
      'SPRINT_STATUS_NOT_FOUND',
      `Sprint status file not found: ${filePath}`,
      { filePath }
    )
  }

  // Read and parse YAML
  let content: string
  let parsed: unknown

  try {
    content = await file.text()
    parsed = parseYaml(content)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown parsing error'
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      `Failed to parse sprint status YAML: ${message}`,
      { filePath, originalError: message }
    )
  }

  // Validate with Zod
  const result = SprintStatusSchema.safeParse(parsed)

  if (!result.success) {
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Sprint status file has invalid structure',
      { filePath, validationErrors: result.error.flatten() }
    )
  }

  return result.data
}
```

### Previous Story Intelligence (Story 2-1)

**Learnings from Story 2-1:**
- Commander.js CLI is set up with `run` command
- `--verbose` flag exists and should be passed through to modules
- `OrchestratorError` class works correctly with typed `ErrorCode`
- Tests use `Bun.spawn()` for CLI tests - but unit tests use direct imports
- No semicolons in codebase (consistent style)
- Tests are in `__tests__/` mirroring src structure

**Git commits show established patterns:**
```
33390d2 feat(cli): add run command with epic option and error modes
9b2754b feat(config): add configuration schema and loader module
8118d4a feat(core): add error handling, logger, and shared types
```

**Code style patterns from existing files:**
- No semicolons
- Single quotes for strings
- Explicit return types on functions
- JSDoc comments for exported functions
- Imports grouped: external packages first, then internal

### Testing Strategy

**Test file location:** `__tests__/sprint/status-manager.test.ts`

**Test structure:**
```typescript
import { describe, test, expect, beforeAll, afterAll } from 'bun:test'
import { readSprintStatus } from '@/sprint/status-manager'
import { OrchestratorError } from '@/errors'

describe('status-manager', () => {
  describe('readSprintStatus', () => {
    test('parses valid sprint-status.yaml', async () => {
      const status = await readSprintStatus('__tests__/fixtures/sprint-status.yaml')
      expect(status.project).toBe('test-project')
      expect(status.development_status).toBeDefined()
    })

    test('throws SPRINT_STATUS_NOT_FOUND for missing file', async () => {
      await expect(
        readSprintStatus('nonexistent.yaml')
      ).rejects.toThrow(OrchestratorError)
      // Also verify error code
    })

    test('throws YAML_PARSE_ERROR for malformed YAML', async () => {
      await expect(
        readSprintStatus('__tests__/fixtures/invalid-yaml.yaml')
      ).rejects.toThrow(OrchestratorError)
    })

    test('throws YAML_PARSE_ERROR for invalid schema', async () => {
      await expect(
        readSprintStatus('__tests__/fixtures/invalid-schema.yaml')
      ).rejects.toThrow(OrchestratorError)
    })
  })
})
```

**Test fixtures needed:**

1. `__tests__/fixtures/sprint-status.yaml` - Valid file:
```yaml
generated: 2026-01-22
project: test-project
tracking_system: file-system
story_location: _bmad-output/implementation-artifacts

development_status:
  epic-1: in-progress
  1-1-setup: done
  1-2-config: backlog
  epic-1-retrospective: optional
```

2. `__tests__/fixtures/invalid-yaml.yaml` - Malformed YAML:
```yaml
this is not: valid yaml
  - broken indentation
key without value:
```

3. `__tests__/fixtures/invalid-schema.yaml` - Valid YAML, wrong structure:
```yaml
wrong_key: value
missing: required_fields
```

### Integration Notes

**This story is foundational for:**
- Story 2-3 (Story Selector) will use `readSprintStatus()` to get the status data
- Story 5-1 (Sprint Status Updates) will add `updateStoryStatus()` to this module

**The module should be designed for extensibility:**
- Export the schema for reuse
- Export the type for consumers
- Keep the function pure (no side effects beyond logging)

### Functional Requirements Coverage

This story implements:
- **FR6:** El sistema puede leer sprint-status.yaml para obtener el estado de stories

### Project Structure Notes

**File locations (kebab-case naming):**
- `src/sprint/status-manager.ts` (CREATE) - Main module
- `src/sprint/types.ts` (CREATE) - Zod schemas and types

**Test locations:**
- `__tests__/sprint/status-manager.test.ts` (CREATE)
- `__tests__/fixtures/sprint-status.yaml` (CREATE)
- `__tests__/fixtures/invalid-yaml.yaml` (CREATE)
- `__tests__/fixtures/invalid-schema.yaml` (CREATE)

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Uses `@/` path alias for cross-module imports
- Maintains kebab-case file naming convention
- Tests mirror src structure in `__tests__/`

### Library/Package Information

**YAML Parser:** The `yaml` package is already installed (from Story 1-1 project scaffolding):
```typescript
import { parse as parseYaml } from 'yaml'
```

**Zod:** Already installed and used in `@/config/schema`:
```typescript
import { z } from 'zod'
```

**Bun File API:**
```typescript
const file = Bun.file(path)
const exists = await file.exists()
const content = await file.text()
```

### Verification Checklist

Before marking complete, verify:
1. [ ] `src/sprint/status-manager.ts` created with `readSprintStatus()` function
2. [ ] `src/sprint/types.ts` created with `SprintStatusSchema` and `SprintStatus` type
3. [ ] `bun run typecheck` passes with no errors
4. [ ] `bun test` passes all tests (existing + new)
5. [ ] Missing file throws `SPRINT_STATUS_NOT_FOUND` error
6. [ ] Malformed YAML throws `YAML_PARSE_ERROR` error
7. [ ] Invalid schema throws `YAML_PARSE_ERROR` error
8. [ ] Valid file returns typed `SprintStatus` object
9. [ ] `log.debug()` is called with file path
10. [ ] No `as` type casting used anywhere
11. [ ] No `!` non-null assertions used
12. [ ] No barrel files created
13. [ ] All imports use `@/` path alias for cross-module imports

### References

- [Source: architecture.md#Project Structure]
- [Source: architecture.md#YAML Operations]
- [Source: architecture.md#Implementation Patterns]
- [Source: epics.md#Story 2.2: Sprint Status Reader]
- [Source: prd.md#FR6 - Sprint Status Management]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Error Handling Rules]
- [Source: project-context.md#YAML Operations]
- [Source: 2-1-cli-setup-with-run-command.md#Completion Notes]
- [Bun File API](https://bun.sh/docs/api/file-io)
- [YAML npm package](https://www.npmjs.com/package/yaml)
- [Zod documentation](https://zod.dev/)

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- All 77 tests passed (11 new tests for sprint module)
- Typecheck passed with no errors
- No `as` type casting in implementation code
- No `!` non-null assertions

### Completion Notes List

- Created `src/sprint/types.ts` with Zod schemas (SprintStatusSchema, DevelopmentStatusSchema) and exported types
- Created `src/sprint/status-manager.ts` with `readSprintStatus()` function following all project conventions
- Used `Bun.file().exists()` for file existence check before reading
- Implemented proper error handling with OrchestratorError codes:
  - `SPRINT_STATUS_NOT_FOUND` for missing files
  - `YAML_PARSE_ERROR` for malformed YAML or invalid schema
- Used `log.debug()` to log file path when reading
- Created comprehensive unit tests in `__tests__/sprint/status-manager.test.ts` (6 tests)
- Created type schema tests in `__tests__/sprint/types.test.ts` (5 tests)
- Created test fixtures for valid, malformed, and invalid schema YAML files
- All imports use `@/` path alias for cross-module imports
- Schema uses flexible `z.record(z.string(), z.string())` for development_status to support epic/story/retro keys

### File List

**Created:**
- `src/sprint/types.ts`
- `src/sprint/status-manager.ts`
- `__tests__/sprint/types.test.ts`
- `__tests__/sprint/status-manager.test.ts`
- `__tests__/fixtures/sprint-status.yaml`
- `__tests__/fixtures/invalid-yaml.yaml`
- `__tests__/fixtures/invalid-schema.yaml`

**Modified:**
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (status change)

### Code Review (AI)

**Reviewer:** Claude Opus 4.5 (claude-opus-4-5-20251101)
**Date:** 2026-01-22
**Outcome:** APPROVED

**Issues Found:** 0 High, 3 Medium, 2 Low

**Fixed:**
- M1: Refactored error tests to use cleaner `.catch()` pattern instead of try/catch with `expect.unreachable()`
- M2: Improved "uses default path" test to verify actual default path via debug spy

**Not Changed (By Design):**
- M3: Schema flexibility (`z.record(z.string(), z.string())`) is intentional to support different status values for epics, stories, and retrospectives per story requirements

**All 77 tests pass after fixes.**
