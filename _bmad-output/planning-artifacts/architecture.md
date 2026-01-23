---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
inputDocuments:
  - prd.md
  - product-brief-bmad-orchestrator-2026-01-21.md
  - research/technical-bmad-orchestrator-feasibility-research-2026-01-21.md
workflowType: 'architecture'
project_name: 'bmad-orchestrator'
user_name: 'Tomi'
date: '2026-01-22'
lastStep: 8
status: 'complete'
completedAt: '2026-01-22'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
26 FRs organizados en 7 categorías:
- **Pipeline Execution (FR1-5):** Spawning de instancias frescas de Claude Code para cada workflow (Create Story, Dev Story, Code Review)
- **Sprint Status Management (FR6-9):** YAML-based state tracking con sprint-status.yaml
- **State Persistence (FR10-13):** Pause/resume capability, progress.txt tracking
- **Process Lifecycle (FR14-17):** CRÍTICO - signal handling, subprocess management, cleanup garantizado
- **CLI Interface (FR18-21):** `run` command con flags --epic, --from-story, --with-epic-prep
- **Version Control (FR22-23):** Auto-commit después de cada story completada
- **Observability (FR24-26):** Progress logging, phase transitions

**Non-Functional Requirements:**
- **Reliability (NFR1-4):** No crashes, error capture, state persistence, resume exacto
- **Integration (NFR5-9):** Claude Code CLI compatibility, YAML integrity, Git conventions, BMAD workflow invocation

**Scale & Complexity:**

- Primary domain: CLI Tool / Developer Tooling
- Complexity level: LOW-MEDIUM
- Project context: Greenfield
- Estimated architectural components: 6-8 modules

### Technical Constraints & Dependencies

1. **Claude Code CLI** - Dependencia externa, versión actual
2. **BMAD Workflows** - Invocación correcta de /bmad:bmm:workflows:*
3. **File System** - sprint-status.yaml, progress.txt, story files
4. **Git** - Para auto-commits
5. **Process Management** - OS signals, subprocess lifecycle

### Cross-Cutting Concerns Identified

1. **Process Cleanup** - Todos los exit paths deben garantizar cleanup de procesos hijos
2. **Error Handling** - Estrategias consistentes (retry/skip/abort) en todo el pipeline
3. **State Consistency** - Atomic writes para evitar corrupción de YAML
4. **Logging** - Observabilidad uniforme en todas las fases

## Starter Template Evaluation

### Primary Technology Domain

CLI Tool / Developer Tooling - Automatización headless de workflows BMAD

### Starter Options Considered

| Opción | Descripción | Decisión |
|--------|-------------|----------|
| Bunli Framework | CLI framework completo para Bun | Descartado - overhead innecesario |
| create-cli-app | Template Bun + Commander | Descartado - estructura predefinida limita control |
| bun init + manual | Setup mínimo con control total | ✅ Seleccionado |

### Selected Starter: Manual Setup with Bun

**Rationale for Selection:**
- Control total sobre subprocess management (crítico para process cleanup)
- Alineación con patrones validados de Ralph TUI
- Sin dependencias de frameworks CLI que podrían complicar signal handling
- Bun.spawn() ofrece 60% mejor performance que Node.js child_process

**Initialization Command:**

```bash
mkdir bmad-orchestrator && cd bmad-orchestrator
bun init -y
bun add commander yaml zod
bun add -D typescript @types/node
```

### Architectural Decisions Provided by Starter

**Language & Runtime:**
- Bun 1.x como runtime (fast startup, native TypeScript)
- TypeScript con strict mode

**CLI Framework:**
- Commander.js para parsing de argumentos y subcomandos

**Configuration:**
- Zod para validación de schemas
- YAML parser para sprint-status.yaml

**Build Tooling:**
- Bun bundler nativo (sin necesidad de esbuild/tsup)
- Single executable compilation disponible

**Process Management:**
- Bun.spawn() para subprocess spawning
- Native signal handling con process.on('SIGINT', ...)

**Note:** Project initialization using this approach should be the first implementation story.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**
- Project structure (feature-based)
- Subprocess spawning pattern (Bun.spawn)
- State persistence format (YAML + progress.txt)

**Important Decisions (Shape Architecture):**
- Completion detection strategy
- Error handling modes
- Logging approach

**Deferred Decisions (Post-MVP):**
- TUI interface
- Parallel story execution
- Custom prompt injection

