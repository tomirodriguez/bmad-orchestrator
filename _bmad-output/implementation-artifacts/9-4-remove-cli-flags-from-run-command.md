# Story 9.4: Remove CLI Flags from Run Command

Status: done

## Story

As a **developer**,
I want **the `run` command to read all options from config file instead of CLI flags**,
So that **the CLI is simplified and configuration is centralized**.

## Acceptance Criteria

1. **Given** config reader from Story 9.2
   **When** `src/cli.ts` is updated
   **Then** `run` command has NO flags (previously: `--epic`, `--verbose`, `--on-error`, `--resume`, `--no-commit`, `--from-story`)

2. **Given** the `run` command is executed
   **When** `loadConfigFile()` is called
   **Then** all options come from the config file

3. **Given** successful config loading
   **When** `runPipeline()` is called
   **Then** receives options from config instead of CLI args

4. **Given** a config file exists
   **When** pipeline starts
   **Then** `log.info()` shows "Using config from bmad-orchestrator.config.json"

5. **Given** no config file exists
   **When** pipeline starts
   **Then** `log.info()` shows "Using default config"

6. **Given** user runs `bmad-orchestrator run --help`
   **When** help is displayed
   **Then** explains that options come from config file

## Tasks / Subtasks

- [x] Task 1: Remove CLI flags from `run` command (AC: 1)
  - [x] 1.1: Remove `-e, --epic <number>` option and `requiredOption` call
  - [x] 1.2: Remove `-v, --verbose` option
  - [x] 1.3: Remove `--on-error <mode>` option and validation
  - [x] 1.4: Remove `-r, --resume` option
  - [x] 1.5: Remove `--no-commit` option
  - [x] 1.6: Remove `-f, --from-story <key>` option
  - [x] 1.7: Remove `RunOptions` interface (no longer needed)
  - [x] 1.8: Remove `validateEpicNumber()` function (validation done in pipeline)

- [x] Task 2: Integrate `loadConfigFile()` into `run` command (AC: 2, 4, 5)
  - [x] 2.1: Import `loadConfigFile` from `@/config/loader`
  - [x] 2.2: Call `loadConfigFile(verbose)` at start of action handler
  - [x] 2.3: Note: `loadConfigFile` already logs debug messages about config source
  - [x] 2.4: Add `log.info()` showing config source AFTER loading (file vs defaults)
  - [x] 2.5: Determine config source by checking if file exists before calling loadConfigFile

- [x] Task 3: Map config values to `runPipeline()` parameters (AC: 3)
  - [x] 3.1: Map `config.epic` → `epicNumber` parameter (handle null for all-epics mode - Story 9.5)
  - [x] 3.2: Map `config.verbose` → `options.verbose`
  - [x] 3.3: Map `config.onError` → `options.onError`
  - [x] 3.4: Map `config.resume` → `options.resume`
  - [x] 3.5: Map `config.autoCommit` → `options.noCommit` (INVERTED: autoCommit=true means noCommit=false)
  - [x] 3.6: Map `config.fromStory` → `options.fromStory` (handle null → undefined)

- [x] Task 4: Handle `epic: null` case (AC: 3)
  - [x] 4.1: When `config.epic` is `null`, log warning that all-epics mode not yet implemented
  - [x] 4.2: For now, throw OrchestratorError with code 'CONFIG_INVALID' if epic is null
  - [x] 4.3: Add comment noting Story 9.5 will implement proper all-epics mode

- [x] Task 5: Update `--help` output (AC: 6)
  - [x] 5.1: Update `run` command description to mention config file
  - [x] 5.2: Add epilog or description explaining: "Options are read from bmad-orchestrator.config.json. Run 'init' to create a config file."

- [x] Task 6: Update tests (AC: 1-6)
  - [x] 6.1: Update CLI tests to verify run command has no options
  - [x] 6.2: Add test that verifies loadConfigFile is called
  - [x] 6.3: Add test that verifies correct log messages for config source
  - [x] 6.4: Add test that verifies runPipeline receives correct options from config
  - [x] 6.5: Add test that verifies error when epic is null (until 9.5 implements all-epics)

## Dev Notes

### Previous Story Intelligence (9-3)

**From Story 9-3 Implementation:**
- `initConfig()` creates config file with `DEFAULT_CONFIG_FILE` values
- File creation uses `Bun.write()` with `JSON.stringify(obj, null, 2)` plus trailing newline
- `CONFIG_FILE_NAME = "bmad-orchestrator.config.json"` exported from loader
- CLI command pattern established: `.command()`, `.description()`, `.action()`

