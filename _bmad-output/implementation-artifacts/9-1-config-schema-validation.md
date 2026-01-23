# Story 9.1: Config Schema & Validation

Status: done

## Story

As a **developer**,
I want **a Zod schema that validates the config file structure**,
So that **invalid configurations are caught early with clear error messages**.

## Acceptance Criteria

1. **Given** the existing config infrastructure in `src/config/`
   **When** the config schema is updated for the new JSON format
   **Then** `src/config/schema.ts` exports `ConfigFileSchema` with all fields: `epic`, `fromStory`, `verbose`, `onError`, `autoCommit`, `resume`

2. **Given** the ConfigFileSchema
   **When** `epic` field is validated
   **Then** it accepts `number | null` (null = process all epics)

3. **Given** the ConfigFileSchema
   **When** `fromStory` field is validated
   **Then** it accepts `string | null`

4. **Given** the ConfigFileSchema
   **When** `onError` field is validated
   **Then** it accepts enum `"abort" | "retry" | "skip"`

5. **Given** the ConfigFileSchema
   **When** boolean fields are validated
   **Then** `verbose`, `autoCommit`, `resume` are validated as booleans

6. **Given** the ConfigFileSchema
   **When** fields are missing from input
   **Then** all fields have sensible defaults defined in schema

7. **Given** invalid configuration data
   **When** validation fails
   **Then** throws `OrchestratorError` with code `CONFIG_INVALID` and clear message about which field failed

## Tasks / Subtasks

- [x] Task 1: Create ConfigFileSchema in src/config/schema.ts (AC: 1, 2, 3, 4, 5)
  - [x] 1.1: Define `epic` field as `z.number().int().positive().nullable()` with `.default(null)`
  - [x] 1.2: Define `fromStory` field as `z.string().nullable()` with `.default(null)`
  - [x] 1.3: Define `verbose` field as `z.boolean()` with `.default(false)`
  - [x] 1.4: Define `onError` field using existing `ErrorModeSchema` with `.default("abort")`
  - [x] 1.5: Define `autoCommit` field as `z.boolean()` with `.default(true)`
  - [x] 1.6: Define `resume` field as `z.boolean()` with `.default(false)`
  - [x] 1.7: Export `ConfigFile` type inferred from the schema
  - [x] 1.8: Add `CONFIG_PARSE_ERROR` to ErrorCode type in src/errors.ts

- [x] Task 2: Create default config constant (AC: 6)
  - [x] 2.1: Export `DEFAULT_CONFIG_FILE` constant with all defaults explicitly typed
  - [x] 2.2: Ensure constant matches the schema defaults for consistency

- [x] Task 3: Write comprehensive tests for ConfigFileSchema (AC: 1-7)
  - [x] 3.1: Test valid complete config parses successfully
  - [x] 3.2: Test partial config merges with defaults correctly
  - [x] 3.3: Test empty object uses all defaults
  - [x] 3.4: Test `epic: null` is accepted (all epics mode)
  - [x] 3.5: Test `epic: 1` is accepted (specific epic mode)
  - [x] 3.6: Test invalid epic (string, negative, float) throws validation error
  - [x] 3.7: Test invalid onError value throws validation error
  - [x] 3.8: Test invalid boolean values throw validation error
  - [x] 3.9: Test error message contains the failed field name

## Dev Notes

### Existing Infrastructure Analysis

**Current State of `src/config/schema.ts`:**
- Already has `ErrorModeSchema` defined as `z.enum(["abort", "retry", "skip"])` - **reuse this**
- Has `PipelineConfigSchema` which is CLI-centric (requires epicNumber, not nullable)
- Has `StoryConfigSchema` for story-specific options
- Exports inferred types via `z.infer<>`

**Current State of `src/config/loader.ts`:**
- `loadConfig()` currently takes optional `configPath` and uses hardcoded defaults
- Parses YAML/JSON from file path
- Uses `PipelineConfigSchema` for validation
- Throws `OrchestratorError` with code `CONFIG_INVALID` on failure

**Key Difference - Epic Field:**
- Current: `epicNumber: z.number().int().positive()` - REQUIRED positive integer
- New: `epic: z.number().int().positive().nullable().default(null)` - OPTIONAL, null = all epics

### Implementation Approach

**DO NOT modify `PipelineConfigSchema`** - it's used by existing CLI code. Create a **new** `ConfigFileSchema` specifically for the JSON config file format.