### Project Structure

**Decision:** Feature-based organization

```
src/
├── cli.ts              # Entry point, Commander setup
├── config/
│   ├── schema.ts       # Zod schemas
│   └── loader.ts       # Config loading
├── sprint/
│   ├── status-manager.ts   # Read/write sprint-status.yaml
│   └── story-selector.ts   # Next story selection logic
├── pipeline/
│   ├── orchestrator.ts     # Main pipeline loop
│   ├── create-story.ts     # Phase 1 handler
│   ├── dev-story.ts        # Phase 2 handler
│   └── code-review.ts      # Phase 3 handler
├── executor/
│   ├── claude.ts           # Bun.spawn wrapper for Claude Code
│   └── completion.ts       # Completion detection
└── templates/
    ├── create-story.hbs    # Prompt templates
    ├── dev-story.hbs
    └── code-review.hbs
```

**Rationale:** Feature-based groups by responsibility without artificial layers. Appropriate for project scale (~6-8 modules). Migration path to clean architecture exists if needed.

### Completion Detection

**Decision:** Token-based (MVP)

**Implementation:**
```typescript
const COMPLETE_PATTERN = /<promise>\s*COMPLETE\s*<\/promise>/i;
const isComplete = COMPLETE_PATTERN.test(stdout);
```

**Rationale:** Simplest approach for MVP. Hybrid (token + file watching) can be added later as fallback without significant refactoring.

**Future Enhancement:** Add sprint-status.yaml watching as validation/fallback.

### Error Handling Strategy

**Decision:** Configurable via CLI flag

**Flag:** `--on-error <mode>`

| Mode | Behavior | Use Case |
|------|----------|----------|
| `abort` (default) | Stop pipeline, exit with error | Safe default, manual intervention |
| `retry` | Retry up to 3x with exponential backoff | Transient failures |
| `skip` | Log warning, continue to next story | Batch processing priority |

**Retry Backoff Formula:** `baseMs * 3^attempt` (aligned with Ralph TUI)

### Logging & Output

**Decision:** Dual-mode logging

**Our Logging (always on):**
```
[12:01:03] Epic 1: Starting...
[12:01:05] Story 1-1: Create Story phase
[12:15:22] Story 1-1: Dev Story phase
[12:45:10] Story 1-1: Code Review phase
[12:52:33] Story 1-1: ✓ Complete
```

**Claude Streaming (--verbose):**
- Real-time stdout from Claude Code subprocess
- Piped directly via `proc.stdout.on('data', ...)`

### Process Management

**Decision:** Bun.spawn with guaranteed cleanup

**Critical Requirements (from PRD):**
- Signal handling: SIGINT, SIGTERM, SIGKILL
- Process group tracking
- No zombie processes

**Implementation Pattern:**
```typescript
const childPids: Set<number> = new Set();

process.on('SIGINT', () => cleanup());
process.on('SIGTERM', () => cleanup());

function cleanup() {
  for (const pid of childPids) {
    process.kill(pid, 'SIGTERM');
  }
  process.exit(0);
}
```

### State Persistence

**Decision:** File-based with atomic writes

| File | Purpose | Format |
|------|---------|--------|
| `sprint-status.yaml` | Story states (BMAD standard) | YAML |
| `progress.txt` | Current execution state | Plain text |
| `.bmad-orchestrator.lock` | Prevent concurrent runs | PID + timestamp |

**Atomic Write Pattern:** Write to temp file, then rename (prevents corruption on crash).

### Decision Impact Analysis

**Implementation Sequence:**
1. Project init + structure setup
2. Config loading (Zod schemas)
3. Sprint status manager (YAML read/write)
4. Claude executor (Bun.spawn wrapper)
5. Pipeline orchestrator (main loop)
6. CLI interface (Commander setup)

**Cross-Component Dependencies:**
- Executor depends on Config (for Claude Code path)
- Pipeline depends on Sprint Manager + Executor
- CLI depends on Pipeline + Config

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined

**Critical Conflict Points Identified:** 5 áreas donde agentes AI podrían tomar decisiones diferentes

### Naming Patterns

**File & Folder Naming:**
- Files: `kebab-case.ts` (ej: `status-manager.ts`, `story-selector.ts`)
- Folders: `kebab-case/` (ej: `sprint/`, `pipeline/`)
- Test files: `*.test.ts` (ej: `status-manager.test.ts`)