**Key Learnings from 9-3:**
- Use injectable `cwd` parameter pattern for testability
- Error handling wraps all errors in OrchestratorError
- Confirmation prompts can be injected for testing

### Existing Code Analysis

**Current `src/cli.ts` Run Command (TO BE REMOVED):**
```typescript
// Current flags to REMOVE:
.requiredOption("-e, --epic <number>", "Epic number to process")
.option("-v, --verbose", "Enable verbose debug output", false)
.option("--on-error <mode>", "Error handling mode (abort, retry, skip)", ...)
.option("-r, --resume", "Auto-resume from previous progress without prompting", false)
.option("--no-commit", "Disable auto-commit after story completion", false)
.option("-f, --from-story <key>", "Start from specific story (e.g., 1-3 or 1-3-setup)")
```

**ConfigFile Schema (from schema.ts):**
```typescript
export const ConfigFileSchema = z.object({
  epic: z.number().int().positive().nullable().default(null),
  fromStory: z.string().nullable().default(null),
  verbose: z.boolean().default(false),
  onError: ErrorModeSchema.default("abort"),
  autoCommit: z.boolean().default(true),
  resume: z.boolean().default(false),
});
```

**loadConfigFile() Function (from loader.ts):**
```typescript
export async function loadConfigFile(
  verbose = false,
  cwd: () => string = process.cwd,
): Promise<ConfigFile> {
  // Returns DEFAULT_CONFIG_FILE if no file exists
  // Throws CONFIG_PARSE_ERROR if invalid JSON
  // Throws CONFIG_INVALID if schema validation fails
}
```

**runPipeline() Signature (from orchestrator.ts):**
```typescript
export async function runPipeline(
  epicNumber: number,  // CRITICAL: Currently required, Story 9.5 changes to number | null
  options: PipelineOptions = {},
): Promise<PipelineResult>
```

**PipelineOptions Interface:**
```typescript
interface PipelineOptions {
  verbose?: boolean;
  onError?: "abort" | "retry" | "skip";
  cwd?: () => string;
  resume?: boolean;
  noCommit?: boolean;  // NOTE: Inverted from autoCommit
  fromStory?: string;
}
```

### Value Mapping Matrix

| Config Field | Type | CLI Option (REMOVED) | Pipeline Option | Notes |
|--------------|------|---------------------|-----------------|-------|
| `epic` | `number \| null` | `--epic` | `epicNumber` parameter | null → error until 9.5 |
| `verbose` | `boolean` | `--verbose` | `options.verbose` | Direct mapping |
| `onError` | `"abort" \| "retry" \| "skip"` | `--on-error` | `options.onError` | Direct mapping |
| `resume` | `boolean` | `--resume` | `options.resume` | Direct mapping |
| `autoCommit` | `boolean` | `--no-commit` | `options.noCommit` | **INVERTED**: `noCommit = !autoCommit` |
| `fromStory` | `string \| null` | `--from-story` | `options.fromStory` | `null → undefined` |

### Architecture Compliance

**From project-context.md - CRITICAL RULES:**
- NEVER use `as` type casting - proper typing required
- NEVER use non-null assertion - use nullish coalescing
- Use OrchestratorError with error codes
- Use the leveled logger, never console.log
- NEVER create barrel files

**Error Handling:**
```typescript
// For epic: null case (until Story 9.5)
throw new OrchestratorError(
  "CONFIG_INVALID",
  "Epic must be specified in config (all-epics mode not yet implemented)",
  { epic: config.epic }
);
```

### Implementation Approach

**New `src/cli.ts` Run Command:**
```typescript
import { loadConfigFile, CONFIG_FILE_NAME } from "@/config/loader";

program
  .command("run")
  .description("Run the orchestration pipeline. Options are read from bmad-orchestrator.config.json")
  .action(async () => {
    try {
      // Check if config file exists for logging
      const configPath = path.join(process.cwd(), CONFIG_FILE_NAME);
      const configExists = await Bun.file(configPath).exists();

      // Load config (returns defaults if no file)
      const config = await loadConfigFile();

      // Log config source
      if (configExists) {
        log.info(`Using config from ${CONFIG_FILE_NAME}`);
      } else {
        log.info("Using default config");
      }

      // Validate epic is not null (until Story 9.5)
      if (config.epic === null) {
        throw new OrchestratorError(
          "CONFIG_INVALID",
          "Epic must be specified in config (all-epics mode not yet implemented)",
          { epic: config.epic }
        );
      }

      log.info(`BMAD Orchestrator starting for Epic ${config.epic}`);
      log.debug(`Config: verbose=${config.verbose}, onError=${config.onError}`, config.verbose);

      const result = await runPipeline(config.epic, {
        verbose: config.verbose,
        onError: config.onError,
        resume: config.resume,
        noCommit: !config.autoCommit,  // INVERTED
        fromStory: config.fromStory ?? undefined,  // null → undefined
      });

      // ... existing result handling ...
    } catch (error) {
      // ... existing error handling ...
    }
  });
```

