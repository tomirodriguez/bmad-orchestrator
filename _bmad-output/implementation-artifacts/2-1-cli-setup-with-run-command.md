# Story 2.1: CLI Setup with Run Command

Status: done

## Story

As a **developer**,
I want **to run `bmad-orchestrator run --epic <n>` from the command line**,
So that **I can initiate the orchestration pipeline**.

## Acceptance Criteria

1. **Given** the project foundation from Epic 1 **When** `src/cli.ts` is updated with Commander **Then** running `bmad-orchestrator --help` shows available commands

2. **Given** the CLI is set up **When** running `bmad-orchestrator --version` **Then** it shows the package version from package.json

3. **Given** the CLI is set up **When** examining the `run` command **Then** it exists with `--epic <n>` option (required)

4. **Given** the `run` command **When** examining its options **Then** it has `--verbose` flag for debug output

5. **Given** the `run` command **When** examining its options **Then** it has `--on-error <mode>` option with choices: abort, retry, skip (default: abort)

6. **Given** the `run` command **When** providing an invalid epic number **Then** it shows error using `OrchestratorError`

7. **Given** the project setup **When** examining package.json **Then** the CLI entry point is configured in the bin field

## Tasks / Subtasks

- [x] Task 1: Replace placeholder in src/cli.ts with Commander setup (AC: #1, #2, #7)
  - [x] Import { Command } from 'commander'
  - [x] Create program instance with name, description, version from package.json
  - [x] Configure program with --help flag (automatic with Commander)
  - [x] Call program.parse(process.argv) at end

- [x] Task 2: Add `run` subcommand with required --epic option (AC: #3)
  - [x] Create `run` command using program.command('run')
  - [x] Add required option: `-e, --epic <number>` with description
  - [x] Parse epic as integer using parseInt
  - [x] Add description for the run command

- [x] Task 3: Add optional CLI flags to run command (AC: #4, #5)
  - [x] Add `-v, --verbose` flag for debug output (boolean)
  - [x] Add `--on-error <mode>` option with choices ['abort', 'retry', 'skip']
  - [x] Set default value for onError to 'abort'

- [x] Task 4: Implement run command action handler (AC: #6)
  - [x] Create action handler that receives parsed options
  - [x] Validate epic number is positive integer
  - [x] If invalid, throw OrchestratorError with appropriate code
  - [x] For now, log info message with parsed options (pipeline integration in Story 3.4)
  - [x] Use log.info() and log.debug() for output

- [x] Task 5: Add INVALID_EPIC_NUMBER to ErrorCode type (AC: #6)
  - [x] Add 'INVALID_EPIC_NUMBER' to ErrorCode union in src/errors.ts
  - [x] Update project-context.md with new error code

- [x] Task 6: Write unit tests for CLI (AC: all)
  - [x] Create __tests__/cli.test.ts
  - [x] Test --help shows usage information
  - [x] Test --version shows package version
  - [x] Test run command requires --epic option
  - [x] Test invalid epic number throws error
  - [x] Test --verbose flag is parsed correctly
  - [x] Test --on-error choices are validated

- [x] Task 7: Verify all modules compile and tests pass
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used
  - [x] Test CLI manually: `bun run src/cli.ts run --epic 1 --verbose`

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const epic = options.epic as number

// GOOD - Use parseInt with validation
const epicNumber = parseInt(options.epic, 10)
if (Number.isNaN(epicNumber) || epicNumber < 1) {
  throw new OrchestratorError('INVALID_EPIC_NUMBER', `Invalid epic number: ${options.epic}`)
}
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const epic = options.epic!

// GOOD
const epic = options.epic ?? 1
```

3. **NEVER create barrel files (index.ts)** - Use direct imports:
```typescript
// GOOD - Direct imports
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('INVALID_EPIC_NUMBER', `Epic must be a positive integer, got: ${epicNumber}`)

// BAD
throw new Error('Invalid epic number')
```

5. **Always use the leveled logger:**
```typescript
// GOOD
log.info(`Starting pipeline for Epic ${epicNumber}`)
log.debug(`Options: ${JSON.stringify(options)}`, options.verbose)

// BAD
console.log('Starting pipeline...')
```

### Architecture Requirements

**From architecture.md - CLI Structure:**

```
src/
├── cli.ts              # Entry point, Commander setup
```

**From architecture.md - Commander.js Setup:**

Commander.js v14 is already installed (package.json shows `"commander": "^14.0.2"`). Key patterns:

```typescript
import { Command } from 'commander'
import { version } from '../package.json'

const program = new Command()

program
  .name('bmad-orchestrator')
  .description('Automated BMAD workflow pipeline orchestrator')
  .version(version)

program
  .command('run')
  .description('Run the orchestration pipeline for an epic')
  .requiredOption('-e, --epic <number>', 'Epic number to process')
  .option('-v, --verbose', 'Enable verbose debug output', false)
  .option('--on-error <mode>', 'Error handling mode', 'abort')
  .action((options) => {
    // Action handler
  })

program.parse()
```

**From architecture.md - Error Handling Modes:**

| Mode | Behavior |
|------|----------|
| `abort` (default) | Stop pipeline, exit with error |
| `retry` | Retry up to 3x with exponential backoff |
| `skip` | Log warning, continue to next story |

### Previous Story Intelligence (Story 1-3)

**Learnings from Story 1-3:**
- `OrchestratorError` class works with typed `ErrorCode`
- Current error codes: `NO_STORIES`, `SPRINT_STATUS_NOT_FOUND`, `CLAUDE_SPAWN_FAILED`, `PHASE_TIMEOUT`, `YAML_PARSE_ERROR`, `CONFIG_INVALID`
- Need to ADD `INVALID_EPIC_NUMBER` to ErrorCode union
- Logger has `info()`, `warn()`, `error()`, `debug(msg, verbose)` methods
- `PipelineConfig` type in `@/config/schema` already has `epicNumber`, `verbose`, `onError` fields
- Tests use Bun's test runner with `describe`, `test`, `expect` from 'bun:test'
- No semicolons in codebase (consistent style)

**Git commits show established patterns:**
```
3a7a886 chore(cli): add commit command for conventional commits
8118d4a feat(core): add error handling, logger, and shared types
```

**Existing codebase structure:**
```typescript
// src/errors.ts - Add INVALID_EPIC_NUMBER here
export type ErrorCode =
  | 'NO_STORIES'
  | 'SPRINT_STATUS_NOT_FOUND'
  | 'CLAUDE_SPAWN_FAILED'
  | 'PHASE_TIMEOUT'
  | 'YAML_PARSE_ERROR'
  | 'CONFIG_INVALID'
  // ADD: | 'INVALID_EPIC_NUMBER'

// src/logger.ts - Use this pattern
export const log = {
  info: (msg: string) => console.log(`[INFO][${timestamp()}] ${msg}`),
  debug: (msg: string, verbose: boolean) => {
    if (verbose) console.log(`[DEBUG][${timestamp()}] ${msg}`)
  },
}
```

### Commander.js v14 Specifics

**From web research - Commander.js latest:**
- Commander v14 requires Node.js v20+ (Bun is compatible)
- Built-in TypeScript support: `import { Command } from 'commander'`
- Options parsed via `.opts()` method or passed to action handler
- `.requiredOption()` for mandatory options
- `.option()` for optional flags
- `.choices()` method to restrict option values

**TypeScript pattern for Commander v14:**
```typescript
import { Command } from 'commander'

interface RunOptions {
  epic: string  // Commander passes string, we parse to number
  verbose: boolean
  onError: 'abort' | 'retry' | 'skip'
}

program
  .command('run')
  .requiredOption('-e, --epic <number>', 'Epic number to process')
  .option('-v, --verbose', 'Enable verbose output', false)
  .option('--on-error <mode>', 'Error handling mode', 'abort')
  .action((options: RunOptions) => {
    const epicNumber = parseInt(options.epic, 10)
    // Validate and proceed
  })
```

### Reading package.json Version

**Use Bun's JSON import:**
```typescript
// Option 1: Direct import (works in Bun)
import packageJson from '../package.json'
const version = packageJson.version

// Option 2: Read file (alternative)
const pkg = await Bun.file('./package.json').json()
const version = pkg.version
```

### Validation Logic

**Epic number validation:**
```typescript
function validateEpicNumber(value: string): number {
  const epicNumber = parseInt(value, 10)
  if (Number.isNaN(epicNumber)) {
    throw new OrchestratorError(
      'INVALID_EPIC_NUMBER',
      `Epic must be a number, got: "${value}"`
    )
  }
  if (epicNumber < 1) {
    throw new OrchestratorError(
      'INVALID_EPIC_NUMBER',
      `Epic must be a positive integer, got: ${epicNumber}`
    )
  }
  return epicNumber
}
```

**OnError mode validation:**
```typescript
// Commander .choices() handles this automatically
.option('--on-error <mode>', 'Error handling mode')
.choices(['abort', 'retry', 'skip'])
```

### Project Structure Notes

**File locations (kebab-case naming):**
- `src/cli.ts` - Main CLI entry point (MODIFY existing)
- `src/errors.ts` - Add INVALID_EPIC_NUMBER error code (MODIFY existing)

**Test locations:**
- `__tests__/cli.test.ts` (CREATE)

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Uses `@/` path alias for cross-module imports
- Maintains kebab-case file naming convention

### Testing Strategy

**For cli.test.ts:**
```typescript
import { describe, test, expect, beforeEach, afterEach, spyOn } from 'bun:test'
import { spawn } from 'bun'

describe('CLI', () => {
  test('--help shows usage information', async () => {
    const proc = spawn(['bun', 'run', 'src/cli.ts', '--help'])
    const output = await new Response(proc.stdout).text()
    expect(output).toContain('bmad-orchestrator')
    expect(output).toContain('run')
  })

  test('--version shows package version', async () => {
    const proc = spawn(['bun', 'run', 'src/cli.ts', '--version'])
    const output = await new Response(proc.stdout).text()
    // Should contain version number pattern
    expect(output).toMatch(/\d+\.\d+\.\d+/)
  })

  test('run --epic requires a value', async () => {
    const proc = spawn(['bun', 'run', 'src/cli.ts', 'run'])
    const exitCode = await proc.exited
    expect(exitCode).not.toBe(0)
  })

  test('run --epic accepts valid epic number', async () => {
    const proc = spawn(['bun', 'run', 'src/cli.ts', 'run', '--epic', '1'])
    const exitCode = await proc.exited
    expect(exitCode).toBe(0)
  })

  test('run --epic rejects invalid epic number', async () => {
    const proc = spawn(['bun', 'run', 'src/cli.ts', 'run', '--epic', 'abc'])
    const exitCode = await proc.exited
    expect(exitCode).not.toBe(0)
  })
})
```

### Integration Notes

**This story creates the CLI shell. Pipeline integration happens in Story 3.4.**

For now, the action handler should:
1. Validate options
2. Log parsed configuration
3. Exit successfully (pipeline orchestration added later)

```typescript
.action(async (options: RunOptions) => {
  try {
    const epicNumber = validateEpicNumber(options.epic)

    log.info(`BMAD Orchestrator starting for Epic ${epicNumber}`)
    log.debug(`Options: verbose=${options.verbose}, onError=${options.onError}`, options.verbose)

    // TODO: Pipeline integration in Story 3.4
    // For now, just validate and log
    log.info('CLI setup complete - pipeline integration pending (Story 3.4)')

  } catch (error) {
    if (error instanceof OrchestratorError) {
      log.error(`${error.code}: ${error.message}`)
      process.exit(1)
    }
    throw error
  }
})
```

### Functional Requirements Coverage

This story implements:
- **FR18:** El usuario puede ejecutar el comando `run` para iniciar el pipeline
- **FR19:** El usuario puede especificar una epic con `--epic <n>`

### Verification Checklist

Before marking complete, verify:
1. [x] `INVALID_EPIC_NUMBER` added to ErrorCode in src/errors.ts
2. [x] `bun run typecheck` passes with no errors
3. [x] `bun test` passes all tests (existing + new)
4. [x] `bmad-orchestrator --help` shows commands and options
5. [x] `bmad-orchestrator --version` shows version number
6. [x] `bmad-orchestrator run --epic 1` succeeds with info log
7. [x] `bmad-orchestrator run --epic abc` fails with INVALID_EPIC_NUMBER error
8. [x] `bmad-orchestrator run` (without --epic) shows required option error
9. [x] `--verbose` flag enables debug logging
10. [x] `--on-error` only accepts: abort, retry, skip
11. [x] No `as` type casting used anywhere
12. [x] No `!` non-null assertions used
13. [x] No barrel files created

### References

- [Source: architecture.md#Project Structure]
- [Source: architecture.md#CLI Interface]
- [Source: architecture.md#Error Handling Strategy]
- [Source: epics.md#Story 2.1: CLI Setup with Run Command]
- [Source: prd.md#FR18, FR19 - CLI Interface]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Error Handling Rules]
- [Source: 1-3-configuration-schema-loader.md#Completion Notes]
- [Commander.js GitHub](https://github.com/tj/commander.js)
- [Commander.js npm](https://www.npmjs.com/package/commander)

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- RED phase: All 17 CLI tests failed initially (placeholder implementation)
- GREEN phase: All 17 tests passed after Commander.js implementation
- Full regression: 66 tests pass across 7 test files

### Completion Notes List

1. Replaced placeholder in src/cli.ts with full Commander.js v14 implementation
2. Added `run` subcommand with required `-e, --epic <number>` option
3. Added `-v, --verbose` flag for debug output (defaults to false)
4. Added `--on-error <mode>` option with validation for abort/retry/skip (defaults to abort)
5. Implemented `validateEpicNumber()` function with proper error handling using OrchestratorError
6. Added `INVALID_EPIC_NUMBER` to ErrorCode type in src/errors.ts
7. Added `version` field to package.json (0.1.0)
8. Created comprehensive test suite in __tests__/cli.test.ts with 17 tests covering all ACs
9. All tests pass (66 total across project)
10. TypeScript compilation passes with no errors
11. No `as` type casting used (except `as const` which is allowed per project-context.md)
12. No `!` non-null assertions used
13. No barrel files created
14. [Code Review Fix] Removed `as` type casting in --on-error option parser - now uses TypeScript narrowing

### File List

- src/cli.ts (MODIFIED) - Full Commander.js CLI implementation
- src/errors.ts (MODIFIED) - Added INVALID_EPIC_NUMBER to ErrorCode
- package.json (MODIFIED) - Added version field "0.1.0"
- __tests__/cli.test.ts (CREATED) - 17 tests for CLI functionality
- __tests__/errors.test.ts (MODIFIED) - Added INVALID_EPIC_NUMBER to error codes test array

## Change Log

- 2026-01-22: Story implemented - CLI setup with run command, all ACs satisfied
- 2026-01-22: Code review fixes - Removed `as` type casting, updated File List with errors.test.ts