**Code Naming (TypeScript standard):**
- Functions/variables: `camelCase` (ej: `getNextStory`, `storyKey`)
- Types/Interfaces: `PascalCase` (ej: `StoryStatus`, `PipelineConfig`)
- Constants: `SCREAMING_SNAKE_CASE` (ej: `COMPLETE_PATTERN`, `MAX_RETRIES`)

**Examples:**
```typescript
// Good
import { StoryStatus } from './types';
const storyKey = getNextStory();
const MAX_RETRIES = 3;

// Bad
import { story_status } from './Types';
const story_key = GetNextStory();
```

### Structure Patterns

**Test Organization:**
```
__tests__/
├── sprint/
│   ├── status-manager.test.ts
│   └── story-selector.test.ts
├── pipeline/
│   └── orchestrator.test.ts
└── executor/
    └── claude.test.ts
```

**Import Path Aliases:**
- Configure `@/` alias pointing to `src/`
- Always use aliases for cross-module imports
- Relative imports only within same folder

**tsconfig.json paths:**
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

**Import Examples:**
```typescript
// Good - alias for cross-module
import { SprintStatus } from '@/sprint/status-manager';
import { executePhase } from '@/executor/claude';

// Good - relative within same module
import { StorySelector } from './story-selector';

// Bad - relative cross-module
import { SprintStatus } from '../sprint/status-manager';
```

### Error Handling Patterns

**Typed Error Classes:**
```typescript
// src/errors.ts
export class OrchestratorError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'OrchestratorError';
  }
}

export type ErrorCode =
  | 'NO_STORIES'
  | 'SPRINT_STATUS_NOT_FOUND'
  | 'CLAUDE_SPAWN_FAILED'
  | 'PHASE_TIMEOUT'
  | 'YAML_PARSE_ERROR';
```

**Usage Pattern:**
```typescript
// Good
throw new OrchestratorError('NO_STORIES', 'No stories found in backlog', { epic: 1 });

// Bad
throw new Error('No stories found');
```

### Logging Patterns

**Log Format (Leveled):**
```
[LEVEL][HH:MM:SS] Message
```

**Log Levels:**
| Level | Use Case | Example |
|-------|----------|---------|
| `INFO` | Normal flow | `[INFO][12:01:03] Story 1-1: Create Story phase` |
| `WARN` | Recoverable issues | `[WARN][12:01:03] Retry 1/3 for story 1-1` |
| `ERROR` | Failures | `[ERROR][12:01:03] Phase failed: CLAUDE_SPAWN_FAILED` |
| `DEBUG` | Verbose (--verbose) | `[DEBUG][12:01:03] Claude stdout: ...` |

**Logger Implementation:**
```typescript
// src/logger.ts
export const log = {
  info: (msg: string) => console.log(`[INFO][${timestamp()}] ${msg}`),
  warn: (msg: string) => console.log(`[WARN][${timestamp()}] ${msg}`),
  error: (msg: string) => console.error(`[ERROR][${timestamp()}] ${msg}`),
  debug: (msg: string, verbose: boolean) => {
    if (verbose) console.log(`[DEBUG][${timestamp()}] ${msg}`);
  }
};
```

### Process Patterns

**Subprocess Lifecycle:**
1. Register PID immediately after spawn
2. Always unregister on process exit (success or failure)
3. Cleanup handler kills all registered PIDs

**YAML Operations:**
- Always use atomic writes (write to temp, then rename)
- Parse with error handling, throw typed error on failure
- Validate schema with Zod before write

### Enforcement Guidelines

**All AI Agents MUST:**
- Use kebab-case for all new files and folders
- Use path aliases (`@/`) for cross-module imports
- Throw `OrchestratorError` with appropriate error code
- Use the leveled logger, never raw `console.log`
- Place tests in `__tests__/` mirroring src structure

**Pattern Verification:**
- TypeScript compiler will catch import issues
- ESLint can enforce naming conventions (future)
- Code review phase validates pattern adherence

## Project Structure & Boundaries

### Complete Project Directory Structure

