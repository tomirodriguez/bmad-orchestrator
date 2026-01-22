# Story 1.2: Core Error & Logging Infrastructure

Status: done

## Story

As a **developer**,
I want **typed error handling and leveled logging**,
So that **all components have consistent error reporting and observability**.

## Acceptance Criteria

1. **Given** the project structure from Story 1.1 **When** `src/errors.ts` is created **Then** it exports `OrchestratorError` class with properties: `code` (ErrorCode), `message` (string), and `context` (optional Record<string, unknown>)

2. **Given** the errors module **When** examining ErrorCode type **Then** it includes these values: `NO_STORIES`, `SPRINT_STATUS_NOT_FOUND`, `CLAUDE_SPAWN_FAILED`, `PHASE_TIMEOUT`, `YAML_PARSE_ERROR`

3. **Given** the project structure **When** `src/logger.ts` is created **Then** it exports a `log` object with methods: `info()`, `warn()`, `error()`, `debug()`

4. **Given** the logger implementation **When** log methods are called **Then** output format is `[LEVEL][HH:MM:SS] Message` (e.g., `[INFO][14:32:05] Story started`)

5. **Given** the logger's debug method **When** called with verbose=false **Then** no output is produced

6. **Given** the logger's debug method **When** called with verbose=true **Then** output is produced in the standard format

7. **Given** the project structure **When** `src/types.ts` is created **Then** it exports shared types: `Story`, `Phase`, `StoryStatus`, `PipelineConfig`

## Tasks / Subtasks

