# SDK Migration Guide

## Overview

bmad-orchestrator has migrated from CLI-based Claude Code invocation to the Claude Agent SDK for improved observability and control. This guide explains the differences, benefits, and how to transition.

## Key Differences

| Feature | CLI Mode | SDK Mode |
|---------|----------|----------|
| Execution | Bun.spawn + stdout parsing | Native SDK query() |
| Streaming | stdout pipe | Native message events |
| Cost Tracking | Not available | Per-query metrics |
| Session Tracking | Not available | Session IDs |
| Error Context | Exit code only | Detailed SDK errors |
| Status | **Deprecated** | **Recommended** |

## Benefits of SDK Mode

### 1. Real-time Streaming

See Claude's thinking process as it happens:

```bash
bmad run --epic 1 --verbose
```

In verbose mode, you'll see message types as they stream:
- `text` - Claude's written responses
- `tool_use` - Tool calls being made
- `result` - Final results

### 2. Cost Tracking

Monitor token usage and costs per phase:

```
Phase: create-story
  Input tokens: 12,450
  Output tokens: 3,210
  Cost: $0.0234

Pipeline Total:
  Total cost: $0.0892
```

### 3. Session IDs

Track executions for debugging and observability:

```
Session ID: sess_abc123
```

### 4. Detailed Error Context

SDK mode provides rich error information:

```typescript
{
  errorType: 'tool_error',
  message: 'File not found: src/missing.ts',
  phase: 'dev-story',
  sessionId: 'sess_abc123'
}
```

## How to Enable SDK Mode

### Environment Variable

```bash
# Enable for current session
export BMAD_USE_SDK=true

# Run the orchestrator
bmad run --epic 1 --verbose
```

### Persistent Configuration

Add to your shell profile (`~/.bashrc`, `~/.zshrc`):

```bash
export BMAD_USE_SDK=true
```

Or create a `.env` file in the project root:

```
BMAD_USE_SDK=true
```

### Accepted Values

The `BMAD_USE_SDK` variable accepts:
- `true`, `1`, `yes` (case-insensitive) → SDK mode enabled
- Any other value or unset → CLI mode (deprecated)

## Verifying SDK Mode

### Check Executor Mode

In verbose output, look for:

```
[INFO] Executor mode: SDK
```

vs:

```
[INFO] Executor mode: CLI
```

### SDK-specific Output

SDK mode shows:
- `[DEBUG] SDK: message type: text`
- `[DEBUG] SDK: message type: tool_use`
- `SDK Summary - $X.XXXX total cost`
- Session IDs in phase completion messages

## Troubleshooting

### SDK Not Working

1. Verify environment variable is set:
   ```bash
   echo $BMAD_USE_SDK
   # Should output: true
   ```

2. Check for typos - it must be exactly `BMAD_USE_SDK`

3. Ensure you're running from the correct shell session

### No Streaming Output

1. Add the `--verbose` flag:
   ```bash
   bmad run --epic 1 --verbose
   ```

2. SDK streaming only shows in verbose mode by design

### Missing Metrics

1. Metrics are only available in SDK mode
2. Check `PipelineResult.metrics` for accumulated data
3. Verify SDK mode is active via "Executor mode: SDK" log

### Claude Code Not Found

Ensure Claude Code CLI is installed and in your PATH:

```bash
which claude
# Should return a path
```

## Migration Timeline

| Version | CLI Mode Status | SDK Mode Status |
|---------|-----------------|-----------------|
| v1.x (Current) | Deprecated (functional) | Available & Recommended |
| v2.0.0 (Future) | **Removed** | Required |

### Deprecation Warning

When running in CLI mode, you'll see:

```
[WARN] CLI mode is deprecated and will be removed in v2.0.0.
Set BMAD_USE_SDK=true for SDK mode with streaming, metrics, and better error handling.
```

This warning appears once per pipeline execution.

## Session ID Tracking

### Current Behavior

The SDK provides unique session IDs per query. Due to SDK API design:

- Each phase (create-story, dev-story, code-review) gets a new session ID
- Session IDs are tracked in metrics for observability
- Cross-phase session continuity is not yet supported

### Example Metrics Output

```typescript
{
  phases: {
    'create-story': {
      sessionId: 'sess_abc123',
      inputTokens: 5000,
      outputTokens: 1500,
      cost: 0.0234
    },
    'dev-story': {
      sessionId: 'sess_def456',
      inputTokens: 12000,
      outputTokens: 8000,
      cost: 0.0456
    }
  },
  totals: {
    cost: 0.0690,
    inputTokens: 17000,
    outputTokens: 9500
  }
}
```

## Code Examples

### Checking Mode Programmatically

```typescript
import { isSDKModeEnabled } from '@/executor/factory'

if (isSDKModeEnabled()) {
  console.log('Running in SDK mode')
} else {
  console.log('Running in CLI mode (deprecated)')
}
```

### Creating an Executor

```typescript
import { createExecutor } from '@/executor/factory'

// Automatically uses BMAD_USE_SDK env var
const executor = createExecutor({ verbose: true })

// Execute a prompt
for await (const message of executor.execute('Hello')) {
  console.log(message.type, message.content)
}
```

## Questions?

For issues or questions about the SDK migration:

1. Check this guide first
2. Review the CHANGELOG.md for recent changes
3. Open an issue on the project repository
