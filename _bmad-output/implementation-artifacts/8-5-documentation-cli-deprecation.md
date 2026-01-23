# Story 8.5: Documentation & CLI Deprecation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **developer**,
I want **updated documentation and a deprecation path for CLI mode**,
So that **the team can transition to SDK confidently**.

## Acceptance Criteria

1. **Given** full pipeline integration from Story 8.4 **When** viewing README.md **Then** README.md documents SDK mode and `BMAD_USE_SDK` flag

2. **Given** SDK migration completed **When** viewing CHANGELOG.md **Then** CHANGELOG.md documents the migration

3. **Given** need for detailed migration guidance **When** viewing docs folder **Then** `docs/sdk-migration.md` explains differences between CLI and SDK modes

4. **Given** CLI mode source files **When** reading code comments **Then** CLI mode is marked as deprecated in code comments

5. **Given** running orchestrator in CLI mode **When** pipeline starts **Then** deprecation warning is logged when CLI mode is used

6. **Given** CLI mode active **When** warning is logged **Then** `log.warn()` suggests using SDK mode when CLI is active

7. **Given** documentation complete **When** reading docs **Then** future version (documented) will remove CLI mode entirely

## Tasks / Subtasks

- [x] Task 1: Update README.md with SDK documentation (AC: #1)
  - [x] Replace boilerplate content with proper project description
  - [x] Add "Features" section listing key capabilities
  - [x] Add "Installation" section with `bun install` instructions
  - [x] Add "Usage" section with CLI commands and examples:
    - Basic: `bmad run --epic 1`
    - Verbose: `bmad run --epic 1 --verbose`
    - Resume: `bmad run --epic 1 --resume`
    - From story: `bmad run --epic 1 --from-story 1-3`
  - [x] Add "SDK Mode" section explaining `BMAD_USE_SDK=true`:
    - Benefits: streaming visibility, metrics, cost tracking
    - How to enable: `export BMAD_USE_SDK=true`
    - Verify: `bmad run --epic 1 --verbose` shows SDK messages
  - [x] Add "Configuration" section mentioning sprint-status.yaml location
  - [x] Add "Development" section with dev commands (test, typecheck, build)

- [x] Task 2: Create CHANGELOG.md documenting SDK migration (AC: #2)
  - [x] Create `CHANGELOG.md` in project root
  - [x] Follow Keep a Changelog format (https://keepachangelog.com)
  - [x] Add [Unreleased] section with SDK migration changes:
    - Added: Claude Agent SDK integration
    - Added: Streaming message visibility
    - Added: Cost and token tracking
    - Added: Session ID tracking
    - Changed: Default execution mode is still CLI (for stability)
    - Deprecated: CLI mode (will be removed in v2.0.0)
  - [x] Add [0.1.0] section with initial release features:
    - Pipeline orchestration (create-story, dev-story, code-review)
    - Sprint status management
    - Progress persistence and resume
    - Auto-commit per story
    - Process cleanup (no zombie processes)

- [x] Task 3: Create docs/sdk-migration.md with detailed guidance (AC: #3)
  - [x] Create `docs/` directory if doesn't exist
  - [x] Create `docs/sdk-migration.md` with sections:
    - Overview: Why SDK migration happened
    - Key Differences table: CLI vs SDK mode
    - Benefits of SDK Mode: streaming, metrics, error context
    - How to Enable SDK Mode: environment variable
    - Verifying SDK Mode: verbose output indicators
    - Troubleshooting: common issues and solutions
    - Migration Timeline: CLI deprecation schedule
    - Session ID Tracking: current limitations
  - [x] Include code examples showing SDK-specific features
  - [x] Document metrics output format

- [x] Task 4: Add deprecation comments to CLI-related code (AC: #4)
  - [x] Add JSDoc `@deprecated` tag to `src/executor/cli-executor.ts`:
    - Module-level comment explaining deprecation
    - Reference to SDK executor as replacement
    - Version when removal planned (v2.0.0)
  - [x] Add `@deprecated` tag to `executeClaudeCode()` in `src/executor/claude.ts`
  - [x] Add deprecation note to `src/executor/factory.ts` in CLI branch
  - [x] Verify TSDoc comments follow project conventions

- [x] Task 5: Add runtime deprecation warning for CLI mode (AC: #5, #6)
  - [x] In `src/executor/factory.ts`:
    - Check if `BMAD_USE_SDK` is not set or false
    - Log deprecation warning using `log.warn()`
    - Warning message: "CLI mode is deprecated and will be removed in v2.0.0. Set BMAD_USE_SDK=true for SDK mode."
  - [x] Warning should only log once per pipeline execution (use flag)
  - [x] Add test verifying warning is logged in CLI mode
  - [x] Add test verifying warning is NOT logged in SDK mode

- [x] Task 6: Document removal timeline (AC: #7)
  - [x] In README.md SDK section, add deprecation notice
  - [x] In docs/sdk-migration.md, add timeline:
    - v1.x: CLI mode deprecated, SDK available
    - v2.0.0: CLI mode removed, SDK only
  - [x] In CHANGELOG.md, mention removal plan in deprecation note

- [x] Task 7: Create unit tests for deprecation warning (All ACs)
  - [x] Create or update `__tests__/executor/factory.test.ts`:
    - Test: deprecation warning logged when BMAD_USE_SDK is unset
    - Test: deprecation warning logged when BMAD_USE_SDK=false
    - Test: no deprecation warning when BMAD_USE_SDK=true
    - Test: warning only logged once per factory instantiation
  - [x] Verify all existing tests still pass

- [x] Task 8: Final verification (All ACs)
  - [x] Run `bun run typecheck` - must pass
  - [x] Run `bun test` - all tests must pass (826 passing)
  - [x] Verify README.md is comprehensive and accurate
  - [x] Verify CHANGELOG.md follows standard format
  - [x] Verify docs/sdk-migration.md is complete
  - [x] Verify deprecation comments are in all CLI-related files
  - [x] Manual test: Run CLI mode, verify deprecation warning appears
  - [x] Manual test: Run SDK mode, verify no deprecation warning
  - [x] Verify no `as` type casting used
  - [x] Verify no `!` non-null assertions used

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const mode = process.env.BMAD_USE_SDK as string

// GOOD - Use type guards
const sdkEnabled = process.env.BMAD_USE_SDK === 'true'
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const value = process.env.SOMETHING!

// GOOD
const value = process.env.SOMETHING ?? 'default'
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'

// BAD
import { log } from '../logger'
```

5. **Always use the leveled logger:**
```typescript
log.warn('CLI mode is deprecated. Set BMAD_USE_SDK=true for SDK mode.')
```

### Current State Analysis

**README.md (current):**
- Contains only boilerplate from `bun init`
- No documentation of actual functionality
- Needs complete rewrite

**CHANGELOG.md:**
- Does not exist
- Must be created following Keep a Changelog format

**docs/ folder:**
- Does not exist
- Must be created with sdk-migration.md

**CLI Mode Files to Deprecate:**
- `src/executor/cli-executor.ts` - Main CLI execution logic
- `src/executor/claude.ts` - Bun.spawn wrapper for Claude Code
- `src/executor/factory.ts` - Already has CLI/SDK branching logic

### README.md Target Structure

```markdown
# bmad-orchestrator

Automated BMAD workflow pipeline orchestrator using Claude Code.

## Features

- Automated story creation, development, and code review
- Sprint status tracking via YAML
- Progress persistence with resume capability
- Auto-commit after story completion
- SDK mode with streaming visibility and cost tracking

## Installation

\`\`\`bash
bun install
\`\`\`

## Usage

### Basic Usage

\`\`\`bash
bmad run --epic 1
\`\`\`

### Options

| Flag | Description |
|------|-------------|
| `-e, --epic <n>` | Epic number to process (required) |
| `-v, --verbose` | Enable verbose debug output |
| `--on-error <mode>` | Error handling: abort, retry, skip |
| `-r, --resume` | Auto-resume from previous progress |
| `--no-commit` | Disable auto-commit |
| `-f, --from-story <key>` | Start from specific story |

### SDK Mode (Recommended)

Enable SDK mode for enhanced features:

\`\`\`bash
export BMAD_USE_SDK=true
bmad run --epic 1 --verbose
\`\`\`

SDK mode provides:
- Real-time streaming messages
- Token and cost tracking
- Session ID tracking
- Detailed error context

> **Note:** CLI mode is deprecated and will be removed in v2.0.0

## Development

\`\`\`bash
bun test          # Run tests
bun run typecheck # Type check
bun run dev run --epic 1  # Run directly
\`\`\`

## License

MIT
```

### CHANGELOG.md Target Structure

```markdown
# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Claude Agent SDK integration with streaming support
- Real-time message visibility in SDK mode
- Token and cost tracking per phase and pipeline
- Session ID tracking for observability
- Detailed error context with SDK error information

### Changed
- Default execution mode remains CLI for stability during transition

### Deprecated
- CLI mode is deprecated and will be removed in v2.0.0
- Use `BMAD_USE_SDK=true` to enable SDK mode

## [0.1.0] - 2026-01-22

### Added
- Initial release
- Pipeline orchestration (create-story, dev-story, code-review phases)
- Sprint status management via YAML
- Progress persistence and resume capability
- Lock file for concurrent run prevention
- Auto-commit per story completion
- Process cleanup (no zombie processes)
- CLI with `run` command and options
- Typed error handling with OrchestratorError
- Leveled logging (info, warn, error, debug)
```

### docs/sdk-migration.md Target Structure

```markdown
# SDK Migration Guide

## Overview

bmad-orchestrator has migrated from CLI-based Claude Code invocation to the
Claude Agent SDK for improved observability and control.

## Key Differences

| Feature | CLI Mode | SDK Mode |
|---------|----------|----------|
| Execution | Bun.spawn + stdout | SDK query() |
| Streaming | stdout pipe | Native messages |
| Cost Tracking | None | Per-query metrics |
| Session Tracking | None | Session IDs |
| Error Context | Exit code only | Detailed errors |
| Status | Deprecated | Recommended |

## Benefits of SDK Mode

1. **Real-time Streaming:** See Claude's thinking process
2. **Cost Tracking:** Monitor token usage and costs
3. **Session IDs:** Track executions for debugging
4. **Error Context:** Detailed error information
5. **Tool Visibility:** See tool calls as they happen

## How to Enable SDK Mode

\`\`\`bash
# Enable for current session
export BMAD_USE_SDK=true

# Or set in .env file
BMAD_USE_SDK=true

# Run with verbose to see streaming
bmad run --epic 1 --verbose
\`\`\`

## Verifying SDK Mode

In verbose output, look for:
- `[DEBUG] SDK: message type: ...`
- `SDK Summary - $X.XXXX total cost`
- Session IDs in phase output

## Troubleshooting

### SDK Not Working
- Verify `BMAD_USE_SDK=true` is set
- Check for typos in environment variable

### No Streaming Output
- Add `--verbose` flag
- Check logger configuration

### Missing Metrics
- Only available in SDK mode
- Check PipelineResult.metrics

## Migration Timeline

| Version | Status |
|---------|--------|
| v1.x | CLI deprecated, SDK available |
| v2.0.0 | CLI removed, SDK only |

## Session ID Tracking

The SDK provides session IDs per query. Due to SDK limitations,
session continuity between phases is not yet supported.

Current behavior:
- Each phase gets a new session ID
- Session IDs tracked in metrics for observability
- Future SDK versions may support session continuation
```

### Deprecation Comment Pattern

```typescript
/**
 * CLI Executor - Executes Claude Code via Bun.spawn
 *
 * @deprecated CLI mode is deprecated and will be removed in v2.0.0.
 * Use SDK executor (BMAD_USE_SDK=true) instead for enhanced features:
 * - Real-time streaming
 * - Cost tracking
 * - Session IDs
 * - Detailed error context
 *
 * @see src/executor/sdk-executor.ts for the replacement
 */
```

### Runtime Warning Implementation

```typescript
// src/executor/factory.ts

let cliDeprecationWarningShown = false;

export function createExecutor(options: ExecutorOptions): Executor {
  const useSDK = process.env.BMAD_USE_SDK === 'true' || options.forceSDKMode;

  if (!useSDK && !cliDeprecationWarningShown) {
    log.warn(
      'CLI mode is deprecated and will be removed in v2.0.0. ' +
      'Set BMAD_USE_SDK=true for SDK mode with streaming, metrics, and better error handling.'
    );
    cliDeprecationWarningShown = true;
  }

  return useSDK
    ? createSDKExecutor(options)
    : createCLIExecutor(options);
}

// Export for testing
export function resetDeprecationWarning(): void {
  cliDeprecationWarningShown = false;
}
```

### Test Pattern for Deprecation Warning

```typescript
// __tests__/executor/factory.test.ts

import { describe, expect, test, beforeEach, mock } from "bun:test";
import { createExecutor, resetDeprecationWarning } from "@/executor/factory";
import * as logger from "@/logger";

describe("createExecutor deprecation warning", () => {
  beforeEach(() => {
    resetDeprecationWarning();
    delete process.env.BMAD_USE_SDK;
  });

  test("logs deprecation warning in CLI mode", () => {
    const warnSpy = mock(() => {});
    logger.log.warn = warnSpy;

    createExecutor({ verbose: false });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain("deprecated");
  });

  test("does not log warning in SDK mode", () => {
    const warnSpy = mock(() => {});
    logger.log.warn = warnSpy;
    process.env.BMAD_USE_SDK = "true";

    createExecutor({ verbose: false });

    expect(warnSpy).not.toHaveBeenCalled();
  });

  test("logs warning only once", () => {
    const warnSpy = mock(() => {});
    logger.log.warn = warnSpy;

    createExecutor({ verbose: false });
    createExecutor({ verbose: false });
    createExecutor({ verbose: false });

    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
```

### Previous Story Intelligence (8.4)

From Story 8.4 implementation learnings:

- **Metrics accumulator pattern** - Clean separation of metrics collection
- **SDK/CLI parity maintained** - Both modes produce same results
- **818 tests passing** - Keep this green
- **Error context enriched** - `extractSDKErrorContext()` helper exists
- **Session ID tracking** - Documented as SDK limitation (no cross-phase continuity)

Key insights:
- Factory pattern already has CLI/SDK branching - perfect for deprecation warning
- Logger infrastructure ready for deprecation warnings
- Test patterns established for executor tests

### Git Intelligence

Recent commits show:
- `feat(pipeline): add SDK metrics accumulation and error context` (Story 8.4)
- `feat(pipeline): migrate code-review phase to use executor factory` (Story 8.3)
- `refactor(cli): rename bmad- prefixed commands to simpler names`
- All pipeline phases now use executor factory pattern

### Project Structure Notes

- Files follow kebab-case: `sdk-migration.md`
- Cross-module imports use `@/` alias
- Tests mirror src structure in `__tests__/`
- Documentation in `docs/` folder (to be created)

### Verification Checklist

Before marking complete, verify:

1. [ ] README.md rewritten with complete documentation
2. [ ] CHANGELOG.md created following Keep a Changelog format
3. [ ] `docs/` directory created
4. [ ] `docs/sdk-migration.md` created with full guidance
5. [ ] `@deprecated` JSDoc comments added to:
   - [ ] `src/executor/cli-executor.ts`
   - [ ] `src/executor/claude.ts` (executeClaudeCode)
   - [ ] `src/executor/factory.ts` (CLI branch)
6. [ ] Runtime deprecation warning implemented in factory.ts
7. [ ] Warning only logs once per pipeline
8. [ ] Tests for deprecation warning added
9. [ ] All existing tests still pass
10. [ ] `bun run typecheck` passes with no errors
11. [ ] Manual verification: CLI mode shows deprecation warning
12. [ ] Manual verification: SDK mode shows no warning
13. [ ] No `as` type casting used
14. [ ] No `!` non-null assertions used
15. [ ] All imports use `@/` path alias for cross-module

### References

- [Source: epics.md#Story 8.5: Documentation & CLI Deprecation]
- [Source: architecture.md#CLI Interface]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: 8-4-full-pipeline-integration-with-sdk.md - previous story patterns]
- [Source: src/executor/factory.ts - CLI/SDK branching logic]
- [Source: src/executor/cli-executor.ts - CLI implementation to deprecate]
- [Source: src/executor/claude.ts - Bun.spawn wrapper to deprecate]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Factory tests: 35 tests passing (7 new deprecation warning tests)
- Full suite: 826 tests passing (up from 818)
- Typecheck: Clean, no errors

### Completion Notes List

- Task 1: README.md completely rewritten with Features, Installation, Usage, SDK Mode, Configuration, Development sections
- Task 2: CHANGELOG.md created following Keep a Changelog format with [Unreleased] and [0.1.0] sections
- Task 3: Created `docs/` directory and `docs/sdk-migration.md` with comprehensive migration guide including troubleshooting
- Task 4: Added `@deprecated` JSDoc tags to cli-executor.ts (module + function), claude.ts (executeClaudeCode), factory.ts (CLI branch)
- Task 5: Implemented runtime deprecation warning with `cliDeprecationWarningShown` flag for once-per-process behavior
- Task 6: Removal timeline documented in README.md, CHANGELOG.md, and docs/sdk-migration.md (v1.x deprecated, v2.0.0 removal)
- Task 7: Added 7 new tests for deprecation warning covering all scenarios
- Task 8: All verifications passed - typecheck clean, 826 tests pass, no `as` casting, no `!` assertions

### File List

**New Files:**
- `CHANGELOG.md` - Project changelog following Keep a Changelog format
- `docs/sdk-migration.md` - Comprehensive SDK migration guide

**Modified Files:**
- `README.md` - Complete rewrite with SDK documentation
- `src/executor/factory.ts` - Added deprecation warning and resetDeprecationWarning export
- `src/executor/cli-executor.ts` - Added @deprecated JSDoc comments
- `src/executor/claude.ts` - Added @deprecated JSDoc to executeClaudeCode
- `__tests__/executor/factory.test.ts` - Added 7 deprecation warning tests
- `_bmad-output/implementation-artifacts/sprint-status.yaml` - Status updated to in-progress→done
- `_bmad-output/implementation-artifacts/8-5-documentation-cli-deprecation.md` - Story file updated

### Code Review Fixes (2026-01-23)

**Issues Fixed:**
1. [M1] CHANGELOG.md - Added version comparison links at end of file per Keep a Changelog format
2. [L1] README.md - Added Prerequisites section documenting Bun, Claude Code CLI, and API key requirements

**Reviewer:** Claude Opus 4.5
