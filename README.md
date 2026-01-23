# bmad-orchestrator

Automated BMAD workflow pipeline orchestrator that uses Claude to process development stories through three phases: story creation, development, and code review.

## What It Does

The orchestrator reads your sprint status file and automatically processes stories by invoking Claude through the [Claude Agent SDK](https://github.com/anthropics/claude-agent-sdk). Each story flows through:

1. **Create Story** - Generates story specifications and files
2. **Dev Story** - Implements the story according to specs
3. **Code Review** - Reviews and validates the implementation

The pipeline tracks progress, handles errors with configurable retry logic, and auto-commits completed work.

## Prerequisites

Before using the orchestrator, ensure you have:

- **[Bun](https://bun.sh/)** v1.0+ installed
  ```bash
  curl -fsSL https://bun.sh/install | bash
  ```

- **[Claude Code CLI](https://docs.anthropic.com/claude-code)** installed and in PATH
  ```bash
  # Verify installation
  which claude
  ```

- **Anthropic API Key** set as environment variable
  ```bash
  export ANTHROPIC_API_KEY=sk-ant-your-key-here
  ```

## Quick Start

### 1. Install dependencies

```bash
bun install
```

### 2. Create configuration file

```bash
bun run dev init
```

This creates `bmad-orchestrator.config.json` with default settings.

### 3. Edit configuration

```json
{
  "epic": 1,
  "fromStory": null,
  "verbose": false,
  "onError": "abort",
  "autoCommit": true,
  "resume": false
}
```

### 4. Run the pipeline

```bash
bun run dev run
```

## Configuration Reference

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `epic` | `number \| null` | `null` | Epic to process. `null` processes all epics |
| `fromStory` | `string \| null` | `null` | Start from specific story (e.g., `"1-3"`) |
| `verbose` | `boolean` | `false` | Enable debug output |
| `onError` | `string` | `"abort"` | Error mode: `"abort"`, `"retry"`, `"skip"` |
| `autoCommit` | `boolean` | `true` | Git commit after story completion |
| `resume` | `boolean` | `false` | Auto-resume without prompting |

### Example Configurations

**Process all epics:**
```json
{
  "epic": null,
  "verbose": true
}
```

**Resume a specific epic from a story:**
```json
{
  "epic": 2,
  "fromStory": "2-3",
  "resume": true
}
```

**Skip errors and continue:**
```json
{
  "epic": 1,
  "onError": "skip",
  "autoCommit": false
}
```

## CLI Commands

### `init`

Creates a new configuration file with defaults.

```bash
bun run dev init           # Interactive if file exists
bun run dev init --force   # Overwrite without prompting
```

### `run`

Executes the pipeline using your configuration file.

```bash
bun run dev run
```

The `run` command:
1. Loads `bmad-orchestrator.config.json` from current directory
2. Reads sprint status from `_bmad-output/implementation-artifacts/sprint-status.yaml`
3. Processes stories through create → dev → review phases
4. Updates sprint status and commits (if enabled)

## Pipeline Phases

### Story Status Flow

Stories progress through these statuses:

```
backlog → ready-for-dev → in-progress → review → done
```

Each status maps to a starting phase:

| Status | Starts At |
|--------|-----------|
| `backlog` | create-story |
| `ready-for-dev` | dev-story |
| `in-progress` | dev-story |
| `review` | code-review |
| `done` | skipped |

### Phase Details

**Create Story (`create-story`)**
- Invokes the BMAD create-story skill
- Generates story specifications
- Updates status to `ready-for-dev`

**Dev Story (`dev-story`)**
- Invokes the BMAD dev-story skill
- Implements code according to story specs
- Updates status to `review`

**Code Review (`code-review`)**
- Invokes the BMAD code-review skill
- Validates implementation
- Updates status to `done`

## SDK Mode

The orchestrator uses the Claude Agent SDK by default, providing:

- **Real-time Streaming** - See Claude's responses as they happen
- **Cost Tracking** - Monitor token usage and costs per phase
- **Session IDs** - Track executions for debugging
- **Rich Errors** - Detailed error context from the SDK

To explicitly enable (if needed):
```bash
export BMAD_USE_SDK=true
```

> **Note:** CLI mode is deprecated and will be removed in v2.0.0.

## Sprint Status File

The orchestrator reads and updates:

```
_bmad-output/implementation-artifacts/sprint-status.yaml
```

Example structure:
```yaml
epics:
  1:
    name: "Core Setup"
    status: "in-progress"
    stories:
      1-1:
        name: "Project initialization"
        status: "done"
      1-2:
        name: "CLI framework"
        status: "ready-for-dev"
```

## Progress & Resume

The orchestrator saves progress after each phase. If interrupted:

1. Run again with same config
2. You'll be prompted to resume or start fresh
3. Set `"resume": true` in config to auto-resume

A lock file (`.bmad-orchestrator.lock`) prevents concurrent runs.

## Error Handling

Three error modes are available:

| Mode | Behavior |
|------|----------|
| `abort` | Stop pipeline on first error |
| `retry` | Retry up to 3 times with backoff |
| `skip` | Skip failed story, continue to next |

## Development

```bash
# Run tests
bun test

# Type checking
bun run typecheck

# Format code
bun run format

# Lint
bun run lint

# Build for production
bun run build
```

## Project Structure

```
src/
├── cli.ts              # CLI entry point (init, run commands)
├── config/             # Configuration loading and validation
├── pipeline/           # Core orchestration logic
├── progress/           # Execution persistence and resume
├── sprint/             # Sprint status management
├── executor/           # Claude execution (SDK/CLI modes)
├── sdk/                # Claude Agent SDK integration
└── git/                # Auto-commit functionality
```

## Troubleshooting

**"Bun not found"**
```bash
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc  # or ~/.zshrc
```

**"Claude Code CLI not found"**
- Install from https://docs.anthropic.com/claude-code
- Ensure it's in your PATH

**"ANTHROPIC_API_KEY not set"**
```bash
export ANTHROPIC_API_KEY=sk-ant-your-key-here
```

**"Config file not found"**
```bash
bun run dev init
```

**"Sprint status not found"**
- Ensure `_bmad-output/implementation-artifacts/sprint-status.yaml` exists
- Run BMAD sprint planning workflow first

## License

MIT