- [x] Task 1: Create OrchestratorError class in src/errors.ts (AC: #1, #2)
  - [x] Define ErrorCode type with union of literal strings
  - [x] Create OrchestratorError class extending Error
  - [x] Implement constructor with code, message, and optional context
  - [x] Set error name property to 'OrchestratorError'
  - [x] Export both ErrorCode type and OrchestratorError class

- [x] Task 2: Create leveled logger in src/logger.ts (AC: #3, #4, #5, #6)
  - [x] Create timestamp helper function returning HH:MM:SS format
  - [x] Create log object with info, warn, error, debug methods
  - [x] Implement output format: `[LEVEL][HH:MM:SS] Message`
  - [x] Make debug() accept verbose boolean parameter
  - [x] Ensure debug() only outputs when verbose is true
  - [x] Export log object

- [x] Task 3: Create shared types in src/types.ts (AC: #7)
  - [x] Define Phase type as union: 'create-story' | 'dev-story' | 'code-review'
  - [x] Define StoryStatus type as union: 'backlog' | 'ready-for-dev' | 'in-progress' | 'review' | 'done'
  - [x] Define Story interface with key, title, epicNumber, storyNumber, status
  - [x] Define PipelineConfig interface with epicNumber, verbose, onError options
  - [x] Export all types

- [x] Task 4: Write unit tests for errors module (AC: #1, #2)
  - [x] Create __tests__/errors.test.ts
  - [x] Test OrchestratorError instantiation with all properties
  - [x] Test error is instance of Error
  - [x] Test all ErrorCode values are valid

- [x] Task 5: Write unit tests for logger module (AC: #3, #4, #5, #6)
  - [x] Create __tests__/logger.test.ts
  - [x] Test log.info() output format
  - [x] Test log.warn() output format
  - [x] Test log.error() output format
  - [x] Test log.debug() with verbose=true produces output
  - [x] Test log.debug() with verbose=false produces no output
  - [x] Test timestamp format HH:MM:SS

- [x] Task 6: Verify all modules compile and typecheck passes
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const code = errorCode as ErrorCode

// GOOD
const code: ErrorCode = 'NO_STORIES'
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const msg = error!.message

// GOOD
const msg = error?.message ?? 'Unknown error'
```

3. **NEVER create barrel files (index.ts)** - Use direct imports:
```typescript
// BAD - src/index.ts re-exporting
export * from './errors'

// GOOD - Direct imports
import { OrchestratorError } from '@/errors'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('YAML_PARSE_ERROR', 'Failed to parse config', { path })

// BAD
throw new Error('Failed to parse config')
```

5. **Always use the leveled logger, never console.log:**
```typescript
// GOOD
log.info('Starting pipeline')
log.error('Phase failed')

// BAD
console.log('Starting pipeline')
```

### Architecture Requirements

**From architecture.md - Error Handling Patterns:**

```typescript
// src/errors.ts - EXACT IMPLEMENTATION
export type ErrorCode =
  | 'NO_STORIES'
  | 'SPRINT_STATUS_NOT_FOUND'
  | 'CLAUDE_SPAWN_FAILED'
  | 'PHASE_TIMEOUT'
  | 'YAML_PARSE_ERROR';

export class OrchestratorError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'OrchestratorError';
  }
}
```

**From architecture.md - Logging Patterns:**

```typescript
// src/logger.ts - EXACT IMPLEMENTATION
function timestamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

export const log = {
  info: (msg: string) => console.log(`[INFO][${timestamp()}] ${msg}`),
  warn: (msg: string) => console.log(`[WARN][${timestamp()}] ${msg}`),
  error: (msg: string) => console.error(`[ERROR][${timestamp()}] ${msg}`),
  debug: (msg: string, verbose: boolean) => {
    if (verbose) console.log(`[DEBUG][${timestamp()}] ${msg}`);
  }
};
```

### Type Definitions

**From PRD and Architecture - Story Type:**

```typescript
export type Phase = 'create-story' | 'dev-story' | 'code-review';

export type StoryStatus = 'backlog' | 'ready-for-dev' | 'in-progress' | 'review' | 'done';

export interface Story {
  key: string;           // e.g., "1-2-core-error-logging"
  title: string;         // e.g., "Core Error & Logging Infrastructure"
  epicNumber: number;    // e.g., 1
  storyNumber: number;   // e.g., 2
  status: StoryStatus;
}

export interface PipelineConfig {
  epicNumber: number;
  verbose: boolean;
  onError: 'abort' | 'retry' | 'skip';
  fromStory?: string;
  withEpicPrep?: boolean;
}
```

### Previous Story Intelligence (Story 1-1)

**Learnings from Story 1-1:**
- Project uses Bun runtime, NOT Node.js - use Bun APIs
- TypeScript strict mode is enabled - all types must be explicit
- Path alias `@/` points to `src/` - use for all cross-module imports
- bun-types is installed for Bun-specific type definitions
- Tests are in `__tests__/` directory using Bun test runner
- No barrel files allowed - use direct imports only

**Files created in 1-1:**
- `src/cli.ts` - placeholder entry point
- All directory structure is ready

**Testing approach from 1-1:**
- Used Bun's built-in test runner (`bun test`)
- Tests in `__tests__/` mirroring src structure
- Fixtures in `__tests__/fixtures/`

### Project Structure Notes

**File locations (kebab-case naming):**
- `src/errors.ts` - Error class and ErrorCode type
- `src/logger.ts` - Leveled logger implementation
- `src/types.ts` - Shared types (Story, Phase, StoryStatus, PipelineConfig)

**Test locations:**
- `__tests__/errors.test.ts`
- `__tests__/logger.test.ts`
- `__tests__/types.test.ts` (optional - types are compile-time only)

### Testing Strategy

**For errors.test.ts:**
```typescript
import { describe, test, expect } from 'bun:test';
import { OrchestratorError } from '@/errors';

describe('OrchestratorError', () => {
  test('creates error with code, message, and context', () => {
    const error = new OrchestratorError('NO_STORIES', 'No stories found', { epic: 1 });
    expect(error.code).toBe('NO_STORIES');
    expect(error.message).toBe('No stories found');
    expect(error.context).toEqual({ epic: 1 });
    expect(error.name).toBe('OrchestratorError');
    expect(error instanceof Error).toBe(true);
  });
});
```

**For logger.test.ts:**
```typescript
import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test';
import { log } from '@/logger';

describe('log', () => {
  let consoleSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    consoleSpy = spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  test('info outputs with correct format', () => {
    log.info('Test message');
    expect(consoleSpy).toHaveBeenCalled();
    const output = consoleSpy.mock.calls[0][0];
    expect(output).toMatch(/^\[INFO\]\[\d{2}:\d{2}:\d{2}\] Test message$/);
  });

  test('debug with verbose=false produces no output', () => {
    log.debug('Test message', false);
    expect(consoleSpy).not.toHaveBeenCalled();
  });
});
```

### Verification Checklist

Before marking complete, verify:
1. `bun run typecheck` passes with no errors
2. `bun test` passes all tests
3. `src/errors.ts` exports OrchestratorError and ErrorCode
4. `src/logger.ts` exports log object with all methods
5. `src/types.ts` exports Story, Phase, StoryStatus, PipelineConfig
6. No `as` type casting used anywhere
7. No `!` non-null assertions used
8. No barrel files created

### References

- [Source: architecture.md#Error Handling Patterns]
- [Source: architecture.md#Logging Patterns]
- [Source: architecture.md#Implementation Patterns & Consistency Rules]
- [Source: epics.md#Story 1.2: Core Error & Logging Infrastructure]
- [Source: prd.md#Output & Observability]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Error Handling Rules]
- [Source: project-context.md#Logging Rules]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - No debug issues encountered

### Completion Notes List

- Implemented `OrchestratorError` class in `src/errors.ts` with typed `ErrorCode` union type containing all 5 required error codes
- Created leveled logger in `src/logger.ts` with `info()`, `warn()`, `error()`, `debug()` methods using `[LEVEL][HH:MM:SS] Message` format
- Defined shared types in `src/types.ts`: `Phase`, `StoryStatus`, `Story`, `PipelineConfig`
- Wrote comprehensive unit tests for errors module (5 tests)
- Wrote comprehensive unit tests for logger module (6 tests)
- Wrote unit tests for types module (5 tests)
- All 24 tests pass, typecheck passes
- No `as` type casting used
- No `!` non-null assertions used
- No barrel files created
- Used direct imports with `@/` path alias

### Code Review Fixes Applied (2026-01-22)

**HIGH Issues Fixed:**
- `src/cli.ts`: Replaced `console.log` with `log.info()` to comply with project-context.md logging rules

**MEDIUM Issues Fixed:**
- `__tests__/logger.test.ts`: Removed `as` type casting, replaced with proper type guard
- `__tests__/errors.test.ts`: Replaced 5 trivial ErrorCode tests with 2 meaningful tests that verify actual OrchestratorError behavior
- `__tests__/types.test.ts`: Created new test file with 5 tests verifying all exported types are usable

### File List

**New files:**
- `src/errors.ts`
- `src/logger.ts`
- `src/types.ts`
- `__tests__/errors.test.ts`
- `__tests__/logger.test.ts`
- `__tests__/types.test.ts` (added in code review)

**Modified files (code review):**
- `src/cli.ts` - Fixed console.log violation
- `__tests__/logger.test.ts` - Fixed `as` type casting
- `__tests__/errors.test.ts` - Replaced trivial tests with meaningful ones

## Change Log

- 2026-01-22: Story 1.2 implemented - Core error handling (OrchestratorError), leveled logger, and shared types created with full test coverage
- 2026-01-22: Code review completed - Fixed 1 HIGH (console.log violation), 3 MEDIUM issues (as casting, trivial tests, missing types.test.ts). All 24 tests pass.