```
bmad-orchestrator/
├── README.md
├── package.json
├── tsconfig.json
├── .gitignore
├── .env.example
├── src/
│   ├── cli.ts                      # Entry point, Commander setup
│   ├── errors.ts                   # OrchestratorError class + ErrorCode type
│   ├── logger.ts                   # Leveled logger implementation
│   ├── types.ts                    # Shared types (Story, Phase, Config, etc.)
│   ├── config/
│   │   ├── schema.ts               # Zod schemas for all config types
│   │   └── loader.ts               # Config loading from files + env
│   ├── sprint/
│   │   ├── status-manager.ts       # Read/write sprint-status.yaml
│   │   ├── story-selector.ts       # Next story selection logic
│   │   └── types.ts                # Sprint-specific types
│   ├── pipeline/
│   │   ├── orchestrator.ts         # Main pipeline loop
│   │   ├── create-story.ts         # Phase 1: Create Story handler
│   │   ├── dev-story.ts            # Phase 2: Dev Story handler
│   │   ├── code-review.ts          # Phase 3: Code Review handler
│   │   └── types.ts                # Pipeline-specific types
│   ├── executor/
│   │   ├── claude.ts               # Bun.spawn wrapper for Claude Code
│   │   ├── completion.ts           # Token-based completion detection
│   │   ├── process-manager.ts      # PID tracking + cleanup
│   │   └── types.ts                # Executor-specific types
│   ├── git/
│   │   └── auto-commit.ts          # Git auto-commit after story completion
│   └── templates/
│       ├── create-story.hbs        # Prompt template for Phase 1
│       ├── dev-story.hbs           # Prompt template for Phase 2
│       └── code-review.hbs         # Prompt template for Phase 3
├── __tests__/
│   ├── sprint/
│   │   ├── status-manager.test.ts
│   │   └── story-selector.test.ts
│   ├── pipeline/
│   │   └── orchestrator.test.ts
│   ├── executor/
│   │   ├── claude.test.ts
│   │   └── completion.test.ts
│   └── fixtures/
│       ├── sprint-status.yaml      # Sample sprint status for tests
│       └── story-files/            # Sample story files
└── dist/                           # Build output (gitignored)
```

### Architectural Boundaries

