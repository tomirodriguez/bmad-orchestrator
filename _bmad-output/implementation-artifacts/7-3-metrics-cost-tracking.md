# Story 7.3: Metrics & Cost Tracking

Status: ready-for-dev

## Story

As a **developer**,
I want **comprehensive metrics and cost tracking for SDK operations**,
So that **I can monitor usage and detect anomalies**.

## Acceptance Criteria

1. **Given** agent definitions from Story 7.2 **When** `src/sdk/metrics.ts` is created **Then** `createMetricsTracker()` function returns tracker object

2. **Given** a metrics tracker **When** queries are executed **Then** tracker captures per-query metrics: duration, tokens (input/output), cost USD

3. **Given** a metrics tracker **When** agents are used **Then** tracker captures per-agent metrics: invocation count, total cost per agent

4. **Given** a metrics tracker **When** tools are used **Then** tracker captures per-tool metrics: call count, success rate, avg latency

5. **Given** a metrics tracker **When** `getMetricsSummary()` is called **Then** it returns formatted summary object

6. **Given** a metrics tracker **When** `alertIfCostExceeds(threshold)` is called **Then** logs warning if cost exceeds threshold

7. **Given** a metrics tracker **When** a session completes **Then** metrics are persisted to `_bmad-output/sdk-metrics.json`

8. **Given** a metrics tracker **When** execution completes **Then** `log.info()` shows cost summary

## Tasks / Subtasks