### Testing Standards

**From project-context.md:**
- Tests in `__tests__/` mirroring src structure
- Use Bun's built-in test runner
- Mock filesystem operations for isolation

**Test Cases Needed:**
1. Run command has no options (Commander introspection)
2. loadConfigFile called when run command executes
3. Correct log message for config file source
4. Correct log message for default config
5. runPipeline receives correct mapped options
6. Error thrown when epic is null

### References

- [Source: epics.md#Story-9.4] - Full acceptance criteria
- [Source: src/config/loader.ts#loadConfigFile] - Config loading function
- [Source: src/config/schema.ts#ConfigFileSchema] - Config schema definition
- [Source: src/pipeline/orchestrator.ts#runPipeline] - Pipeline function signature
- [Source: project-context.md] - Critical implementation rules
- [Source: 9-3-init-command.md] - Previous story patterns

### Git Intelligence

**Last 10 commits (from current HEAD):**
1. `57bf9c7` - feat(cli): add init command to create config file with defaults
2. `8aec599` - feat(config): add loadConfigFile to read JSON config from cwd
3. `fdeb9f6` - docs(bmad): add Epic 9 (Config File Migration) planning artifacts
4. `30db577` - feat(config): add ConfigFileSchema and parseConfigFile for JSON config validation
5. `733f844` - docs: add changelog and SDK migration guide
6. `f61a38e` - docs(cli): add deprecation warnings and update documentation for SDK migration
7. `4fe08d1` - feat(pipeline): add SDK metrics accumulation and error context
8. `55f84ca` - feat(pipeline): migrate code-review phase to use executor factory
9. `bf3310d` - refactor(cli): rename bmad- prefixed commands to simpler names
10. `4a77174` - feat(pipeline): migrate dev-story phase to use executor factory

**Patterns from recent commits:**
- Config-related commits (9-1, 9-2, 9-3) show consistent patterns
- CLI command patterns established in `57bf9c7`
- Error handling patterns established in config modules

### Dependency on Story 9.5

This story will throw an error if `epic: null` in config. Story 9.5 will:
1. Change `runPipeline(epicNumber: number)` to `runPipeline(epicNumber: number | null)`
2. Implement logic to process all epics when `epicNumber` is `null`
3. Remove the temporary error for `epic: null`

### File List (Expected Changes)

**Modified files:**
- `src/cli.ts` - Remove flags, integrate loadConfigFile

**Test files:**
- `__tests__/cli.test.ts` - Update/add tests for config-based run command

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- All 861 tests pass (after code review fixes)
- Typecheck passes with no errors

### Completion Notes List

- **Task 1**: Removed all CLI flags from `run` command: `-e/--epic`, `-v/--verbose`, `--on-error`, `-r/--resume`, `--no-commit`, `-f/--from-story`. Removed `RunOptions` interface and `validateEpicNumber()` function as they are no longer needed.
- **Task 2**: Integrated `loadConfigFile()` into run command. Added import for `loadConfigFile` and `CONFIG_FILE_NAME` from `@/config/loader`. Check config file existence before loading to determine log message source.
- **Task 3**: Mapped all config values to `runPipeline()` parameters:
  - `config.epic` → `epicNumber` parameter
  - `config.verbose` → `options.verbose`
  - `config.onError` → `options.onError`
  - `config.resume` → `options.resume`
  - `!config.autoCommit` → `options.noCommit` (INVERTED)
  - `config.fromStory ?? undefined` → `options.fromStory` (null → undefined)
- **Task 4**: Added validation that throws `CONFIG_INVALID` error when `epic` is `null` with message noting all-epics mode not yet implemented (Story 9.5).
- **Task 5**: Updated run command description to explain options come from config file and to run `init` to create one.
- **Task 6**: Rewrote CLI tests to verify new config-based behavior - tests verify no CLI options, config file detection, log messages, and error handling.

### Change Log

- 2026-01-23: Migrated `run` command from CLI flags to config file based options (Story 9-4)
- 2026-01-23: Code review fixes - improved test coverage with exclusivity checks and added autoCommit inversion test

### File List

- `src/cli.ts` - Removed CLI flags, integrated loadConfigFile, added epic null validation
- `__tests__/cli.test.ts` - Rewrote tests for config-based run command