**Process Boundary (Critical):**
```
┌─────────────────────────────────────────────────────────┐
│                    bmad-orchestrator                     │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   │
│  │   CLI       │──▶│  Pipeline   │──▶│  Executor   │   │
│  │ (Commander) │   │(Orchestrator)│   │(Bun.spawn)  │   │
│  └─────────────┘   └─────────────┘   └──────┬──────┘   │
│                                              │          │
│                                   ┌──────────▼────────┐ │
│                                   │  Claude Code      │ │
│                                   │  (subprocess)     │ │
│                                   └───────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

**File System Boundary:**
```
Project Directory (cwd)
├── _bmad-output/
│   └── implementation-artifacts/
│       └── sprint-status.yaml     ← Read/Write by Sprint Manager
├── progress.txt                   ← Read/Write by Pipeline
└── .bmad-orchestrator.lock        ← Created by Process Manager
```

**Module Communication:**

| From | To | Method |
|------|----|--------|
| CLI | Pipeline | Function call (runPipeline) |
| Pipeline | Sprint Manager | Function call (getNextStory, updateStatus) |
| Pipeline | Executor | Function call (executePhase) |
| Executor | Claude Code | Bun.spawn (subprocess) |
| Executor | Process Manager | Register/unregister PIDs |

### Requirements to Structure Mapping

**FR Categories → Modules:**

| FR Category | Module | Key Files |
|-------------|--------|-----------|
| Pipeline Execution (FR1-5) | `pipeline/` | orchestrator.ts, create-story.ts, dev-story.ts, code-review.ts |
| Sprint Status (FR6-9) | `sprint/` | status-manager.ts, story-selector.ts |
| State Persistence (FR10-13) | `pipeline/` | orchestrator.ts (progress.txt handling) |
| Process Lifecycle (FR14-17) | `executor/` | claude.ts, process-manager.ts |
| CLI Interface (FR18-21) | root | cli.ts |
| Version Control (FR22-23) | `git/` | auto-commit.ts |
| Observability (FR24-26) | root | logger.ts |

### Integration Points

**Claude Code Integration:**
```typescript
// src/executor/claude.ts
// Spawns Claude Code with:
// - --print (non-interactive)
// - --dangerously-skip-permissions (autonomous)
// - Prompt via stdin
// - cwd = project directory (inherits BMAD config)
```

**BMAD Workflow Invocation:**
```typescript
// Prompt templates invoke BMAD skills:
// - /bmad:bmm:workflows:create-story
// - /bmad:bmm:workflows:dev-story
// - /bmad:bmm:workflows:code-review
```

### File Organization Patterns

**Configuration Files:**
- `package.json` - Dependencies, scripts, bin entry
- `tsconfig.json` - TypeScript config with `@/` path alias
- `.env.example` - Environment variable template

**Source Organization:**
- Entry point: `src/cli.ts`
- Shared: `src/errors.ts`, `src/logger.ts`, `src/types.ts`
- Features: `src/{feature}/` with own `types.ts` if needed

**Test Organization:**
- Mirror src structure in `__tests__/`
- Fixtures in `__tests__/fixtures/`
- Use Bun's built-in test runner

### Development Workflow

**Scripts (package.json):**
```json
{
  "scripts": {
    "dev": "bun run src/cli.ts",
    "build": "bun build src/cli.ts --outdir dist --target bun",
    "test": "bun test",
    "typecheck": "tsc --noEmit"
  },
  "bin": {
    "bmad-orchestrator": "./dist/cli.js"
  }
}
```

**Development Flow:**
1. `bun run dev run --epic 1` - Run directly
2. `bun test` - Run tests
3. `bun run build` - Build for distribution

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility:**
All technology choices validated as compatible:
- Bun 1.x + TypeScript + Commander.js + Zod work together seamlessly
- Bun.spawn() patterns align with signal handling requirements
- File-based state (YAML) compatible with atomic write patterns

**Pattern Consistency:**
- Naming conventions (kebab-case files, camelCase code) consistent throughout
- Import aliases (@/) properly supported by Bun + tsconfig
- Typed errors align with TypeScript strict mode

**Structure Alignment:**
- Feature-based structure supports all defined modules
- Test organization compatible with Bun test runner
- Integration points properly defined between modules

### Requirements Coverage Validation ✅

**Functional Requirements (26 FRs):**
All functional requirements mapped to specific architectural components:
- FR1-5 (Pipeline): `pipeline/` + `executor/` modules
- FR6-9 (Sprint Status): `sprint/status-manager.ts`
- FR10-13 (State): progress.txt + atomic writes
- FR14-17 (Process Lifecycle): `executor/process-manager.ts`
- FR18-21 (CLI): `cli.ts` + Commander.js
- FR22-23 (Git): `git/auto-commit.ts`
- FR24-26 (Observability): `logger.ts`

**Non-Functional Requirements (9 NFRs):**
All NFRs architecturally addressed:
- Reliability: Typed errors + signal handling + atomic writes
- Integration: Bun.spawn patterns + YAML integrity + BMAD workflow invocation

### Implementation Readiness Validation ✅

**Decision Completeness:**
- Technology stack fully specified with versions
- Implementation patterns documented with good/bad examples
- Error codes and log levels defined
- All conflict points addressed

**Structure Completeness:**
- Complete directory tree with ~25 files
- Each file has documented purpose
- Module boundaries clearly defined
- Requirements mapped to specific files

### Architecture Completeness Checklist

**✅ Requirements Analysis**
- [x] Project context thoroughly analyzed (26 FRs, 9 NFRs)
- [x] Scale and complexity assessed (LOW-MEDIUM)
- [x] Technical constraints identified (5 constraints)
- [x] Cross-cutting concerns mapped (4 concerns)

**✅ Architectural Decisions**
- [x] Critical decisions documented (structure, subprocess, state)
- [x] Technology stack fully specified (Bun, TypeScript, Commander, Zod)
- [x] Integration patterns defined (Bun.spawn, YAML ops)
- [x] Error handling modes defined (abort/retry/skip)

**✅ Implementation Patterns**
- [x] Naming conventions established (kebab-case, camelCase, PascalCase)
- [x] Structure patterns defined (feature-based, __tests__/)
- [x] Communication patterns specified (module communication table)
- [x] Process patterns documented (subprocess lifecycle, cleanup)

**✅ Project Structure**
- [x] Complete directory structure defined
- [x] Component boundaries established (diagram)
- [x] Integration points mapped (Claude Code, BMAD workflows)
- [x] Requirements to structure mapping complete

### Architecture Readiness Assessment

**Overall Status:** READY FOR IMPLEMENTATION

**Confidence Level:** HIGH

**Key Strengths:**
- Clear process management patterns (critical for reliability)
- Well-defined error handling with typed errors
- Simple, appropriate structure for project scale
- Good alignment with PRD requirements

**Areas for Future Enhancement:**
- CI/CD pipeline (post-MVP)
- ESLint configuration
- TUI interface
- Parallel story execution

### Implementation Handoff

**AI Agent Guidelines:**
- Follow all architectural decisions exactly as documented
- Use implementation patterns consistently across all components
- Respect project structure and boundaries
- Refer to this document for all architectural questions
- Use kebab-case for files, @/ imports, OrchestratorError for errors

**First Implementation Priority:**
```bash
bun init -y
bun add commander yaml zod
bun add -D typescript @types/node
```

Then create the directory structure and implement in this order:
1. `src/errors.ts` + `src/logger.ts` + `src/types.ts`
2. `src/config/` (schemas, loader)
3. `src/sprint/` (status-manager, story-selector)
4. `src/executor/` (claude, completion, process-manager)
5. `src/pipeline/` (orchestrator, phase handlers)
6. `src/cli.ts` (Commander setup)

## Architecture Completion Summary

### Workflow Completion

**Architecture Decision Workflow:** COMPLETED ✅
**Total Steps Completed:** 8
**Date Completed:** 2026-01-22
**Document Location:** `_bmad-output/planning-artifacts/architecture.md`

### Final Architecture Deliverables

**Complete Architecture Document**
- All architectural decisions documented with specific versions
- Implementation patterns ensuring AI agent consistency
- Complete project structure with all files and directories
- Requirements to architecture mapping
- Validation confirming coherence and completeness

**Implementation Ready Foundation**
- 12+ architectural decisions made
- 5 implementation pattern categories defined
- 7 architectural modules specified
- 35 requirements fully supported (26 FRs + 9 NFRs)

**AI Agent Implementation Guide**
- Technology stack with verified versions
- Consistency rules that prevent implementation conflicts
- Project structure with clear boundaries
- Integration patterns and communication standards

### Quality Assurance Checklist

**✅ Architecture Coherence**
- [x] All decisions work together without conflicts
- [x] Technology choices are compatible
- [x] Patterns support the architectural decisions
- [x] Structure aligns with all choices

**✅ Requirements Coverage**
- [x] All functional requirements are supported
- [x] All non-functional requirements are addressed
- [x] Cross-cutting concerns are handled
- [x] Integration points are defined

**✅ Implementation Readiness**
- [x] Decisions are specific and actionable
- [x] Patterns prevent agent conflicts
- [x] Structure is complete and unambiguous
- [x] Examples are provided for clarity

---

**Architecture Status:** READY FOR IMPLEMENTATION ✅

**Next Phase:** Begin implementation using the architectural decisions and patterns documented herein.

**Document Maintenance:** Update this architecture when major technical decisions are made during implementation.

---

## TUI Feature Architecture (Extension)

_Added: 2026-01-23 | Feature: Terminal User Interface for progress visualization_

### Feature Overview

**Goal:** Add a visual terminal interface to track story/epic progress with interactive controls.

**Scope:**
- Visual dashboard showing current epic, stories, and status
- Keyboard controls: Pause, Resume, Quit
- Two display modes: Single Epic view, All Epics view
- Optional: runs alongside classic output mode

### TUI Technology Decision

**Decision:** Ink (React for CLI)

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| [Ink](https://github.com/vadimdemedes/ink) | React-based, TypeScript native, mature ecosystem, used by Yarn/Prisma/Gatsby | Requires React knowledge | ✅ Selected |
| Blessed | Feature-rich, low-level control | Outdated, poor TS support, complex API | ❌ Rejected |
| OpenTUI | Modern, React-like | Less mature, smaller ecosystem | ❌ Rejected |
| Raw ANSI | No dependencies | Too low-level, maintenance burden | ❌ Rejected |

**Rationale:**
- Full TypeScript support with shipped type definitions
- Compatible with Bun runtime
- [@inkjs/ui](https://github.com/vadimdemedes/ink-ui) provides ready-made components (spinners, progress bars, select inputs)
- Component model aligns with existing React ecosystem knowledge
- Battle-tested by major projects (Yarn, Prisma, Gatsby, Shopify)

**Dependencies to add:**
```bash
bun add ink ink-spinner react @inkjs/ui
bun add -D @types/react
```

### TUI Project Structure

**New directory:** `src/ui/`

```
src/ui/
├── index.tsx                 # TUI entry point, Ink render()
├── app.tsx                   # Root App component with layout
├── components/
│   ├── dashboard.tsx         # Main dashboard layout
│   ├── epic-progress.tsx     # Epic progress display (single/all modes)
│   ├── story-list.tsx        # Story list with status indicators
│   ├── status-bar.tsx        # Bottom bar with controls hint
│   ├── metrics-panel.tsx     # Cost/tokens/duration display
│   └── output-panel.tsx      # Optional: agent response output
├── hooks/
│   ├── use-pipeline-state.ts # State management for pipeline
│   └── use-keyboard.ts       # Keyboard shortcut handling
├── types.ts                  # TUI-specific types
└── theme.ts                  # Color/style configuration
```

### Pipeline Integration Architecture

**Pattern:** Event-based communication via callbacks

The TUI needs to observe pipeline state changes without modifying the core orchestrator logic.

**New interface:** `PipelineEventEmitter`

```typescript
// src/pipeline/events.ts
export type PipelineEvent =
  | { type: 'pipeline:start'; epicNumber: number | null; totalStories: number }
  | { type: 'story:start'; storyKey: string; phase: Phase }
  | { type: 'story:phase-complete'; storyKey: string; phase: Phase; metrics?: PhaseMetrics }
  | { type: 'story:complete'; storyKey: string }
  | { type: 'story:error'; storyKey: string; error: string }
  | { type: 'pipeline:complete'; result: PipelineResult }
  | { type: 'pipeline:paused' }
  | { type: 'pipeline:resumed' };