**Schema Structure:**
```typescript
export const ConfigFileSchema = z.object({
  epic: z.number().int().positive().nullable().default(null),
  fromStory: z.string().nullable().default(null),
  verbose: z.boolean().default(false),
  onError: ErrorModeSchema.default("abort"),
  autoCommit: z.boolean().default(true),
  resume: z.boolean().default(false),
});

export type ConfigFile = z.infer<typeof ConfigFileSchema>;
```

**Error Code Addition:**
Add `CONFIG_PARSE_ERROR` to `ErrorCode` type in `src/errors.ts` for JSON parse failures (distinct from `CONFIG_INVALID` which is for Zod validation failures).

### Architecture Compliance

**From project-context.md - CRITICAL RULES:**
- ✅ NEVER use `as` type casting - use Zod's `z.infer<>` for type derivation
- ✅ NEVER use non-null assertion - use `.nullable()` and `.default()` for nullish handling
- ✅ Use OrchestratorError with error codes for validation failures
- ✅ Use the leveled logger, never console.log

**From architecture.md - Naming Patterns:**
- Files: kebab-case (schema.ts - already correct)
- Types: PascalCase (ConfigFile, ConfigFileSchema)
- Constants: SCREAMING_SNAKE_CASE (DEFAULT_CONFIG_FILE)

### Project Structure Notes

**File Location:** `src/config/schema.ts` (extend existing file)
**Test Location:** `__tests__/config/schema.test.ts`

**No new files needed** - this story extends existing infrastructure.

### References

- [Source: prd.md#Config-Schema] - Full field specification with types and defaults
- [Source: epics.md#Story-9.1] - Acceptance criteria for schema validation
- [Source: architecture.md#Error-Handling-Patterns] - OrchestratorError usage pattern
- [Source: project-context.md#TypeScript-Rules] - No `as` casting, use Zod for validation

### Library/Framework Requirements

**Zod:** Already installed, version pinned in package.json
- Use `.nullable()` for `T | null` type
- Use `.default(value)` to provide defaults
- Use `.safeParse()` for validation with result object
- Access `result.error.issues` for detailed error information

### Testing Standards

**From project-context.md:**
- Place tests in `__tests__/` mirroring src structure
- Use Bun's built-in test runner (`bun test`)
- Test file naming: `schema.test.ts`

**Test Pattern:**
```typescript
import { describe, expect, test } from "bun:test";
import { ConfigFileSchema } from "@/config/schema";

describe("ConfigFileSchema", () => {
  test("accepts valid complete config", () => {
    const result = ConfigFileSchema.safeParse({
      epic: 1,
      fromStory: "1-3",
      verbose: true,
      onError: "retry",
      autoCommit: false,
      resume: true,
    });
    expect(result.success).toBe(true);
  });
});
```

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Implementation completed without issues.

### Completion Notes List

- ✅ Implemented `ConfigFileSchema` in `src/config/schema.ts` with all required fields
- ✅ All fields use proper Zod validators with defaults as specified in AC
- ✅ `epic` field accepts `number | null` (null = all epics mode)
- ✅ `fromStory` field accepts `string | null`
- ✅ `onError` reuses existing `ErrorModeSchema` enum
- ✅ Boolean fields (`verbose`, `autoCommit`, `resume`) validated correctly
- ✅ Exported `ConfigFile` type via `z.infer<>`
- ✅ Added `CONFIG_PARSE_ERROR` to `ErrorCode` type in `src/errors.ts`
- ✅ Created `DEFAULT_CONFIG_FILE` constant matching schema defaults
- ✅ Comprehensive test suite: 29 tests covering all acceptance criteria
- ✅ Full test suite passes (840 tests)
- ✅ Typecheck passes

**Code Review Fixes Applied (2026-01-23):**
- ✅ Added `parseConfigFile()` function for AC7 compliance (throws OrchestratorError with CONFIG_INVALID)
- ✅ Added 5 new tests for parseConfigFile validation and error handling
- ✅ Updated project-context.md with CONFIG_PARSE_ERROR error code
- ✅ Improved code documentation (replaced task-tracking comments with JSDoc)
- ✅ Fixed DEFAULT_CONFIG_FILE type annotation order
- ✅ Full test suite passes (845 tests)
- ✅ Typecheck passes

### File List

- `src/config/schema.ts` - Added ConfigFileSchema, ConfigFile type, DEFAULT_CONFIG_FILE, parseConfigFile()
- `src/errors.ts` - Added CONFIG_PARSE_ERROR to ErrorCode type
- `__tests__/config/schema.test.ts` - Added ConfigFileSchema, DEFAULT_CONFIG_FILE, and parseConfigFile tests
- `_bmad-output/planning-artifacts/project-context.md` - Added CONFIG_PARSE_ERROR to error codes list
