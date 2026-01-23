# Story 9.2: Config File Reader

Status: done

## Story

As a **developer**,
I want **to read configuration from `bmad-orchestrator.config.json` in project root**,
So that **the orchestrator uses file-based configuration instead of CLI flags**.

## Acceptance Criteria

1. **Given** config schema from Story 9.1
   **When** `src/config/loader.ts` is updated
   **Then** `loadConfig()` reads from `bmad-orchestrator.config.json` in `process.cwd()`

2. **Given** `bmad-orchestrator.config.json` doesn't exist
   **When** `loadConfig()` is called
   **Then** returns default config (all defaults applied from `DEFAULT_CONFIG_FILE`)

3. **Given** `bmad-orchestrator.config.json` exists but contains invalid JSON
   **When** `loadConfig()` is called
   **Then** throws `OrchestratorError` with code `CONFIG_PARSE_ERROR`

4. **Given** `bmad-orchestrator.config.json` exists with valid JSON
   **When** `loadConfig()` is called
   **Then** merges with defaults (file values override defaults)

5. **Given** config file with missing fields
   **When** `loadConfig()` is called
   **Then** missing fields use default values from `DEFAULT_CONFIG_FILE`

6. **Given** verbose mode
   **When** `loadConfig()` is called
   **Then** `log.debug()` reports config source: "file" or "defaults"

7. **Given** verbose mode and config loaded
   **When** `loadConfig()` is called
   **Then** `log.debug()` shows final resolved config values

## Tasks / Subtasks

- [x] Task 1: Create new `loadConfigFile()` function in `src/config/loader.ts` (AC: 1-5)
  - [x] 1.1: Define constant `CONFIG_FILE_NAME = "bmad-orchestrator.config.json"`
  - [x] 1.2: Create `loadConfigFile(verbose?: boolean): Promise<ConfigFile>` function signature
  - [x] 1.3: Use `process.cwd()` to build config file path
  - [x] 1.4: Check if file exists using `Bun.file().exists()`
  - [x] 1.5: If file doesn't exist, return `DEFAULT_CONFIG_FILE` (AC: 2)
  - [x] 1.6: If file exists, read content with `Bun.file().text()`
  - [x] 1.7: Parse JSON using `JSON.parse()` wrapped in try-catch (AC: 3)
  - [x] 1.8: On parse error, throw `OrchestratorError` with code `CONFIG_PARSE_ERROR`
  - [x] 1.9: Use `parseConfigFile()` from `schema.ts` to validate and merge with defaults (AC: 4, 5)

- [x] Task 2: Add logging to `loadConfigFile()` (AC: 6, 7)
  - [x] 2.1: Import `log` from `@/logger`
  - [x] 2.2: Add `log.debug()` when using defaults: `"No config file found, using defaults"`
  - [x] 2.3: Add `log.debug()` when file found: `"Loading config from bmad-orchestrator.config.json"`
  - [x] 2.4: Add `log.debug()` showing final config values (epic, fromStory, verbose, onError, autoCommit, resume)

- [x] Task 3: Write comprehensive tests for `loadConfigFile()` (AC: 1-7)
  - [x] 3.1: Test returns defaults when config file doesn't exist
  - [x] 3.2: Test returns parsed config when valid file exists
  - [x] 3.3: Test throws `CONFIG_PARSE_ERROR` for invalid JSON
  - [x] 3.4: Test throws `CONFIG_INVALID` for valid JSON but invalid schema
  - [x] 3.5: Test partial config merges with defaults correctly
  - [x] 3.6: Test verbose logging calls (mock logger)
  - [x] 3.7: Test file path uses `process.cwd()`

## Dev Notes

### Previous Story Intelligence (9-1)

**From Story 9-1 Implementation:**
- `ConfigFileSchema` is already defined in `src/config/schema.ts`
- `parseConfigFile()` function exists and validates/merges with defaults
- `DEFAULT_CONFIG_FILE` constant is exported and ready to use
- `CONFIG_PARSE_ERROR` error code is already in `ErrorCode` type
- Test patterns established in `__tests__/config/schema.test.ts`

**Key Learnings from 9-1:**
- Use `safeParse()` for validation with result object
- Throw `OrchestratorError` with appropriate error codes
- Export both the schema and the parse function
- Test file follows pattern: `describe()` blocks per function

### Existing Code Analysis

**Current `src/config/loader.ts` State:**
```typescript
// Current loadConfig() is CLI-centric:
// - Takes optional configPath parameter
// - Uses PipelineConfigSchema (requires epicNumber)
// - Has DEFAULT_CONFIG for PipelineConfig

// New loadConfigFile() should:
// - Use ConfigFileSchema (epic is nullable)
// - No parameters except verbose
// - Always reads from bmad-orchestrator.config.json
// - Returns ConfigFile type
```

**Key Difference - No YAML needed:**
The current `loadConfig()` uses `YAML.parse()` because it was designed for generic config files. The new `loadConfigFile()` specifically handles JSON and should use `JSON.parse()` directly.

### Architecture Compliance

**From project-context.md - CRITICAL RULES:**
- NEVER use `as` type casting - use `parseConfigFile()` which returns validated type
- NEVER use non-null assertion - defaults are handled by Zod schema
- Use OrchestratorError with error codes (`CONFIG_PARSE_ERROR`, `CONFIG_INVALID`)
- Use the leveled logger, never console.log