export interface PipelineEventHandler {
  onEvent: (event: PipelineEvent) => void;
}
```

**Integration points in orchestrator:**

```typescript
// src/pipeline/orchestrator.ts - modifications needed
export async function runPipeline(
  epicNumber: number | null,
  options: PipelineOptions & { eventHandler?: PipelineEventHandler }
): Promise<PipelineResult> {
  // Emit events at key points:
  // - Before main loop: pipeline:start
  // - Before each story: story:start
  // - After each phase: story:phase-complete
  // - After story complete: story:complete
  // - On error: story:error
  // - At end: pipeline:complete
}
```

**Pause/Resume mechanism:**

```typescript
// src/pipeline/control.ts
export interface PipelineController {
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

// Used in orchestrator main loop:
while (controller.isPaused()) {
  await sleep(100); // Wait while paused
}
```

### Display Modes

**Mode 1: Single Epic View**

```
┌─────────────────────────────────────────────────┐
│  BMAD Orchestrator - Epic 2                     │
├─────────────────────────────────────────────────┤
│  Stories:                                       │
│  ✓ 2-1 Setup authentication      done          │
│  ✓ 2-2 Create login form         done          │
│  ⟳ 2-3 Add session management    dev-story     │
│  ○ 2-4 Implement logout          ready-for-dev │
│  ○ 2-5 Add password reset        backlog       │
├─────────────────────────────────────────────────┤
│  Progress: 2/5 stories │ Phase: dev-story      │
│  Cost: $0.0234 │ Duration: 12m 34s             │
├─────────────────────────────────────────────────┤
│  [P] Pause  [R] Resume  [Q] Quit               │
└─────────────────────────────────────────────────┘
```

**Mode 2: All Epics View**

```
┌─────────────────────────────────────────────────┐
│  BMAD Orchestrator - All Epics                  │
├─────────────────────────────────────────────────┤
│  Epic 1: Project Setup          [████████] 100% │
│  Epic 2: Authentication         [████░░░░]  50% │
│  Epic 3: Dashboard              [░░░░░░░░]   0% │
│  Epic 4: API Integration        [░░░░░░░░]   0% │
├─────────────────────────────────────────────────┤
│  Current: Epic 2, Story 2-3 (dev-story)        │
│  Total: 5/20 stories │ Cost: $0.1234           │
├─────────────────────────────────────────────────┤
│  [P] Pause  [R] Resume  [Q] Quit               │
└─────────────────────────────────────────────────┘
```

### Story Status Visual Mapping

| Status | Symbol | Color |
|--------|--------|-------|
| `backlog` | ○ | gray |
| `ready-for-dev` | ○ | white |
| `in-progress` / `creating` | ⟳ (spinner) | yellow |
| `review` | ◐ | cyan |
| `done` | ✓ | green |
| `error` | ✗ | red |

### Configuration

**New config option:** `tui` in `bmad-orchestrator.config.json`

```typescript
// src/config/schema.ts - add to ConfigSchema
tui: z.boolean().default(false).describe('Enable TUI mode'),
```

**Config file example:**
```json
{
  "epic": 2,
  "verbose": false,
  "tui": true
}
```

### CLI Entry Point Modification

**Pattern:** Conditional rendering based on config

```typescript
// src/cli.ts - run command modification
.action(async () => {
  const config = await loadConfigFile();

  if (config.tui) {
    // Import dynamically to avoid loading Ink/React when not needed
    const { runWithTUI } = await import('@/ui/index');
    await runWithTUI(config);
  } else {
    // Existing classic mode
    const result = await runPipeline(config.epic, options);
    // ... existing output logic
  }
});
```

### Keyboard Controls Implementation

| Key | Action | Implementation |
|-----|--------|----------------|
| `p` | Pause pipeline | `controller.pause()` |
| `r` | Resume pipeline | `controller.resume()` |
| `q` | Quit gracefully | `process.exit(0)` after cleanup |
| `Ctrl+C` | Force quit | Existing signal handler |

**Using Ink's useInput hook:**
```typescript
import { useInput } from 'ink';

useInput((input, key) => {
  if (input === 'p') controller.pause();
  if (input === 'r') controller.resume();
  if (input === 'q') gracefulExit();
});
```

### Implementation Sequence

**Recommended story order:**

1. **TUI-1: Add Ink dependencies and base structure**
   - Add ink, react, @inkjs/ui dependencies
   - Create `src/ui/` directory structure
   - Basic App component that renders "Hello TUI"

2. **TUI-2: Implement PipelineEventEmitter**
   - Create event types and interface
   - Add event emission points to orchestrator
   - Unit test event emission

3. **TUI-3: Implement PipelineController (pause/resume)**
   - Create controller interface
   - Integrate pause check in orchestrator loop
   - Wire up to TUI keyboard controls

4. **TUI-4: Build dashboard components**
   - Dashboard layout
   - Story list with status indicators
   - Epic progress bars
   - Metrics panel

5. **TUI-5: Implement display modes**
   - Single epic view
   - All epics view
   - Mode switching based on config

6. **TUI-6: Add config option and CLI integration**
   - Add `tui` to config schema
   - Conditional rendering in cli.ts
   - Integration testing

### Patterns & Conventions (TUI-specific)

**File naming:** Same as project (kebab-case: `epic-progress.tsx`)

**Component naming:** PascalCase (`EpicProgress`, `StoryList`)

**Hooks naming:** camelCase with `use` prefix (`usePipelineState`)

**State management:** React useState/useReducer (no external state library needed for this scope)

**Styling:** Ink's built-in `<Box>`, `<Text>` with color props. Use `theme.ts` for consistent colors.

### Boundaries & Constraints

**TUI code should NOT:**
- Modify pipeline logic directly
- Access sprint-status.yaml directly (use events)
- Have circular dependencies with pipeline/

**TUI code CAN:**
- Import types from `@/pipeline/types`
- Import types from `@/sprint/types`
- Use shared logger for debug output

### Testing Strategy

**Unit tests:**
- Component rendering with Ink's `render()` test utility
- Event handling logic
- State transitions

**Integration tests:**
- Full TUI render with mock event stream
- Keyboard input simulation

**Manual testing:**
- Visual verification of layouts
- Pause/resume behavior
- Graceful exit handling

### TUI Architecture Validation

**✅ Technology fit:**
- Ink is TypeScript-native and Bun-compatible
- React model fits component-based UI

**✅ Integration approach:**
- Event-based decoupling keeps orchestrator clean
- Pause/resume is non-invasive to main loop

**✅ Scope appropriate:**
- 6 stories is reasonable for feature
- No over-engineering (no state management library, no complex routing)

**✅ Backward compatible:**
- Classic mode unchanged when `tui: false`
- Dynamic import avoids loading React when not needed

---

**TUI Feature Status:** READY FOR STORIES ✅

**Next Step:** Create epic and stories for TUI implementation using BMAD workflow

