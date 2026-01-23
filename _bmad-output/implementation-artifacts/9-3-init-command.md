# Story 9.3: Init Command

Status: done

## Story

As a **developer**,
I want **a command `bmad-orchestrator init` that creates a config file with defaults**,
So that **users can easily create and customize their configuration**.

## Acceptance Criteria

1. **Given** the CLI infrastructure from Epic 2
   **When** running `bmad-orchestrator init`
   **Then** creates `bmad-orchestrator.config.json` in current directory

2. **Given** config schema from Story 9.1
   **When** `init` command creates the file
   **Then** file contains all fields with their default values, formatted with 2-space indentation

3. **Given** `bmad-orchestrator.config.json` already exists
   **When** running `bmad-orchestrator init`
   **Then** prompts user for confirmation before overwriting

4. **Given** successful file creation
   **When** `init` command completes
   **Then** `log.info()` reports "Created bmad-orchestrator.config.json"

5. **Given** successful file creation
   **When** `init` command completes
   **Then** `log.info()` shows absolute path to created file

6. **Given** successful execution
   **When** `init` command completes
   **Then** command exits with code 0

7. **Given** user confirms NOT to overwrite existing file
   **When** `init` command exits
   **Then** file is NOT modified and exit code is 0

## Tasks / Subtasks

- [x] Task 1: Add `init` command to CLI (AC: 1, 6)
  - [x] 1.1: Add new `init` command to `src/cli.ts` using Commander
  - [x] 1.2: Command should have no required options
  - [x] 1.3: Add optional `--force` flag to skip confirmation prompt

- [x] Task 2: Create `initConfig()` function in `src/config/init.ts` (AC: 1, 2, 4, 5, 6)
  - [x] 2.1: Create new file `src/config/init.ts`
  - [x] 2.2: Import `DEFAULT_CONFIG_FILE` from `./schema`
  - [x] 2.3: Import `CONFIG_FILE_NAME` from `./loader`
  - [x] 2.4: Create `initConfig(options: InitOptions): Promise<InitResult>` function
  - [x] 2.5: Build config path using `process.cwd()` and `CONFIG_FILE_NAME`
  - [x] 2.6: Generate JSON content using `JSON.stringify(DEFAULT_CONFIG_FILE, null, 2)`
  - [x] 2.7: Write file using `Bun.write()` to create the config file
  - [x] 2.8: Return result object with `{ created: true, path: absolutePath }`
  - [x] 2.9: Add `log.info("Created bmad-orchestrator.config.json")` on success
  - [x] 2.10: Add `log.info()` showing absolute path to file

- [x] Task 3: Add file existence check and confirmation prompt (AC: 3, 7)
  - [x] 3.1: Check if file exists using `Bun.file().exists()`
  - [x] 3.2: If file exists and `--force` not provided, prompt for confirmation
  - [x] 3.3: Use readline or similar for interactive prompt: "File already exists. Overwrite? (y/N)"
  - [x] 3.4: If user responds "n" or presses Enter, return `{ created: false, path, skipped: true }`
  - [x] 3.5: If user responds "y", proceed with overwrite
  - [x] 3.6: If `--force` flag provided, skip prompt and overwrite directly

- [x] Task 4: Wire up CLI command to `initConfig()` (AC: 1-7)
  - [x] 4.1: Import `initConfig` in `src/cli.ts`
  - [x] 4.2: Call `initConfig()` from init command action handler
  - [x] 4.3: Pass `force` option from CLI to function
  - [x] 4.4: Handle result and log appropriate messages
  - [x] 4.5: Exit with code 0 on success or user-cancelled overwrite

- [x] Task 5: Write tests for init command (AC: 1-7)
  - [x] 5.1: Create `__tests__/config/init.test.ts`
  - [x] 5.2: Test creates file with correct content when none exists
  - [x] 5.3: Test file contains all default values with 2-space indentation
  - [x] 5.4: Test prompts for confirmation when file exists (without --force)
  - [x] 5.5: Test overwrites without prompt when --force flag provided
  - [x] 5.6: Test returns skipped result when user declines overwrite
  - [x] 5.7: Test logs correct messages on success
  - [x] 5.8: Test uses absolute path in log output

## Dev Notes

### Previous Story Intelligence (9-2)

**From Story 9-2 Implementation:**
- `CONFIG_FILE_NAME = "bmad-orchestrator.config.json"` is already exported from `src/config/loader.ts`
- `DEFAULT_CONFIG_FILE` is exported from `src/config/schema.ts` with all default values
- `loadConfigFile()` pattern shows how to use `Bun.file().exists()` and file operations
- Injectable `cwd` parameter pattern established for testability

**Key Learnings from 9-2:**
- Use `path.join(cwd(), CONFIG_FILE_NAME)` for proper path construction
- `Bun.file(path).exists()` returns `Promise<boolean>`
- `JSON.stringify(obj, null, 2)` for formatted output
- Add injectable parameters for testability (`cwd`, etc.)

### Existing Code Analysis

**Current CLI (`src/cli.ts`):**
```typescript
// Has one command: "run"
// Uses Commander.js pattern with .command(), .description(), .option(), .action()
// Pattern for adding new command is clear

program
  .command("init")
  .description("Create bmad-orchestrator.config.json with default values")
  .option("-f, --force", "Overwrite existing file without prompting")
  .action(async (options) => { /* ... */ });
```

**DEFAULT_CONFIG_FILE values (from schema.ts):**
```json
{
  "epic": null,
  "fromStory": null,
  "verbose": false,
  "onError": "abort",
  "autoCommit": true,
  "resume": false
}
```

### Architecture Compliance