- [ ] Task 1: Define metrics types (AC: #1, #2, #3, #4, #5)
  - [ ] Create `src/sdk/metrics.ts` file
  - [ ] Define `QueryMetrics` interface: sessionId, prompt, duration, tokens, cost, timestamp
  - [ ] Define `AgentMetrics` interface: agentName, invocationCount, totalCost, avgDuration
  - [ ] Define `ToolMetrics` interface: toolName, callCount, successCount, failureCount, avgLatencyMs
  - [ ] Define `MetricsSummary` interface combining all metric types
  - [ ] Define `MetricsTrackerConfig` interface: verbose, outputPath, costAlertThreshold
  - [ ] Define `PersistedMetrics` interface for JSON storage format

- [ ] Task 2: Implement MetricsTracker class (AC: #1, #2, #3, #4)
  - [ ] Create `MetricsTracker` class with private state
  - [ ] Track queries: `private queries: QueryMetrics[]`
  - [ ] Track agents: `private agentMetrics: Map<string, AgentMetrics>`
  - [ ] Track tools: `private toolMetrics: Map<string, ToolMetrics>`
  - [ ] Track session: startTime, endTime, totalCost
  - [ ] Implement `recordQuery(metrics: ExecutionMetrics, agentName?: string)` method
  - [ ] Update agent metrics when agentName is provided
  - [ ] Update tool metrics from ExecutionMetrics.toolCalls

- [ ] Task 3: Implement aggregation methods (AC: #3, #4)
  - [ ] Implement `getAgentMetrics()` returning Map of agent metrics
  - [ ] Implement `getToolMetrics()` returning Map of tool metrics
  - [ ] Calculate success rate: `successCount / callCount`
  - [ ] Calculate average latency: `totalLatency / callCount`

- [ ] Task 4: Implement getMetricsSummary (AC: #5)
  - [ ] Implement `getMetricsSummary(): MetricsSummary` method
  - [ ] Include totalQueries, totalCostUsd, totalDurationMs
  - [ ] Include tokenUsage: { input, output, total }
  - [ ] Include byAgent: sorted by cost descending
  - [ ] Include byTool: sorted by call count descending
  - [ ] Include sessionInfo: startTime, endTime, sessionCount

- [ ] Task 5: Implement cost alerting (AC: #6)
  - [ ] Implement `alertIfCostExceeds(threshold: number): boolean` method
  - [ ] Compare totalCostUsd against threshold
  - [ ] Use `log.warn()` if exceeded
  - [ ] Return true if alert was triggered

- [ ] Task 6: Implement persistence (AC: #7)
  - [ ] Define default output path: `_bmad-output/sdk-metrics.json`
  - [ ] Implement `persistMetrics(): Promise<void>` method
  - [ ] Use atomic writes: write to .tmp, then rename
  - [ ] Include timestamp in persisted data
  - [ ] Handle file write errors with `OrchestratorError('FILE_WRITE_ERROR', ...)`
  - [ ] Implement `loadPersistedMetrics(): Promise<PersistedMetrics | null>` for reading

- [ ] Task 7: Implement logging summary (AC: #8)
  - [ ] Implement `logSummary(): void` method
  - [ ] Use `log.info()` for summary
  - [ ] Format: `SDK Session Complete: $X.XXXX total cost, N queries, M tool calls`
  - [ ] Include duration in human-readable format

- [ ] Task 8: Implement factory function (AC: #1)
  - [ ] Implement `createMetricsTracker(config?: MetricsTrackerConfig): MetricsTracker` function
  - [ ] Support config.verbose for debug logging
  - [ ] Support config.outputPath for custom persistence path
  - [ ] Support config.costAlertThreshold for automatic alerting
  - [ ] Log initialization message with `log.info()`

- [ ] Task 9: Implement reset functionality
  - [ ] Implement `reset(): void` method
  - [ ] Clear all tracked metrics
  - [ ] Reset session startTime
  - [ ] Useful for multi-session tracking

- [ ] Task 10: Create unit tests (All ACs)
  - [ ] Create `__tests__/sdk/metrics.test.ts`
  - [ ] Test `createMetricsTracker()` returns valid tracker
  - [ ] Test `recordQuery()` updates query list
  - [ ] Test `recordQuery()` with agentName updates agent metrics
  - [ ] Test tool metrics aggregation (success rate, avg latency)
  - [ ] Test `getMetricsSummary()` returns all expected fields
  - [ ] Test `alertIfCostExceeds()` logs warning when exceeded
  - [ ] Test `alertIfCostExceeds()` returns false when under threshold
  - [ ] Test `persistMetrics()` writes to file
  - [ ] Test `loadPersistedMetrics()` reads from file
  - [ ] Test `logSummary()` calls log.info
  - [ ] Test `reset()` clears all state

- [ ] Task 11: Verification (All ACs)
  - [ ] Run `bun run typecheck` - must pass
  - [ ] Run `bun test` - all tests must pass
  - [ ] Verify no `as` type casting used
  - [ ] Verify no `!` non-null assertions used
  - [ ] Verify all imports use `@/` path alias

## Dev Notes

### Critical Implementation Requirements

**From project-context.md - MUST FOLLOW:**

1. **NEVER use type casting (`as`):**
```typescript
// BAD
const metrics = data as MetricsSummary

// GOOD - Use Zod validation
const result = metricsSummarySchema.safeParse(data)
if (!result.success) throw new OrchestratorError('YAML_PARSE_ERROR', 'Invalid metrics')
const metrics = result.data
```

2. **NEVER use non-null assertion (`!`):**
```typescript
// BAD
const agentData = agentMetrics.get(name)!

// GOOD
const agentData = agentMetrics.get(name) ?? createDefaultAgentMetrics(name)
```

3. **NEVER create barrel files (index.ts re-exports)**

4. **Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import type { ExecutionMetrics, ToolCallMetric } from '@/sdk/types'

// BAD
import { log } from '../logger'
```

5. **Always use OrchestratorError with error codes:**
```typescript
throw new OrchestratorError('FILE_WRITE_ERROR', 'Failed to persist metrics', { path })
```

6. **Always use the leveled logger:**
```typescript
log.info('Metrics tracker initialized')
log.debug(`Recording query: ${sessionId}`, verbose)
log.warn(`Cost threshold exceeded: $${cost}`)
```

### Architecture Requirements

**From architecture.md - YAML/File Operations:**
- Always use atomic writes (write to temp, then rename)
- Validate schema with Zod before write
- Handle file errors with typed OrchestratorError

**SDK Module Structure:**
```
src/sdk/
├── types.ts        # SDK-specific types (Story 6.1)
├── query.ts        # Basic query execution (Story 6.2)
├── skills.ts       # BMAD skills configuration (Story 6.3)
├── hooks.ts        # Observability hooks (Story 6.4)
├── orchestrator.ts # Central orchestration (Story 7.1)
├── agents.ts       # BMAD agent definitions (Story 7.2)
└── metrics.ts      # NEW - Metrics & cost tracking
```

### Existing Types to Use

**From `src/sdk/types.ts` - Use these existing types:**

```typescript
// Already defined - use these
export interface ExecutionMetrics {
  sessionId: string;
  startTime: Date;
  endTime?: Date;
  durationMs?: number;
  toolCalls: ToolCallMetric[];
  errors: string[];
  totalCostUsd: number;
  tokenUsage: {
    input: number;
    output: number;
  };
}

export interface ToolCallMetric {
  tool: string;
  input: unknown;
  result?: unknown;
  success: boolean;
  latencyMs?: number;
  timestamp: Date;
}
```

### Integration with Existing Code

**From `src/sdk/orchestrator.ts` - How metrics are currently handled:**

The orchestrator already:
1. Creates ExecutionMetrics with sessionId, startTime, toolCalls, errors, totalCostUsd, tokenUsage
2. Has cost threshold alerting: `config.costAlertThreshold`
3. Tracks session history via `SessionTracker`

**Integration Pattern:**

```typescript
// In orchestrator.ts, after execution completes:
// metrics.recordQuery(result.metrics, agentName)

// At session end:
// metrics.logSummary()
// await metrics.persistMetrics()
```

### Previous Story Intelligence

**From Story 7.2 (completed) - Key Patterns:**

1. **Factory Function Pattern:**
```typescript
export function createMetricsTracker(config?: MetricsTrackerConfig): MetricsTracker {
  const verbose = config?.verbose ?? false
  // ... initialization
  log.info('Metrics tracker initialized')
  return tracker
}
```

2. **Type Guard Pattern:**
```typescript
export function isValidMetric(data: unknown): data is MetricsSummary {
  return metricsSchema.safeParse(data).success
}
```

3. **Map-Based Aggregation:**
```typescript
private agentMetrics: Map<BmadAgentName, AgentMetrics> = new Map()

function updateAgentMetrics(agentName: BmadAgentName, cost: number): void {
  const existing = this.agentMetrics.get(agentName) ?? createDefaultMetrics(agentName)
  this.agentMetrics.set(agentName, {
    ...existing,
    invocationCount: existing.invocationCount + 1,
    totalCost: existing.totalCost + cost,
  })
}
```

### Metrics Data Model

**Recommended Interface Structure:**

```typescript
/**
 * Metrics for a single query execution
 */
export interface QueryMetrics {
  sessionId: string
  prompt: string // Truncated to first 100 chars
  agentName?: string // If invoked via executeWithAgent
  durationMs: number
  tokens: {
    input: number
    output: number
  }
  costUsd: number
  timestamp: Date
  success: boolean
  errorCount: number
}

/**
 * Aggregated metrics per agent
 */
export interface AgentMetrics {
  agentName: string
  invocationCount: number
  totalCostUsd: number
  avgDurationMs: number
  successRate: number // 0-1
  lastInvoked: Date
}

/**
 * Aggregated metrics per tool
 */
export interface ToolMetrics {
  toolName: string
  callCount: number
  successCount: number
  failureCount: number
  avgLatencyMs: number
  totalLatencyMs: number
}

/**
 * Complete metrics summary
 */
export interface MetricsSummary {
  // Session info
  sessionCount: number
  startTime: Date
  endTime?: Date
  totalDurationMs: number

  // Aggregates
  totalQueries: number
  totalCostUsd: number
  totalToolCalls: number

  // Token usage
  tokenUsage: {
    input: number
    output: number
    total: number
  }

  // Per-entity breakdowns
  byAgent: AgentMetrics[]
  byTool: ToolMetrics[]

  // Error summary
  totalErrors: number
  errorMessages: string[]
}

/**
 * Persisted metrics format (JSON file)
 */
export interface PersistedMetrics {
  version: '1.0'
  generatedAt: string // ISO timestamp
  projectName: string
  summary: MetricsSummary
  queries: QueryMetrics[] // Full query history
}

/**
 * Configuration for MetricsTracker
 */
export interface MetricsTrackerConfig {
  verbose?: boolean
  outputPath?: string // Default: _bmad-output/sdk-metrics.json
  costAlertThreshold?: number // Alert if total cost exceeds
  projectName?: string // For persisted file metadata
}
```

### Persistence Format

**Target file: `_bmad-output/sdk-metrics.json`**

```json
{
  "version": "1.0",
  "generatedAt": "2026-01-23T14:30:00.000Z",
  "projectName": "bmad-orchestrator",
  "summary": {
    "sessionCount": 5,
    "startTime": "2026-01-23T14:00:00.000Z",
    "endTime": "2026-01-23T14:30:00.000Z",
    "totalDurationMs": 1800000,
    "totalQueries": 12,
    "totalCostUsd": 0.0523,
    "totalToolCalls": 47,
    "tokenUsage": {
      "input": 15000,
      "output": 8500,
      "total": 23500
    },
    "byAgent": [
      {
        "agentName": "dev",
        "invocationCount": 5,
        "totalCostUsd": 0.0312,
        "avgDurationMs": 45000,
        "successRate": 1.0,
        "lastInvoked": "2026-01-23T14:28:00.000Z"
      }
    ],
    "byTool": [
      {
        "toolName": "Write",
        "callCount": 15,
        "successCount": 15,
        "failureCount": 0,
        "avgLatencyMs": 120,
        "totalLatencyMs": 1800
      }
    ],
    "totalErrors": 0,
    "errorMessages": []
  },
  "queries": [
    {
      "sessionId": "sess_abc123",
      "prompt": "Create a new component...",
      "agentName": "dev",
      "durationMs": 45000,
      "tokens": { "input": 2500, "output": 1500 },
      "costUsd": 0.0065,
      "timestamp": "2026-01-23T14:05:00.000Z",
      "success": true,
      "errorCount": 0
    }
  ]
}
```

### Atomic Write Pattern

**From architecture.md:**

```typescript
async function persistMetrics(): Promise<void> {
  const outputPath = this.config.outputPath ?? '_bmad-output/sdk-metrics.json'
  const tempPath = `${outputPath}.tmp`

  const data: PersistedMetrics = {
    version: '1.0',
    generatedAt: new Date().toISOString(),
    projectName: this.config.projectName ?? 'unknown',
    summary: this.getMetricsSummary(),
    queries: this.queries,
  }

  const content = JSON.stringify(data, null, 2)

  try {
    // Write to temp file first
    await Bun.write(tempPath, content)

    // Atomic rename
    const { rename } = await import('node:fs/promises')
    await rename(tempPath, outputPath)

    log.debug(`Metrics persisted to ${outputPath}`, this.verbose)
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    throw new OrchestratorError('FILE_WRITE_ERROR', `Failed to persist metrics: ${errorMessage}`, {
      outputPath,
      error: errorMessage,
    })
  }
}
```

### Log Summary Format

```typescript
logSummary(): void {
  const summary = this.getMetricsSummary()
  const durationStr = formatDuration(summary.totalDurationMs)

  log.info(`SDK Session Complete: $${summary.totalCostUsd.toFixed(4)} total cost, ${summary.totalQueries} queries, ${summary.totalToolCalls} tool calls (${durationStr})`)

  if (summary.byAgent.length > 0) {
    const topAgent = summary.byAgent[0]
    log.info(`Top agent: ${topAgent.agentName} ($${topAgent.totalCostUsd.toFixed(4)}, ${topAgent.invocationCount} invocations)`)
  }
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
  return `${(ms / 60000).toFixed(1)}m`
}
```

### Testing Strategy

**Unit Tests (`__tests__/sdk/metrics.test.ts`):**

```typescript
import { describe, test, expect, beforeEach, spyOn } from 'bun:test'
import {
  createMetricsTracker,
  type MetricsTracker,
  type MetricsSummary,
} from '@/sdk/metrics'
import { log } from '@/logger'
import type { ExecutionMetrics } from '@/sdk/types'

describe('createMetricsTracker', () => {
  test('returns valid tracker object', () => {
    const tracker = createMetricsTracker()

    expect(tracker).toBeDefined()
    expect(typeof tracker.recordQuery).toBe('function')
    expect(typeof tracker.getMetricsSummary).toBe('function')
    expect(typeof tracker.alertIfCostExceeds).toBe('function')
    expect(typeof tracker.persistMetrics).toBe('function')
    expect(typeof tracker.logSummary).toBe('function')
    expect(typeof tracker.reset).toBe('function')
  })

  test('accepts verbose config', () => {
    const tracker = createMetricsTracker({ verbose: true })
    expect(tracker).toBeDefined()
  })
})

describe('recordQuery', () => {
  let tracker: MetricsTracker

  beforeEach(() => {
    tracker = createMetricsTracker()
  })

  test('updates query list', () => {
    const mockMetrics: ExecutionMetrics = {
      sessionId: 'test-session',
      startTime: new Date(),
      endTime: new Date(),
      durationMs: 1000,
      toolCalls: [],
      errors: [],
      totalCostUsd: 0.005,
      tokenUsage: { input: 100, output: 50 },
    }

    tracker.recordQuery(mockMetrics, 'Test prompt')
    const summary = tracker.getMetricsSummary()

    expect(summary.totalQueries).toBe(1)
    expect(summary.totalCostUsd).toBe(0.005)
  })

  test('updates agent metrics when agentName provided', () => {
    const mockMetrics: ExecutionMetrics = {
      sessionId: 'test-session',
      startTime: new Date(),
      endTime: new Date(),
      durationMs: 1000,
      toolCalls: [],
      errors: [],
      totalCostUsd: 0.01,
      tokenUsage: { input: 100, output: 50 },
    }

    tracker.recordQuery(mockMetrics, 'Test prompt', 'dev')
    const summary = tracker.getMetricsSummary()

    expect(summary.byAgent).toHaveLength(1)
    expect(summary.byAgent[0].agentName).toBe('dev')
    expect(summary.byAgent[0].invocationCount).toBe(1)
  })
})

describe('tool metrics aggregation', () => {
  test('calculates success rate correctly', () => {
    const tracker = createMetricsTracker()
    const mockMetrics: ExecutionMetrics = {
      sessionId: 'test-session',
      startTime: new Date(),
      durationMs: 1000,
      toolCalls: [
        { tool: 'Write', input: {}, success: true, latencyMs: 100, timestamp: new Date() },
        { tool: 'Write', input: {}, success: true, latencyMs: 150, timestamp: new Date() },
        { tool: 'Write', input: {}, success: false, latencyMs: 200, timestamp: new Date() },
      ],
      errors: [],
      totalCostUsd: 0.01,
      tokenUsage: { input: 100, output: 50 },
    }

    tracker.recordQuery(mockMetrics, 'Test')
    const summary = tracker.getMetricsSummary()

    const writeTool = summary.byTool.find(t => t.toolName === 'Write')
    expect(writeTool).toBeDefined()
    expect(writeTool?.callCount).toBe(3)
    expect(writeTool?.successCount).toBe(2)
    expect(writeTool?.failureCount).toBe(1)
    // Success rate = 2/3 = 0.666...
    expect(writeTool?.avgLatencyMs).toBeCloseTo(150, 0) // (100+150+200)/3
  })
})

describe('alertIfCostExceeds', () => {
  test('logs warning when threshold exceeded', () => {
    const warnSpy = spyOn(log, 'warn')
    const tracker = createMetricsTracker()

    const mockMetrics: ExecutionMetrics = {
      sessionId: 'test',
      startTime: new Date(),
      durationMs: 1000,
      toolCalls: [],
      errors: [],
      totalCostUsd: 1.5,
      tokenUsage: { input: 100, output: 50 },
    }

    tracker.recordQuery(mockMetrics, 'Test')
    const alerted = tracker.alertIfCostExceeds(1.0)

    expect(alerted).toBe(true)
    expect(warnSpy).toHaveBeenCalled()
  })

  test('returns false when under threshold', () => {
    const tracker = createMetricsTracker()

    const mockMetrics: ExecutionMetrics = {
      sessionId: 'test',
      startTime: new Date(),
      durationMs: 1000,
      toolCalls: [],
      errors: [],
      totalCostUsd: 0.05,
      tokenUsage: { input: 100, output: 50 },
    }

    tracker.recordQuery(mockMetrics, 'Test')
    const alerted = tracker.alertIfCostExceeds(1.0)

    expect(alerted).toBe(false)
  })
})

describe('getMetricsSummary', () => {
  test('returns all expected fields', () => {
    const tracker = createMetricsTracker()
    const summary = tracker.getMetricsSummary()

    expect(summary).toHaveProperty('sessionCount')
    expect(summary).toHaveProperty('startTime')
    expect(summary).toHaveProperty('totalDurationMs')
    expect(summary).toHaveProperty('totalQueries')
    expect(summary).toHaveProperty('totalCostUsd')
    expect(summary).toHaveProperty('totalToolCalls')
    expect(summary).toHaveProperty('tokenUsage')
    expect(summary).toHaveProperty('byAgent')
    expect(summary).toHaveProperty('byTool')
    expect(summary).toHaveProperty('totalErrors')
    expect(summary).toHaveProperty('errorMessages')
  })
})

describe('reset', () => {
  test('clears all tracked state', () => {
    const tracker = createMetricsTracker()

    const mockMetrics: ExecutionMetrics = {
      sessionId: 'test',
      startTime: new Date(),
      durationMs: 1000,
      toolCalls: [{ tool: 'Write', input: {}, success: true, timestamp: new Date() }],
      errors: ['Test error'],
      totalCostUsd: 0.05,
      tokenUsage: { input: 100, output: 50 },
    }

    tracker.recordQuery(mockMetrics, 'Test', 'dev')
    tracker.reset()

    const summary = tracker.getMetricsSummary()
    expect(summary.totalQueries).toBe(0)
    expect(summary.totalCostUsd).toBe(0)
    expect(summary.byAgent).toHaveLength(0)
    expect(summary.byTool).toHaveLength(0)
  })
})
```

### Verification Checklist

Before marking complete, verify:

1. [ ] `src/sdk/metrics.ts` created with all exports
2. [ ] `createMetricsTracker()` returns valid tracker object
3. [ ] `recordQuery()` captures query metrics
4. [ ] `recordQuery()` updates agent metrics when agentName provided
5. [ ] Tool metrics track call count, success rate, avg latency
6. [ ] `getMetricsSummary()` returns complete summary
7. [ ] `alertIfCostExceeds()` logs warning when exceeded
8. [ ] `persistMetrics()` writes to JSON file with atomic write
9. [ ] `loadPersistedMetrics()` reads from JSON file
10. [ ] `logSummary()` outputs formatted summary via log.info
11. [ ] `reset()` clears all tracked state
12. [ ] All tests pass
13. [ ] `bun run typecheck` passes with no errors
14. [ ] No `as` type casting used
15. [ ] No `!` non-null assertions used
16. [ ] All imports use `@/` path alias for cross-module

### Project Structure Notes

**Files to create:**
- `src/sdk/metrics.ts` - Metrics tracking module

**Test files to create:**
- `__tests__/sdk/metrics.test.ts` - Unit tests

**Alignment with project structure:**
- Follows established pattern in `src/sdk/`
- Tests mirror src structure in `__tests__/sdk/`
- Uses `@/` path alias for imports
- No barrel files (direct imports only)

### References

- [Source: epics.md#Story 7.3: Metrics & Cost Tracking]
- [Source: architecture.md#State Persistence - Atomic Writes]
- [Source: architecture.md#Logging Patterns]
- [Source: project-context.md#Critical Implementation Rules]
- [Source: src/sdk/types.ts#ExecutionMetrics]
- [Source: src/sdk/types.ts#ToolCallMetric]
- [Source: src/sdk/hooks.ts#ObservabilityMetricsCollector]
- [Source: src/sdk/orchestrator.ts#OrchestratorResult]
- [Source: 7-2-bmad-agent-definitions.md#Previous Story Intelligence]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
