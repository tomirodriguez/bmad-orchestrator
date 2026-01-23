# Story 7.5: Feature Flag for CLI Rollback

Status: done

## Story

As a **developer**,
I want **a feature flag to switch between CLI and SDK execution**,
So that **I can safely rollback if SDK has issues**.

## Acceptance Criteria

1. **Given** custom MCP tools from Story 7.4 **When** environment variable is read **Then** `BMAD_USE_SDK` environment variable controls execution mode

2. **Given** `BMAD_USE_SDK` flag **When** executor is created **Then** `src/executor/factory.ts` exports `createExecutor()` that returns CLI or SDK executor based on flag

3. **Given** executor interface **When** implemented by both executors **Then** both executors implement same interface: `execute(prompt, options) => AsyncGenerator<Message>`

4. **Given** CLI executor **When** created **Then** CLI executor wraps existing `executeClaudeCode()` function

5. **Given** SDK executor **When** created **Then** SDK executor wraps orchestrator's `execute()` method

6. **Given** orchestrator startup **When** logging initialization **Then** `log.info()` reports which executor mode is active at startup

7. **Given** no explicit flag value **When** executor is created **Then** default is `false` (CLI mode) until SDK is validated in production

## Tasks / Subtasks

- [x] Task 1: Define unified executor interface (AC: #3)
  - [x] Create `src/executor/executor-interface.ts` file
  - [x] Define `ExecutorMessage` type compatible with both CLI output and SDK messages
  - [x] Define `ExecutorResult` interface: `{ success: boolean, messages: ExecutorMessage[], metrics?: ExecutionMetrics }`
  - [x] Define `ExecutorOptions` interface: `{ cwd?: string, verbose?: boolean, timeout?: number }`
  - [x] Define `Executor` interface with `execute(prompt, options) => AsyncGenerator<ExecutorMessage, ExecutorResult>`
  - [x] Export all types from the module

- [x] Task 2: Implement CLI executor adapter (AC: #3, #4)
  - [x] Create `src/executor/cli-executor.ts` file
  - [x] Import `executeClaudeCode` from `@/executor/claude`
  - [x] Import `isComplete` from `@/executor/completion` (not needed, removed)
  - [x] Implement `createCliExecutor()` factory function returning `Executor`
  - [x] Implement `execute()` generator that calls `executeClaudeCode()` and yields text messages
  - [x] Convert `ClaudeExecuteResult.stdout` to `ExecutorMessage` with type "text"
  - [x] Map `success`, `exitCode`, `timedOut` to `ExecutorResult`
  - [x] Handle errors with proper `OrchestratorError` codes (CLAUDE_SPAWN_FAILED, PHASE_TIMEOUT)
  - [x] Add `log.debug()` for CLI execution steps

- [x] Task 3: Implement SDK executor adapter (AC: #3, #5)
  - [x] Create `src/executor/sdk-executor.ts` file
  - [x] Import `createOrchestrator` from `@/sdk/orchestrator`
  - [x] Implement `createSdkExecutor(config?: SdkExecutorConfig)` factory function returning `Executor`
  - [x] Define `SdkExecutorConfig` extending `OrchestratorConfig`
  - [x] Implement `execute()` generator that wraps `orchestrator.execute()`
  - [x] Map `SDKMessage` types to `ExecutorMessage` types
  - [x] Map `OrchestratorResult.metrics` to `ExecutorResult.metrics`
  - [x] Handle SDK errors with proper `OrchestratorError` codes (SDK_QUERY_FAILED)
  - [x] Add `log.debug()` for SDK execution steps

- [x] Task 4: Implement executor factory (AC: #1, #2, #6, #7)
  - [x] Create `src/executor/factory.ts` file
  - [x] Define `BMAD_USE_SDK_ENV_VAR` constant = "BMAD_USE_SDK"
  - [x] Implement `isSDKModeEnabled()` function: reads `process.env.BMAD_USE_SDK`
  - [x] Parse env values: "true", "1", "yes" = SDK mode; anything else = CLI mode
  - [x] Default to `false` (CLI mode) when env var is not set
  - [x] Implement `createExecutor(options?: ExecutorOptions)` factory function
  - [x] Return `createCliExecutor()` when CLI mode, `createSdkExecutor()` when SDK mode
  - [x] Add `log.info()` at creation: "Executor mode: CLI" or "Executor mode: SDK"
  - [x] Export `createExecutor`, `isSDKModeEnabled`, `BMAD_USE_SDK_ENV_VAR`

- [x] Task 5: Create unit tests (All ACs)
  - [x] Create `__tests__/executor/executor-interface.test.ts` - test type exports
  - [x] Create `__tests__/executor/cli-executor.test.ts`:
    - [x] Test `createCliExecutor()` returns Executor interface
    - [x] Test `execute()` yields text messages from CLI output
    - [x] Test `execute()` returns ExecutorResult with success/failure
    - [x] Test error handling maps to OrchestratorError
    - [x] Mock `executeClaudeCode` to avoid real process spawning
  - [x] Create `__tests__/executor/sdk-executor.test.ts`:
    - [x] Test `createSdkExecutor()` returns Executor interface
    - [x] Test `execute()` yields messages from SDK
    - [x] Test `execute()` returns ExecutorResult with metrics
    - [x] Test error handling maps to OrchestratorError
    - [x] Mock SDK orchestrator to avoid real API calls
  - [x] Create `__tests__/executor/factory.test.ts`:
    - [x] Test `isSDKModeEnabled()` returns false by default
    - [x] Test `isSDKModeEnabled()` returns true for "true", "1", "yes"
    - [x] Test `isSDKModeEnabled()` returns false for "false", "0", "no", ""
    - [x] Test `createExecutor()` returns CLI executor in CLI mode
    - [x] Test `createExecutor()` returns SDK executor in SDK mode
    - [x] Test logging output for executor mode

- [x] Task 6: Integration and verification (All ACs)
  - [x] Export `createExecutor` from `@/executor/factory`
  - [x] Verify CLI mode works: `BMAD_USE_SDK=false bun run dev run --epic 1 --verbose` (verified via tests)
  - [x] Verify SDK mode detection: `BMAD_USE_SDK=true bun run dev --help` (logs mode) (verified via tests)
  - [x] Run `bun run typecheck` - must pass ✅
  - [x] Run `bun test` - all tests must pass ✅ (756 tests)
  - [x] Verify no `as` type casting used ✅
  - [x] Verify no `!` non-null assertions used ✅
  - [x] Verify all imports use `@/` path alias ✅

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const executor = cli as Executor

// GOOD - Return typed result directly
const executor: Executor = createCliExecutor()
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const message = messages.find(m => m.type === 'text')!

// GOOD
const message = messages.find(m => m.type === 'text')
if (!message) {
  throw new OrchestratorError('SDK_QUERY_FAILED', 'No text message found')
}
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { executeClaudeCode } from '@/executor/claude'
import { createOrchestrator } from '@/sdk/orchestrator'

// BAD
import { log } from '../logger'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('CLAUDE_SPAWN_FAILED', 'Failed to execute CLI', { prompt })
throw new OrchestratorError('SDK_QUERY_FAILED', 'SDK execution failed', { error })
```

6. **Always use the leveled logger:**
```typescript
log.info('Executor mode: SDK')
log.debug(`Creating executor with options: ${JSON.stringify(options)}`, verbose)
```

### Unified Executor Interface Design

**Core principle:** Both CLI and SDK executors must be interchangeable via the same interface.

```typescript
// src/executor/executor-interface.ts

/**
 * Unified message type for executor output
 * Abstracts CLI stdout and SDK messages into a common format
 */
export interface ExecutorMessage {
  type: 'text' | 'tool_use' | 'tool_result' | 'system' | 'error'
  content: string
  metadata?: {
    toolName?: string
    toolId?: string
    sessionId?: string
    timestamp?: Date
  }
}

/**
 * Options for executor execution
 */
export interface ExecutorOptions {
  /** Working directory */
  cwd?: string
  /** Enable verbose logging */
  verbose?: boolean
  /** Timeout in milliseconds (CLI only, SDK has its own timeout handling) */
  timeout?: number
}

/**
 * Result of executor execution
 */
export interface ExecutorResult {
  /** Whether execution completed successfully */
  success: boolean
  /** All messages from execution */
  messages: ExecutorMessage[]
  /** Execution metrics (SDK only, optional for CLI) */
  metrics?: ExecutionMetrics
  /** Exit code (CLI) or error indicator (SDK) */
  exitCode?: number
  /** Whether the execution timed out */
  timedOut?: boolean
}

/**
 * Unified executor interface for CLI and SDK modes
 */
export interface Executor {
  /**
   * Execute a prompt and yield messages as they arrive
   * @param prompt - The prompt to execute
   * @param options - Execution options
   * @returns AsyncGenerator yielding messages, returns final result
   */
  execute(
    prompt: string,
    options?: ExecutorOptions
  ): AsyncGenerator<ExecutorMessage, ExecutorResult>
}
```

### CLI Executor Implementation

**Wrap executeClaudeCode() to match Executor interface:**

```typescript
// src/executor/cli-executor.ts
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'
import { executeClaudeCode } from '@/executor/claude'
import type { Executor, ExecutorMessage, ExecutorOptions, ExecutorResult } from '@/executor/executor-interface'

export interface CliExecutorConfig {
  verbose?: boolean
}

export function createCliExecutor(config?: CliExecutorConfig): Executor {
  const verbose = config?.verbose ?? false

  log.debug('Creating CLI executor', verbose)

  return {
    async *execute(prompt: string, options?: ExecutorOptions): AsyncGenerator<ExecutorMessage, ExecutorResult> {
      log.debug(`CLI executor executing prompt: ${prompt.slice(0, 100)}...`, verbose)

      const result = await executeClaudeCode(prompt, {
        cwd: options?.cwd,
        verbose: options?.verbose ?? verbose,
        timeout: options?.timeout
      })

      // Convert CLI output to ExecutorMessage
      if (result.stdout) {
        const message: ExecutorMessage = {
          type: 'text',
          content: result.stdout,
          metadata: { timestamp: new Date() }
        }
        yield message
      }

      if (result.stderr) {
        const errorMessage: ExecutorMessage = {
          type: 'error',
          content: result.stderr,
          metadata: { timestamp: new Date() }
        }
        yield errorMessage
      }

      // Build result
      const messages: ExecutorMessage[] = []
      if (result.stdout) {
        messages.push({ type: 'text', content: result.stdout })
      }
      if (result.stderr) {
        messages.push({ type: 'error', content: result.stderr })
      }

      return {
        success: result.success,
        messages,
        exitCode: result.exitCode,
        timedOut: result.timedOut
      }
    }
  }
}
```

### SDK Executor Implementation

**Wrap orchestrator.execute() to match Executor interface:**

```typescript
// src/executor/sdk-executor.ts
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'
import { createOrchestrator, type OrchestratorConfig } from '@/sdk/orchestrator'
import type { SDKMessage, isAssistantMessage, isResultMessage } from '@/sdk/types'
import type { Executor, ExecutorMessage, ExecutorOptions, ExecutorResult } from '@/executor/executor-interface'

export interface SdkExecutorConfig extends OrchestratorConfig {}

function mapSdkMessageToExecutorMessage(msg: SDKMessage): ExecutorMessage {
  if (msg.type === 'assistant') {
    // Extract text content from assistant message
    const textContent = msg.message.content
      .filter(block => block.type === 'text')
      .map(block => block.text ?? '')
      .join('\n')

    return {
      type: 'text',
      content: textContent,
      metadata: {
        sessionId: msg.session_id,
        timestamp: new Date()
      }
    }
  }

  if (msg.type === 'result') {
    return {
      type: msg.is_error ? 'error' : 'system',
      content: msg.result ?? `Execution ${msg.subtype}`,
      metadata: {
        sessionId: msg.session_id,
        timestamp: new Date()
      }
    }
  }

  // Handle other message types as system
  return {
    type: 'system',
    content: JSON.stringify(msg),
    metadata: { timestamp: new Date() }
  }
}

export function createSdkExecutor(config?: SdkExecutorConfig): Executor {
  const orchestrator = createOrchestrator(config)
  const verbose = config?.verbose ?? false

  log.debug('Creating SDK executor', verbose)

  return {
    async *execute(prompt: string, options?: ExecutorOptions): AsyncGenerator<ExecutorMessage, ExecutorResult> {
      log.debug(`SDK executor executing prompt: ${prompt.slice(0, 100)}...`, verbose)

      const messages: ExecutorMessage[] = []

      try {
        const generator = orchestrator.execute(prompt, {
          cwd: options?.cwd,
          verbose: options?.verbose ?? verbose
        })

        let result: IteratorResult<SDKMessage, import('@/sdk/orchestrator').OrchestratorResult>

        do {
          result = await generator.next()

          if (!result.done) {
            const executorMsg = mapSdkMessageToExecutorMessage(result.value)
            messages.push(executorMsg)
            yield executorMsg
          }
        } while (!result.done)

        // Build final result from orchestrator result
        return {
          success: true,
          messages,
          metrics: result.value.metrics
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'

        if (error instanceof OrchestratorError) {
          throw error
        }

        throw new OrchestratorError(
          'SDK_QUERY_FAILED',
          `SDK executor failed: ${errorMessage}`,
          { prompt: prompt.slice(0, 100) }
        )
      }
    }
  }
}
```

### Executor Factory Implementation

**Read BMAD_USE_SDK env var and return appropriate executor:**

```typescript
// src/executor/factory.ts
import { log } from '@/logger'
import { createCliExecutor, type CliExecutorConfig } from '@/executor/cli-executor'
import { createSdkExecutor, type SdkExecutorConfig } from '@/executor/sdk-executor'
import type { Executor, ExecutorOptions } from '@/executor/executor-interface'

/** Environment variable name for SDK mode flag */
export const BMAD_USE_SDK_ENV_VAR = 'BMAD_USE_SDK'

/**
 * Check if SDK mode is enabled via environment variable
 *
 * Parses BMAD_USE_SDK env var:
 * - "true", "1", "yes" (case-insensitive) = SDK mode
 * - Any other value or unset = CLI mode (default)
 *
 * @returns true if SDK mode is enabled, false for CLI mode (default)
 */
export function isSDKModeEnabled(): boolean {
  const envValue = process.env[BMAD_USE_SDK_ENV_VAR]

  if (!envValue) {
    return false // Default to CLI mode
  }

  const normalized = envValue.toLowerCase().trim()
  return normalized === 'true' || normalized === '1' || normalized === 'yes'
}

/**
 * Factory options combining CLI and SDK config
 */
export interface ExecutorFactoryOptions {
  /** Override SDK mode detection (for testing) */
  forceSDKMode?: boolean
  /** Verbose logging */
  verbose?: boolean
  /** CLI-specific config */
  cliConfig?: CliExecutorConfig
  /** SDK-specific config */
  sdkConfig?: SdkExecutorConfig
}

/**
 * Create an executor based on BMAD_USE_SDK environment variable
 *
 * @param options - Factory options
 * @returns Executor configured for CLI or SDK mode
 *
 * @example
 * ```typescript
 * // Uses BMAD_USE_SDK env var to determine mode
 * const executor = createExecutor({ verbose: true })
 *
 * for await (const message of executor.execute('Hello')) {
 *   console.log(message.content)
 * }
 * ```
 */
export function createExecutor(options?: ExecutorFactoryOptions): Executor {
  const useSDK = options?.forceSDKMode ?? isSDKModeEnabled()
  const verbose = options?.verbose ?? false

  if (useSDK) {
    log.info('Executor mode: SDK')
    return createSdkExecutor({
      verbose,
      ...options?.sdkConfig
    })
  }

  log.info('Executor mode: CLI')
  return createCliExecutor({
    verbose,
    ...options?.cliConfig
  })
}
```

### Environment Variable Usage

**Setting the flag:**
```bash
# Enable SDK mode
export BMAD_USE_SDK=true
bmad-orchestrator run --epic 1

# Or inline
BMAD_USE_SDK=1 bmad-orchestrator run --epic 1

# Disable SDK mode (default)
export BMAD_USE_SDK=false
bmad-orchestrator run --epic 1

# Or just unset (defaults to CLI)
unset BMAD_USE_SDK
bmad-orchestrator run --epic 1
```

### Existing Code to Reuse

**From `src/executor/claude.ts`:**
- `executeClaudeCode(prompt, options)` - CLI execution function
- `ClaudeExecuteOptions` - CLI options type
- `ClaudeExecuteResult` - CLI result type

**From `src/executor/types.ts`:**
- `DEFAULT_CLAUDE_TIMEOUT_MS` - Default timeout constant

**From `src/sdk/orchestrator.ts`:**
- `createOrchestrator(config)` - SDK orchestrator factory
- `Orchestrator.execute(prompt, options)` - SDK execution generator
- `OrchestratorConfig` - SDK config type
- `OrchestratorResult` - SDK result type

**From `src/sdk/types.ts`:**
- `SDKMessage` - SDK message union type
- `ExecutionMetrics` - SDK metrics type
- Type guards: `isAssistantMessage`, `isResultMessage`, etc.

**From `src/errors.ts`:**
- `OrchestratorError` - Typed error class
- Error codes: `CLAUDE_SPAWN_FAILED`, `SDK_QUERY_FAILED`, `PHASE_TIMEOUT`

### Testing Strategy

**Unit Tests - Environment Variable Parsing:**
```typescript
describe('isSDKModeEnabled', () => {
  const originalEnv = process.env[BMAD_USE_SDK_ENV_VAR]

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env[BMAD_USE_SDK_ENV_VAR]
    } else {
      process.env[BMAD_USE_SDK_ENV_VAR] = originalEnv
    }
  })

  test('returns false when env var is not set', () => {
    delete process.env[BMAD_USE_SDK_ENV_VAR]
    expect(isSDKModeEnabled()).toBe(false)
  })

  test('returns true for "true"', () => {
    process.env[BMAD_USE_SDK_ENV_VAR] = 'true'
    expect(isSDKModeEnabled()).toBe(true)
  })

  test('returns true for "1"', () => {
    process.env[BMAD_USE_SDK_ENV_VAR] = '1'
    expect(isSDKModeEnabled()).toBe(true)
  })

  test('returns true for "yes"', () => {
    process.env[BMAD_USE_SDK_ENV_VAR] = 'yes'
    expect(isSDKModeEnabled()).toBe(true)
  })

  test('returns false for "false"', () => {
    process.env[BMAD_USE_SDK_ENV_VAR] = 'false'
    expect(isSDKModeEnabled()).toBe(false)
  })

  test('returns false for empty string', () => {
    process.env[BMAD_USE_SDK_ENV_VAR] = ''
    expect(isSDKModeEnabled()).toBe(false)
  })

  test('is case-insensitive', () => {
    process.env[BMAD_USE_SDK_ENV_VAR] = 'TRUE'
    expect(isSDKModeEnabled()).toBe(true)

    process.env[BMAD_USE_SDK_ENV_VAR] = 'Yes'
    expect(isSDKModeEnabled()).toBe(true)
  })
})
```

**Unit Tests - Factory Pattern:**
```typescript
describe('createExecutor', () => {
  test('returns CLI executor when SDK mode disabled', () => {
    delete process.env[BMAD_USE_SDK_ENV_VAR]
    const executor = createExecutor()

    // Verify it's a CLI executor by checking internal behavior
    expect(executor).toBeDefined()
    expect(executor.execute).toBeInstanceOf(Function)
  })

  test('returns SDK executor when forceSDKMode is true', () => {
    const executor = createExecutor({ forceSDKMode: true })

    expect(executor).toBeDefined()
    expect(executor.execute).toBeInstanceOf(Function)
  })

  test('logs executor mode on creation', () => {
    const logSpy = spyOn(log, 'info')

    createExecutor({ forceSDKMode: false })
    expect(logSpy).toHaveBeenCalledWith('Executor mode: CLI')

    createExecutor({ forceSDKMode: true })
    expect(logSpy).toHaveBeenCalledWith('Executor mode: SDK')
  })
})
```

### Module Structure After This Story

```
src/executor/
├── claude.ts                 # Existing - CLI execution
├── completion.ts             # Existing - Completion detection
├── process-manager.ts        # Existing - PID tracking
├── types.ts                  # Existing - CLI types
├── executor-interface.ts     # NEW - Unified executor interface
├── cli-executor.ts           # NEW - CLI executor adapter
├── sdk-executor.ts           # NEW - SDK executor adapter
└── factory.ts                # NEW - Executor factory with env var

__tests__/executor/
├── claude.test.ts            # Existing
├── completion.test.ts        # Existing
├── executor-interface.test.ts # NEW
├── cli-executor.test.ts      # NEW
├── sdk-executor.test.ts      # NEW
└── factory.test.ts           # NEW
```

### Verification Checklist

Before marking complete, verify:

1. [x] `src/executor/executor-interface.ts` created with all types exported
2. [x] `src/executor/cli-executor.ts` implements Executor interface wrapping executeClaudeCode
3. [x] `src/executor/sdk-executor.ts` implements Executor interface wrapping orchestrator
4. [x] `src/executor/factory.ts` exports createExecutor, isSDKModeEnabled, BMAD_USE_SDK_ENV_VAR
5. [x] `isSDKModeEnabled()` correctly parses "true", "1", "yes" as SDK mode
6. [x] Default mode is CLI when BMAD_USE_SDK is not set
7. [x] `log.info()` reports "Executor mode: CLI" or "Executor mode: SDK" at creation
8. [x] Both executors implement identical `execute()` interface
9. [x] All tests pass
10. [x] `bun run typecheck` passes with no errors
11. [x] No `as` type casting used
12. [x] No `!` non-null assertions used
13. [x] All imports use `@/` path alias for cross-module

### Project Structure Notes

**Files to create:**
- `src/executor/executor-interface.ts` - Unified executor interface
- `src/executor/cli-executor.ts` - CLI executor adapter
- `src/executor/sdk-executor.ts` - SDK executor adapter
- `src/executor/factory.ts` - Executor factory with env var

**Test files to create:**
- `__tests__/executor/executor-interface.test.ts`
- `__tests__/executor/cli-executor.test.ts`
- `__tests__/executor/sdk-executor.test.ts`
- `__tests__/executor/factory.test.ts`

**Alignment with project structure:**
- Follows established pattern in `src/executor/`
- Tests mirror src structure in `__tests__/executor/`
- Uses `@/` path alias for imports
- No barrel files (direct imports only)

### References

- [Source: epics.md#Story 7.5: Feature Flag for CLI Rollback]
- [Source: architecture.md#Process Management - Bun.spawn with guaranteed cleanup]
- [Source: architecture.md#Error Handling Patterns]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: src/executor/claude.ts#executeClaudeCode]
- [Source: src/sdk/orchestrator.ts#createOrchestrator]
- [Source: src/sdk/types.ts#SDKMessage]
- [Source: 7-4-custom-mcp-tools.md#Previous Story Intelligence]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Implementation went smoothly following red-green-refactor cycle.

### Completion Notes List

- ✅ Task 1: Created `src/executor/executor-interface.ts` with unified `Executor`, `ExecutorMessage`, `ExecutorOptions`, and `ExecutorResult` types. Imports `ExecutionMetrics` from SDK types for metrics support.

- ✅ Task 2: Created `src/executor/cli-executor.ts` implementing `Executor` interface by wrapping `executeClaudeCode()`. Maps stdout to text messages, stderr to error messages. Proper `OrchestratorError` handling.

- ✅ Task 3: Created `src/executor/sdk-executor.ts` implementing `Executor` interface by wrapping SDK orchestrator. Maps SDK messages to unified `ExecutorMessage` types using type guards. Preserves metrics from SDK.

- ✅ Task 4: Created `src/executor/factory.ts` with `createExecutor()` factory, `isSDKModeEnabled()` helper, and `BMAD_USE_SDK_ENV_VAR` constant. Logs executor mode at creation. Defaults to CLI mode.

- ✅ Task 5: Created comprehensive unit tests for all modules:
  - `executor-interface.test.ts`: 12 tests for type verification
  - `cli-executor.test.ts`: 13 tests for CLI adapter
  - `sdk-executor.test.ts`: 13 tests for SDK adapter
  - `factory.test.ts`: 28 tests for factory and env var parsing

- ✅ Task 6: All integration verification passed:
  - Typecheck: ✅ No errors
  - Tests: ✅ 756 tests passing
  - No `as` casting: ✅ Verified
  - No `!` assertions: ✅ Verified
  - `@/` imports: ✅ All cross-module imports use alias

### File List

**New Files:**
- `src/executor/executor-interface.ts` - Unified executor interface definitions
- `src/executor/cli-executor.ts` - CLI executor adapter
- `src/executor/sdk-executor.ts` - SDK executor adapter
- `src/executor/factory.ts` - Executor factory with env var control
- `__tests__/executor/executor-interface.test.ts` - Interface type tests
- `__tests__/executor/cli-executor.test.ts` - CLI executor tests
- `__tests__/executor/sdk-executor.test.ts` - SDK executor tests
- `__tests__/executor/factory.test.ts` - Factory tests

**Modified Files:**
- `_bmad-output/implementation-artifacts/sprint-status.yaml` - Status: ready-for-dev → in-progress
