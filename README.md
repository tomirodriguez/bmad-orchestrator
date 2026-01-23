# bmad-orchestrator

Automated BMAD workflow pipeline orchestrator using Claude Code.

## Features

- **Pipeline Orchestration** - Automated story creation, development, and code review phases
- **Sprint Status Tracking** - YAML-based sprint and story status management
- **Progress Persistence** - Resume interrupted pipelines from where they left off
- **Auto-Commit** - Automatic git commits after story completion
- **SDK Mode** - Claude Agent SDK integration with streaming, metrics, and cost tracking
- **Process Management** - Clean child process handling with no zombie processes

## Prerequisites

- [Bun](https://bun.sh/) runtime (v1.0+)
- [Claude Code CLI](https://docs.anthropic.com/claude-code) installed and in PATH
- `ANTHROPIC_API_KEY` environment variable set

## Installation

```bash
bun install
```

## Usage

### Basic Usage

```bash
# Run pipeline for epic 1
bmad run --epic 1

# Run with verbose output
bmad run --epic 1 --verbose

# Resume from previous progress
bmad run --epic 1 --resume

# Start from a specific story
bmad run --epic 1 --from-story 1-3
```

### CLI Options

| Flag | Description |
|------|-------------|
| `-e, --epic <n>` | Epic number to process (required) |
| `-v, --verbose` | Enable verbose debug output |
| `--on-error <mode>` | Error handling: abort, retry, skip |
| `-r, --resume` | Auto-resume from previous progress |
| `--no-commit` | Disable auto-commit after story completion |
| `-f, --from-story <key>` | Start from specific story (e.g., 1-3) |

### SDK Mode (Recommended)

Enable SDK mode for enhanced features:

```bash
export BMAD_USE_SDK=true
bmad run --epic 1 --verbose
```

SDK mode provides:

- **Real-time Streaming** - See Claude's thinking process as it happens
- **Token & Cost Tracking** - Monitor usage and costs per phase
- **Session ID Tracking** - Track executions for debugging
- **Detailed Error Context** - Rich error information from the SDK

> **⚠️ Deprecation Notice:** CLI mode is deprecated and will be removed in v2.0.0. Enable SDK mode with `BMAD_USE_SDK=true` for the best experience.

## Configuration

The orchestrator reads sprint status from:

```
_bmad-output/implementation-artifacts/sprint-status.yaml
```

This file tracks epic and story progress across pipeline executions.

## Development

```bash
# Run tests
bun test

# Type checking
bun run typecheck

# Run directly (dev mode)
bun run dev run --epic 1

# Build
bun run build
```

## License

MIT
