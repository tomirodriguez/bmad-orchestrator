# Story 1.3: Configuration Schema & Loader

Status: done

## Story

As a **developer**,
I want **validated configuration loading with Zod schemas**,
So that **the orchestrator has type-safe configuration**.

## Acceptance Criteria

1. **Given** the error and logging infrastructure from Story 1.2 **When** `src/config/schema.ts` is created **Then** it exports Zod schemas for `PipelineConfig`, `StoryConfig`, and `ErrorMode`

2. **Given** the schema module **When** examining the schemas **Then** `PipelineConfigSchema` validates: `epicNumber` (number), `verbose` (boolean), `onError` (enum: abort/retry/skip), `fromStory` (optional string), `withEpicPrep` (optional boolean)

3. **Given** the schema module **When** examining `ErrorMode` **Then** it's a Zod enum with values: `'abort'`, `'retry'`, `'skip'`

4. **Given** the project structure **When** `src/config/loader.ts` is created **Then** it exports a `loadConfig()` function that reads configuration from a file or returns defaults

5. **Given** the loader function **When** called without a config file **Then** it returns sensible defaults for all PipelineConfig fields

6. **Given** the loader function **When** schema validation fails **Then** it throws `OrchestratorError` with code `CONFIG_INVALID`

7. **Given** the loader function **When** config is loaded **Then** it uses `log.debug()` to report config loading details

## Tasks / Subtasks