**From architecture.md - Naming Patterns:**
- Functions: camelCase (`loadConfigFile`)
- Constants: SCREAMING_SNAKE_CASE (`CONFIG_FILE_NAME`)
- Use `@/` import aliases for cross-module imports

### Implementation Approach

**DO NOT modify existing `loadConfig()` function** - it's used by the CLI mode. Create a **new** `loadConfigFile()` function specifically for the JSON config file workflow.

**Function Signature:**
```typescript
export async function loadConfigFile(verbose = false): Promise<ConfigFile>
```

**Error Handling Strategy:**
1. File not found → Return defaults (not an error)
2. Invalid JSON → Throw `CONFIG_PARSE_ERROR`
3. Invalid schema → Throw `CONFIG_INVALID` (handled by `parseConfigFile()`)

**Logging Pattern:**
```typescript
log.debug("No config file found, using defaults", verbose);
// or
log.debug("Loading config from bmad-orchestrator.config.json", verbose);
log.debug(`Config: epic=${config.epic}, verbose=${config.verbose}, ...`, verbose);
```

### Project Structure Notes

**File Location:** `src/config/loader.ts` (extend existing file)
**Test Location:** `__tests__/config/loader.test.ts` (may need to create or extend)

**Imports needed in loader.ts:**
```typescript
import { log } from "@/logger";
import { OrchestratorError } from "@/errors";
import { parseConfigFile, DEFAULT_CONFIG_FILE, type ConfigFile } from "./schema";
```

### Library/Framework Requirements

**Bun File API:**
- `Bun.file(path)` - Create file reference
- `.exists()` - Check if file exists (returns Promise<boolean>)
- `.text()` - Read file as text (returns Promise<string>)

**JSON.parse:**
- Standard JavaScript, no library needed
- Throws `SyntaxError` on invalid JSON

### Testing Standards

**From project-context.md:**
- Place tests in `__tests__/` mirroring src structure
- Use Bun's built-in test runner (`bun test`)
- Test file naming: `loader.test.ts`

**Test Setup Pattern:**
```typescript
import { describe, expect, test, beforeEach, afterEach, mock } from "bun:test";
import { loadConfigFile } from "@/config/loader";
import { OrchestratorError } from "@/errors";
import { DEFAULT_CONFIG_FILE } from "@/config/schema";

// Use temp directory for test files
const TEST_DIR = "/tmp/bmad-orchestrator-test";
```

**Mocking process.cwd():**
```typescript
// Option 1: Use Bun's mock
const cwdMock = mock(() => TEST_DIR);
// Inject into function or use dependency injection

// Option 2: Parameterize the function
export async function loadConfigFile(
  verbose = false,
  cwd: () => string = process.cwd
): Promise<ConfigFile>
```

### References

- [Source: epics.md#Story-9.2] - Full acceptance criteria
- [Source: src/config/schema.ts] - ConfigFileSchema, parseConfigFile(), DEFAULT_CONFIG_FILE
- [Source: src/errors.ts] - CONFIG_PARSE_ERROR error code
- [Source: project-context.md#Error-Handling-Rules] - OrchestratorError usage pattern
- [Source: architecture.md#Logging-Patterns] - log.debug() usage

### Recent Git Intelligence

**Last 5 commits:**
1. `fdeb9f6` - docs(bmad): add Epic 9 (Config File Migration) planning artifacts
2. `30db577` - feat(config): add ConfigFileSchema and parseConfigFile for JSON config validation
3. `733f844` - docs: add changelog and SDK migration guide
4. `f61a38e` - docs(cli): add deprecation warnings and update documentation for SDK migration
5. `4fe08d1` - feat(pipeline): add SDK metrics accumulation and error context

**Patterns from recent commits:**
- Commit `30db577` established the ConfigFileSchema pattern we'll build on
- Test-first approach not strictly required but comprehensive tests expected
- Focus on extending existing modules rather than creating new ones

## Dev Agent Record

### Agent Model Used

claude-opus-4-5-20251101

### Debug Log References

N/A - No debug issues encountered.

### Completion Notes List

- Implemented `loadConfigFile()` function in `src/config/loader.ts`
- Added `CONFIG_FILE_NAME` constant ("bmad-orchestrator.config.json")
- Function reads from `process.cwd()/bmad-orchestrator.config.json`
- Returns `DEFAULT_CONFIG_FILE` when file doesn't exist (AC: 2)
- Throws `CONFIG_PARSE_ERROR` for invalid JSON (AC: 3)
- Uses `parseConfigFile()` for schema validation and default merging (AC: 4, 5)
- Logs config source and final values in verbose mode (AC: 6, 7)
- Added injectable `cwd` parameter for testability
- 13 new tests covering all acceptance criteria

### Code Review Fixes Applied

**Review Date:** 2026-01-23
**Reviewer:** Amelia (Dev Agent - Code Review)

**Issues Fixed:**
- [H1] Added test verifying `process.cwd()` is called by default when `cwd` parameter not provided
- [M1] Changed path construction from string template to `path.join()` for proper path handling
- [M2] Fixed incorrect AC reference in test describe block ("AC: 4" removed from invalid schema tests)
- [L3] Added test case verifying `fromStory` string value parses correctly

**Tests Added:**
- "defaults to process.cwd when cwd parameter not provided" - verifies default behavior
- "parses fromStory string value correctly" - verifies string field handling

**Total Tests:** 25 (was 23, added 2)

### File List

- `src/config/loader.ts` (modified)
- `__tests__/config/loader.test.ts` (modified)