**From project-context.md - CRITICAL RULES:**
- NEVER use `as` type casting - use proper typing
- NEVER use non-null assertion - use nullish coalescing
- Use OrchestratorError with error codes when errors occur
- Use the leveled logger, never console.log
- NEVER create barrel files (index.ts)

**From architecture.md - Naming Patterns:**
- Files: kebab-case (`init.ts`)
- Functions: camelCase (`initConfig`)
- Types: PascalCase (`InitOptions`, `InitResult`)
- Constants: SCREAMING_SNAKE_CASE (already have `CONFIG_FILE_NAME`)

**Import Pattern:**
```typescript
// Good
import { CONFIG_FILE_NAME } from "@/config/loader";
import { DEFAULT_CONFIG_FILE } from "@/config/schema";
import { log } from "@/logger";
```

### Implementation Approach

**New File: `src/config/init.ts`**
```typescript
import path from "node:path";
import { createInterface } from "node:readline";
import { log } from "@/logger";
import { DEFAULT_CONFIG_FILE } from "./schema";
import { CONFIG_FILE_NAME } from "./loader";

export interface InitOptions {
  force?: boolean;
  cwd?: () => string;
}

export interface InitResult {
  created: boolean;
  path: string;
  skipped?: boolean;
}

export async function initConfig(options: InitOptions = {}): Promise<InitResult> {
  const cwd = options.cwd ?? process.cwd;
  const configPath = path.join(cwd(), CONFIG_FILE_NAME);
  // ...
}
```

**User Confirmation Pattern:**
```typescript
async function confirmOverwrite(): Promise<boolean> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question("File already exists. Overwrite? (y/N) ", (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "y");
    });
  });
}
```

**Writing Config File:**
```typescript
const content = JSON.stringify(DEFAULT_CONFIG_FILE, null, 2);
await Bun.write(configPath, content);
```

### Project Structure Notes

**New Files:**
- `src/config/init.ts` - Init command logic
- `__tests__/config/init.test.ts` - Tests for init functionality

**Modified Files:**
- `src/cli.ts` - Add `init` command

### Testing Standards

**From project-context.md:**
- Tests in `__tests__/config/init.test.ts`
- Use Bun's built-in test runner
- Mock filesystem operations for isolation

**Test Setup Pattern:**
```typescript
import { describe, expect, test, beforeEach, afterEach, mock } from "bun:test";
import { initConfig } from "@/config/init";
import { DEFAULT_CONFIG_FILE } from "@/config/schema";
import { CONFIG_FILE_NAME } from "@/config/loader";
import fs from "node:fs";
import path from "node:path";

const TEST_DIR = "/tmp/bmad-orchestrator-init-test";
```

**Mocking stdin for confirmation:**
```typescript
// For testing confirmation prompt, may need to:
// 1. Mock readline createInterface
// 2. Or use force flag in tests to skip prompts
// 3. Or inject confirmation function as dependency
```

### References

- [Source: epics.md#Story-9.3] - Full acceptance criteria
- [Source: src/config/schema.ts#DEFAULT_CONFIG_FILE] - Default values to write
- [Source: src/config/loader.ts#CONFIG_FILE_NAME] - Config file name constant
- [Source: src/cli.ts] - CLI command pattern
- [Source: project-context.md] - Critical implementation rules

### Git Intelligence

**Last 5 commits:**
1. `8aec599` - feat(config): add loadConfigFile to read JSON config from cwd
2. `fdeb9f6` - docs(bmad): add Epic 9 (Config File Migration) planning artifacts
3. `30db577` - feat(config): add ConfigFileSchema and parseConfigFile for JSON config validation
4. `733f844` - docs: add changelog and SDK migration guide
5. `f61a38e` - docs(cli): add deprecation warnings and update documentation for SDK migration

**Patterns from recent commits:**
- Commit `8aec599` shows the file operation patterns (exists, read, write)
- Config-related code lives in `src/config/`
- Tests follow existing patterns in `__tests__/config/`

### File Content Reference

**Expected output in bmad-orchestrator.config.json:**
```json
{
  "epic": null,
  "fromStory": null,
  "verbose": false,
  "onError": "abort",
  "autoCommit": true,
  "resume": false
}
```

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Full test suite: 876 pass, 0 fail (2 new tests added during review)
- TypeScript typecheck: passed
- Lint: passed for all story files
- Manual verification of `bmad-orchestrator init` command: works as expected

### Completion Notes List

- Created `src/config/init.ts` with `initConfig()` function following existing patterns from loader.ts
- Added injectable `confirmOverwrite` parameter for testing confirmation prompts without stdin mocking
- Added `init` command to CLI with `-f, --force` option
- Created comprehensive tests in `__tests__/config/init.test.ts` covering all acceptance criteria
- All 7 ACs verified:
  - AC1: Creates file in current directory ✓
  - AC2: File contains all defaults with 2-space indentation ✓
  - AC3: Prompts for confirmation when file exists ✓
  - AC4: Logs "Created bmad-orchestrator.config.json" ✓
  - AC5: Logs absolute path ✓
  - AC6: Exits with code 0 ✓
  - AC7: Does not modify file when user declines ✓

### File List

**New files:**
- `src/config/init.ts`
- `__tests__/config/init.test.ts`

**Modified files:**
- `src/cli.ts`

### Change Log

- 2026-01-23: Implemented init command (Story 9.3)
- 2026-01-23: Code Review fixes applied:
  - Fixed: Removed unused type imports from test file (lint error)
  - Added: Test to verify confirmOverwrite NOT called when force=true (AC3 completeness)
  - Added: Trailing newline to generated JSON file (standard convention)
  - Added: Error handling with OrchestratorError for Bun.write failures
  - Added: Test for FILE_WRITE_ERROR scenario
  - Improved: CLI error handling wraps unexpected errors