- [x] Task 1: Add `CONFIG_INVALID` to ErrorCode type in src/errors.ts (AC: #6)
  - [x] Add `'CONFIG_INVALID'` to the ErrorCode union type
  - [x] Verify typecheck passes

- [x] Task 2: Create Zod schemas in src/config/schema.ts (AC: #1, #2, #3)
  - [x] Create `ErrorModeSchema` as z.enum(['abort', 'retry', 'skip'])
  - [x] Create `PipelineConfigSchema` with all required fields
  - [x] Create `StoryConfigSchema` for story-specific config (optional story path, etc.)
  - [x] Export inferred types: `PipelineConfig`, `StoryConfig`, `ErrorMode`
  - [x] Ensure schemas align with existing `PipelineConfig` interface in types.ts

- [x] Task 3: Create config loader in src/config/loader.ts (AC: #4, #5, #6, #7)
  - [x] Create `DEFAULT_CONFIG` constant with sensible defaults
  - [x] Implement `loadConfig(configPath?: string)` function
  - [x] If configPath provided, read and parse YAML/JSON file
  - [x] Validate parsed config with Zod schema using safeParse
  - [x] On validation failure, throw OrchestratorError with code CONFIG_INVALID
  - [x] Use log.debug() to report config loading (file path, defaults used)
  - [x] Return validated PipelineConfig

- [x] Task 4: Write unit tests for schema module (AC: #1, #2, #3)
  - [x] Create __tests__/config/schema.test.ts
  - [x] Test ErrorModeSchema accepts valid values, rejects invalid
  - [x] Test PipelineConfigSchema accepts valid config
  - [x] Test PipelineConfigSchema rejects invalid config
  - [x] Test optional fields work correctly

- [x] Task 5: Write unit tests for loader module (AC: #4, #5, #6, #7)
  - [x] Create __tests__/config/loader.test.ts
  - [x] Test loadConfig() returns defaults when no path provided
  - [x] Test loadConfig() throws CONFIG_INVALID on invalid config
  - [x] Test loadConfig() reads config from file path
  - [x] Test log.debug is called with config details
  - [x] Create fixture file: __tests__/fixtures/test-config.yaml

- [x] Task 6: Verify all modules compile and tests pass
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
const config = rawConfig as PipelineConfig

// GOOD - Use Zod safeParse
const result = PipelineConfigSchema.safeParse(rawConfig)
if (!result.success) throw new OrchestratorError('CONFIG_INVALID', 'Invalid config')
const config = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const epic = config!.epicNumber

// GOOD
const epic = config?.epicNumber ?? 1
```

3. **NEVER create barrel files (index.ts)** - Use direct imports:
```typescript
// BAD - src/config/index.ts re-exporting
export * from './schema'
export * from './loader'

// GOOD - Direct imports
import { PipelineConfigSchema } from '@/config/schema'
import { loadConfig } from '@/config/loader'
```

4. **Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('CONFIG_INVALID', 'Config validation failed', { errors: result.error.errors })

// BAD
throw new Error('Config validation failed')
```

5. **Always use the leveled logger:**
```typescript
// GOOD
log.debug(`Loaded config from ${configPath}`, verbose)

// BAD
console.log(`Loaded config from ${configPath}`)
```

### Architecture Requirements

**From architecture.md - Config Module Structure:**

```
src/config/
├── schema.ts      # Zod schemas for all config types
└── loader.ts      # Config loading from files + env
```

**From architecture.md - Zod Schema Patterns:**

```typescript
// src/config/schema.ts
import { z } from 'zod'

export const ErrorModeSchema = z.enum(['abort', 'retry', 'skip'])

export const PipelineConfigSchema = z.object({
  epicNumber: z.number().int().positive(),
  verbose: z.boolean().default(false),
  onError: ErrorModeSchema.default('abort'),
  fromStory: z.string().optional(),
  withEpicPrep: z.boolean().optional(),
})

export type PipelineConfig = z.infer<typeof PipelineConfigSchema>
export type ErrorMode = z.infer<typeof ErrorModeSchema>
```

**From architecture.md - Config Loading Pattern:**

```typescript
// src/config/loader.ts
import { PipelineConfigSchema } from './schema'
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'

const DEFAULT_CONFIG = {
  epicNumber: 1,
  verbose: false,
  onError: 'abort' as const,
}

export function loadConfig(configPath?: string): PipelineConfig {
  // If no path, return defaults
  if (!configPath) {
    log.debug('Using default configuration', true)
    return PipelineConfigSchema.parse(DEFAULT_CONFIG)
  }

  // Load and validate file
  // ...
}
```

### Previous Story Intelligence (Story 1-2)

**Learnings from Story 1-2:**
- `OrchestratorError` class is implemented and working in `src/errors.ts`
- ErrorCode currently has 5 values: `NO_STORIES`, `SPRINT_STATUS_NOT_FOUND`, `CLAUDE_SPAWN_FAILED`, `PHASE_TIMEOUT`, `YAML_PARSE_ERROR`
- Need to ADD `CONFIG_INVALID` to ErrorCode union type
- Logger is implemented with `info()`, `warn()`, `error()`, `debug(verbose)` methods
- `PipelineConfig` interface exists in `src/types.ts` - schemas should align with it
- Tests use Bun's test runner with `describe`, `test`, `expect` from 'bun:test'
- No semicolons in codebase (consistent style)
- Console spying pattern established in logger tests

**Code patterns from existing codebase:**
```typescript
// Error pattern (src/errors.ts)
export type ErrorCode =
  | 'NO_STORIES'
  | 'SPRINT_STATUS_NOT_FOUND'
  | 'CLAUDE_SPAWN_FAILED'
  | 'PHASE_TIMEOUT'
  | 'YAML_PARSE_ERROR'
  // ADD: | 'CONFIG_INVALID'

// Logger pattern (src/logger.ts)
export const log = {
  info: (msg: string) => console.log(`[INFO][${timestamp()}] ${msg}`),
  debug: (msg: string, verbose: boolean) => {
    if (verbose) console.log(`[DEBUG][${timestamp()}] ${msg}`)
  },
}
```

### Type Alignment

**Existing PipelineConfig in src/types.ts:**
```typescript
export interface PipelineConfig {
  epicNumber: number
  verbose: boolean
  onError: 'abort' | 'retry' | 'skip'
  fromStory?: string
  withEpicPrep?: boolean
}
```

**Zod schema MUST produce the same type.** Use `z.infer` and verify type compatibility.

### File Reading with Bun

**Use Bun APIs, NOT Node.js:**
```typescript
// GOOD - Bun API
const file = Bun.file(configPath)
const content = await file.text()

// BAD - Node.js API
const content = fs.readFileSync(configPath, 'utf-8')
```

### YAML Parsing

**Project already has `yaml` package installed:**
```typescript
import YAML from 'yaml'

const content = await Bun.file(configPath).text()
const rawConfig = YAML.parse(content)
```

### Default Config Values

Based on PRD and architecture:
- `epicNumber`: 1 (first epic by default)
- `verbose`: false (quiet by default)
- `onError`: 'abort' (fail-safe default)
- `fromStory`: undefined (start from beginning)
- `withEpicPrep`: undefined (disabled by default)

### Project Structure Notes

**File locations (kebab-case naming):**
- `src/config/schema.ts` - Zod schemas
- `src/config/loader.ts` - Config loading logic

**Test locations:**
- `__tests__/config/schema.test.ts`
- `__tests__/config/loader.test.ts`
- `__tests__/fixtures/test-config.yaml`

**Alignment with unified project structure:**
- Follows feature-based organization from architecture.md
- Uses `@/` path alias for cross-module imports
- Maintains kebab-case file naming convention

### Testing Strategy

**For schema.test.ts:**
```typescript
import { describe, test, expect } from 'bun:test'
import { ErrorModeSchema, PipelineConfigSchema } from '@/config/schema'

describe('ErrorModeSchema', () => {
  test('accepts valid error modes', () => {
    expect(ErrorModeSchema.parse('abort')).toBe('abort')
    expect(ErrorModeSchema.parse('retry')).toBe('retry')
    expect(ErrorModeSchema.parse('skip')).toBe('skip')
  })

  test('rejects invalid error modes', () => {
    expect(() => ErrorModeSchema.parse('invalid')).toThrow()
  })
})

describe('PipelineConfigSchema', () => {
  test('accepts valid config', () => {
    const config = {
      epicNumber: 1,
      verbose: true,
      onError: 'abort',
    }
    const result = PipelineConfigSchema.safeParse(config)
    expect(result.success).toBe(true)
  })

  test('applies defaults for optional fields', () => {
    const config = { epicNumber: 1 }
    const result = PipelineConfigSchema.parse(config)
    expect(result.verbose).toBe(false)
    expect(result.onError).toBe('abort')
  })
})
```

**For loader.test.ts:**
```typescript
import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { loadConfig } from '@/config/loader'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

describe('loadConfig', () => {
  test('returns defaults when no path provided', () => {
    const config = loadConfig()
    expect(config.epicNumber).toBe(1)
    expect(config.verbose).toBe(false)
    expect(config.onError).toBe('abort')
  })

  test('throws CONFIG_INVALID for invalid config file', async () => {
    // Create test fixture with invalid config
    // Expect OrchestratorError with code CONFIG_INVALID
  })
})
```

### Verification Checklist

Before marking complete, verify:
1. [ ] `CONFIG_INVALID` added to ErrorCode in src/errors.ts
2. [ ] `bun run typecheck` passes with no errors
3. [ ] `bun test` passes all tests (existing + new)
4. [ ] `src/config/schema.ts` exports ErrorModeSchema, PipelineConfigSchema, StoryConfigSchema
5. [ ] `src/config/loader.ts` exports loadConfig function
6. [ ] Zod inferred types match existing PipelineConfig interface
7. [ ] No `as` type casting used anywhere
8. [ ] No `!` non-null assertions used
9. [ ] No barrel files created
10. [ ] All config loading uses log.debug for observability
11. [ ] Invalid config throws OrchestratorError with CONFIG_INVALID code

### References

- [Source: architecture.md#Project Structure]
- [Source: architecture.md#Configuration]
- [Source: epics.md#Story 1.3: Configuration Schema & Loader]
- [Source: prd.md#CLI Tool Requirements - Config Schema]
- [Source: project-context.md#TypeScript Rules]
- [Source: project-context.md#Error Handling Rules]
- [Source: 1-2-core-error-logging-infrastructure.md#Completion Notes]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A

### Completion Notes List

- Task 1: Added `CONFIG_INVALID` to ErrorCode union type in src/errors.ts. Updated error tests to include new code.
- Task 2: Created src/config/schema.ts with ErrorModeSchema, PipelineConfigSchema, and StoryConfigSchema using Zod. All types correctly inferred and aligned with existing PipelineConfig interface in types.ts.
- Task 3: Created src/config/loader.ts with loadConfig() async function. Uses Bun.file() API for reading, YAML.parse() for parsing, Zod safeParse for validation. Throws OrchestratorError with CONFIG_INVALID on failures. Uses log.debug() for observability.
- Task 4: Created __tests__/config/schema.test.ts with 15 tests covering ErrorModeSchema validation, PipelineConfigSchema validation including defaults and type checking, StoryConfigSchema, and type exports.
- Task 5: Created __tests__/config/loader.test.ts with 10 tests covering defaults, file loading, error handling for non-existent files, invalid schema, and malformed YAML. Created fixture files for testing.
- Task 6: All 49 tests pass. TypeScript typecheck passes. No `as` type casting used. No `!` non-null assertions used. No barrel files created.

### File List

**New files:**
- src/config/schema.ts
- src/config/loader.ts
- __tests__/config/schema.test.ts
- __tests__/config/loader.test.ts
- __tests__/fixtures/test-config.yaml
- __tests__/fixtures/invalid-config.yaml
- __tests__/fixtures/malformed-config.yaml

**Modified files:**
- src/errors.ts (added CONFIG_INVALID to ErrorCode)
- __tests__/errors.test.ts (added CONFIG_INVALID to test array, fixed test antipattern)
- src/types.ts (removed duplicate PipelineConfig - now imported from schema.ts)
- __tests__/types.test.ts (import PipelineConfig from @/config/schema)
- _bmad-output/planning-artifacts/project-context.md (added CONFIG_INVALID to error codes list)

### Change Log

- 2026-01-22: Implemented Story 1.3 - Configuration Schema & Loader. Added Zod schemas for PipelineConfig, StoryConfig, and ErrorMode. Created loadConfig() function with YAML/JSON parsing, Zod validation, and OrchestratorError handling. 25 new tests added (15 schema + 10 loader). All 49 project tests passing.
- 2026-01-22: Code Review Fixes (CR by Amelia/Dev Agent):
  - H1 FIXED: Removed duplicate PipelineConfig from types.ts - Zod-inferred type in schema.ts is now single source of truth
  - M2 FIXED: Added CONFIG_INVALID to project-context.md error codes list
  - M3 FIXED: Replaced expect(true).toBe(false) antipattern with proper error re-throw in loader.test.ts and errors.test.ts
  - M1 FIXED: Updated File List to include all modified files
  - All 49 tests passing after fixes

