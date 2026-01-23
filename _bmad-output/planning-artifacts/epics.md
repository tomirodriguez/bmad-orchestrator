---
stepsCompleted: ['step-01-validate-prerequisites', 'step-02-design-epics', 'step-03-create-stories', 'step-04-final-validation']
inputDocuments:
  - prd.md
  - architecture.md
  - research/technical-claude-sdk-migration-research-2026-01-22.md
status: complete
completedAt: '2026-01-23'
totalEpics: 9
totalStories: 34
frCoverage: '37/37'
---

# bmad-orchestrator - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for bmad-orchestrator, decomposing the requirements from the PRD, UX Design if it exists, and Architecture requirements into implementable stories.

## Requirements Inventory

### Functional Requirements

**Pipeline Execution (FR1-5):**
- FR1: El sistema puede ejecutar el workflow Create Story invocando una instancia fresca de Claude Code
- FR2: El sistema puede ejecutar el workflow Dev Story invocando una instancia fresca de Claude Code
- FR3: El sistema puede ejecutar el workflow Code Review invocando una instancia fresca de Claude Code
- FR4: El sistema puede procesar stories secuencialmente en el orden definido por sprint-status.yaml
- FR5: El sistema puede filtrar la ejecución a una epic específica

**Sprint Status Management (FR6-9):**
- FR6: El sistema puede leer sprint-status.yaml para obtener el estado de stories
- FR7: El sistema puede identificar la próxima story a procesar basado en status y prioridad
- FR8: El sistema puede actualizar el status de una story en sprint-status.yaml
- FR9: El sistema puede detectar cuando todas las stories de una epic están completadas

**State Persistence & Recovery (FR10-13):**
- FR10: El sistema puede guardar el progreso actual en un archivo de estado
- FR11: El sistema puede resumir ejecución desde el punto donde se detuvo
- FR12: El sistema puede pausar la ejecución de forma controlada
- FR13: El sistema puede detectar si hay una ejecución previa incompleta

**Process Lifecycle Management (FR14-17):**
- FR14: El sistema puede spawnar procesos de Claude Code como subprocesos
- FR15: El sistema puede capturar signals del sistema operativo (SIGINT, SIGTERM)
- FR16: El sistema puede terminar todos los procesos hijos cuando el orchestrator termina
- FR17: El sistema puede detectar cuando un proceso de Claude Code ha terminado

**CLI Interface (FR18-21):**
- FR18: El usuario puede ejecutar el comando `run` para iniciar el pipeline según configuración
- FR19: El usuario puede ejecutar el comando `init` para generar archivo de configuración con defaults
- FR20: El sistema lee configuración desde `bmad-orchestrator.config.json` en raíz del proyecto
- FR21: El sistema aplica valores default cuando el archivo de config no existe o le faltan campos

**Configuration Management (FR33-37):**
- FR33: El sistema puede leer y parsear archivo JSON de configuración desde raíz del proyecto
- FR34: El sistema puede validar que los valores del config son del tipo esperado
- FR35: El sistema puede generar archivo de configuración con valores default via comando `init`
- FR36: El sistema puede operar sin archivo de config usando defaults para todos los campos
- FR37: El sistema puede procesar todas las epics pendientes cuando `epic` es `null` o no está definido

**Version Control Integration (FR22-23):**
- FR22: El sistema puede crear un commit automático después de completar cada story
- FR23: El sistema puede generar mensajes de commit descriptivos

**Output & Observability (FR24-26):**
- FR24: El sistema puede mostrar mensajes al iniciar cada fase de ejecución
- FR25: El sistema puede mostrar el progreso general (story actual, fase actual)
- FR26: El sistema puede mostrar cuando una story se completa exitosamente

### NonFunctional Requirements

**Reliability (NFR1-4):**
- NFR1: El sistema debe completar una ejecución de epic sin crashes no manejados
- NFR2: Si un proceso de Claude Code falla, el sistema debe capturar el error y actualizar el estado correctamente
- NFR3: El progreso debe persistirse después de cada story completada (no perder trabajo si hay interrupción)
- NFR4: Al resumir, el sistema debe continuar exactamente donde se detuvo

**Integration (NFR5-9):**
- NFR5: El sistema debe ser compatible con Claude Code CLI (versión actual)
- NFR6: Claude Code debe ejecutarse en el directorio del proyecto para heredar skills, subagents, y hooks configurados
- NFR7: El sistema debe leer/escribir sprint-status.yaml sin corromper el formato YAML
- NFR8: Los commits de Git deben seguir convenciones estándar (mensaje descriptivo)
- NFR9: Los workflows de BMAD deben invocarse con los parámetros correctos según documentación

### Additional Requirements

**From Architecture - Starter Template:**
- Project must initialize with: `bun init -y && bun add commander yaml zod && bun add -D typescript @types/node`
- This MUST be Story 1 of Epic 1 (project scaffolding)

**From Architecture - Project Structure:**
- Feature-based organization: `src/config/`, `src/sprint/`, `src/pipeline/`, `src/executor/`, `src/git/`, `src/templates/`
- Entry point: `src/cli.ts`
- Shared modules: `src/errors.ts`, `src/logger.ts`, `src/types.ts`
- Tests in `__tests__/` mirroring src structure

**From Architecture - Implementation Patterns:**
- File naming: kebab-case (e.g., `status-manager.ts`)
- Import aliases: `@/` for cross-module imports
- Typed errors: `OrchestratorError` class with `ErrorCode` type
- Leveled logging: INFO, WARN, ERROR, DEBUG

**From Architecture - Process Management (CRITICAL):**
- PID tracking with `Set<number>` for all spawned processes
- Signal handlers for SIGINT, SIGTERM
- Guaranteed cleanup on exit (no zombie processes)
- Bun.spawn() for subprocess management

**From Architecture - Completion Detection:**
- Token-based: `/<promise>\s*COMPLETE\s*<\/promise>/i` pattern matching
- Future fallback: sprint-status.yaml watching

**From Architecture - Error Handling:**
- CLI flag `--on-error <mode>` with modes: abort (default), retry (3x with backoff), skip
- Retry backoff formula: `baseMs * 3^attempt`

**From Architecture - State Files:**
- `sprint-status.yaml` - Story states (BMAD standard)
- `progress.txt` - Current execution state
- `.bmad-orchestrator.lock` - Prevent concurrent runs

### FR Coverage Map

| FR | Epic | Description |
|----|------|-------------|
| FR1 | Epic 3 | Execute Create Story workflow |
| FR2 | Epic 3 | Execute Dev Story workflow |
| FR3 | Epic 3 | Execute Code Review workflow |
| FR4 | Epic 3 | Process stories sequentially |
| FR5 | Epic 3 | Filter execution to specific epic |
| FR6 | Epic 2 | Read sprint-status.yaml |
| FR7 | Epic 2 | Identify next story to process |
| FR8 | Epic 5 | Update story status in sprint-status.yaml |
| FR9 | Epic 5 | Detect epic completion |
| FR10 | Epic 4 | Save progress to state file |
| FR11 | Epic 4 | Resume from last point |
| FR12 | Epic 4 | Pause execution |
| FR13 | Epic 4 | Detect incomplete execution |
| FR14 | Epic 3 | Spawn Claude Code processes |
| FR15 | Epic 3 | Capture OS signals |
| FR16 | Epic 3 | Terminate child processes on exit |
| FR17 | Epic 3 | Detect process completion |
| FR18 | Epic 9 | Run command (reads from config) |
| FR19 | Epic 9 | Init command |
| FR20 | Epic 9 | Read config file |
| FR21 | Epic 9 | Apply defaults |
| FR33 | Epic 9 | Parse JSON config |
| FR34 | Epic 9 | Validate config types |
| FR35 | Epic 9 | Generate config with init |
| FR36 | Epic 9 | Operate without config |
| FR37 | Epic 9 | Process all epics when epic=null |
| FR22 | Epic 5 | Auto-commit per story |
| FR23 | Epic 5 | Generate commit messages |
| FR24 | Epic 3 | Phase start messages |
| FR25 | Epic 3 | Progress display |
| FR26 | Epic 3 | Completion messages |

## Epic List

### Epic 1: Project Foundation & Core Infrastructure
Tener un proyecto funcional con la base para construir encima.
**FRs covered:** Foundation (architectural requirement - prerequisite for all FRs)
**Includes:** `bun init`, dependencies, project structure, `errors.ts`, `logger.ts`, `types.ts`, config schemas

### Epic 2: CLI & Sprint Status Reading
Ejecutar `bmad-orchestrator run --epic 1` y ver qué stories hay para procesar.
**FRs covered:** FR6, FR7, FR18, FR19
**Includes:** Commander setup, `run` command, `--epic` flag, read sprint-status.yaml, identify next story

### Epic 3: Pipeline Execution, Process Management & Observability
Ver una story procesada a través de las 3 fases con cleanup garantizado Y ver qué está pasando en tiempo real.
**FRs covered:** FR1-5, FR14-17, FR24-26
**Includes:** Bun.spawn, Create/Dev/Review phases, signal handling, PID tracking, completion detection, phase messages, progress display

### Epic 4: Progress Persistence & Recovery
Pausar, resumir, y nunca perder progreso.
**FRs covered:** FR10-13
**Includes:** progress.txt, .lock file, exact resume, incomplete execution detection

### Epic 5: Version Control & Full CLI Polish
Obtener auto-commits por story y usar todas las opciones del CLI.
**FRs covered:** FR8, FR9, FR20, FR22-23
**Includes:** Auto-commit, commit messages, `--from-story`, update sprint-status.yaml, epic completion detection

### Epic 6: SDK Foundation & PoC Validation
Validar que el Claude Agent SDK funciona para BMAD antes de invertir en infraestructura completa.
**Source:** Technical Research - Claude SDK Migration (2026-01-22)
**Includes:** SDK setup, PoC con streaming, validación de Skills, hooks básicos, benchmark CLI vs SDK

### Epic 7: Core Orchestrator Functions & Agent Definitions
Construir la infraestructura funcional central para orquestación con SDK.
**Source:** Technical Research - Claude SDK Migration (2026-01-22)
**Includes:** Módulo sdk-orchestrator, AgentDefinitions, métricas/costos, MCP tools custom, feature flag rollback

### Epic 8: Workflow Migration & Production Readiness
Migrar los workflows del pipeline a SDK y preparar para producción.
**Source:** Technical Research - Claude SDK Migration (2026-01-22)
**Includes:** Migrar Create/Dev/Code Review a SDK, integración pipeline, documentación, deprecar CLI

### Epic 9: Config File Migration
Migrar de CLI flags a archivo de configuración JSON para simplificar el uso.
**FRs covered:** FR18-21, FR33-37
**Includes:** Comando `init`, lectura de config JSON, eliminación de flags CLI, defaults inteligentes

---

## Epic 1: Project Foundation & Core Infrastructure

Tener un proyecto funcional con la base para construir encima.

### Story 1.1: Project Scaffolding

As a **developer**,
I want **to have a properly initialized Bun project with all dependencies and folder structure**,
So that **I have a solid foundation to build the orchestrator**.

**Acceptance Criteria:**

**Given** an empty directory
**When** the project is initialized
**Then** `package.json` exists with correct name and scripts (dev, build, test, typecheck)
**And** `tsconfig.json` exists with strict mode, `@/` path alias configured
**And** dependencies installed: commander, yaml, zod
**And** dev dependencies installed: typescript, @types/node
**And** folder structure created: `src/`, `src/config/`, `src/sprint/`, `src/pipeline/`, `src/executor/`, `src/git/`, `src/templates/`, `__tests__/`
**And** `.gitignore` exists with node_modules, dist, .env

---

### Story 1.2: Core Error & Logging Infrastructure

As a **developer**,
I want **typed error handling and leveled logging**,
So that **all components have consistent error reporting and observability**.

**Acceptance Criteria:**

**Given** the project structure from Story 1.1
**When** error and logging modules are created
**Then** `src/errors.ts` exports `OrchestratorError` class with `code`, `message`, and `context`
**And** `src/errors.ts` exports `ErrorCode` type with values: `NO_STORIES`, `SPRINT_STATUS_NOT_FOUND`, `CLAUDE_SPAWN_FAILED`, `PHASE_TIMEOUT`, `YAML_PARSE_ERROR`
**And** `src/logger.ts` exports `log` object with methods: `info()`, `warn()`, `error()`, `debug()`
**And** log output format is `[LEVEL][HH:MM:SS] Message`
**And** `debug()` only logs when verbose flag is true
**And** `src/types.ts` exports shared types: `Story`, `Phase`, `StoryStatus`, `PipelineConfig`

---

### Story 1.3: Configuration Schema & Loader

As a **developer**,
I want **validated configuration loading with Zod schemas**,
So that **the orchestrator has type-safe configuration**.

**Acceptance Criteria:**

**Given** the error and logging infrastructure from Story 1.2
**When** configuration modules are created
**Then** `src/config/schema.ts` exports Zod schemas for `PipelineConfig`, `StoryConfig`, `ErrorMode`
**And** `src/config/loader.ts` exports `loadConfig()` function that reads config from file or defaults
**And** config validation fails with `OrchestratorError` code `CONFIG_INVALID` if schema validation fails
**And** loader uses `log.debug()` to report config loading details

---

## Epic 2: CLI & Sprint Status Reading

Ejecutar `bmad-orchestrator run --epic 1` y ver qué stories hay para procesar.

### Story 2.1: CLI Setup with Run Command

As a **developer**,
I want **to run `bmad-orchestrator run --epic <n>` from the command line**,
So that **I can initiate the orchestration pipeline**.

**Acceptance Criteria:**

**Given** the project foundation from Epic 1
**When** `src/cli.ts` is created with Commander
**Then** running `bmad-orchestrator --help` shows available commands
**And** running `bmad-orchestrator --version` shows package version
**And** `run` command exists with `--epic <n>` option (required)
**And** `run` command has `--verbose` flag for debug output
**And** `run` command has `--on-error <mode>` option with choices: abort, retry, skip (default: abort)
**And** invalid epic number shows error using `OrchestratorError`
**And** CLI entry point is configured in `package.json` bin field

---

### Story 2.2: Sprint Status Reader

As a **developer**,
I want **to read and parse sprint-status.yaml**,
So that **the orchestrator knows which stories exist and their current status**.

**Acceptance Criteria:**

**Given** a project with `_bmad-output/implementation-artifacts/sprint-status.yaml`
**When** `src/sprint/status-manager.ts` is created
**Then** `readSprintStatus()` function parses the YAML file and returns typed `SprintStatus` object
**And** YAML parsing errors throw `OrchestratorError` with code `YAML_PARSE_ERROR`
**And** missing file throws `OrchestratorError` with code `SPRINT_STATUS_NOT_FOUND`
**And** Zod schema validates the sprint-status structure
**And** function logs file path using `log.debug()`

---

### Story 2.3: Story Selector

As a **developer**,
I want **to identify the next story to process based on status and epic filter**,
So that **the pipeline knows which story to execute**.

**Acceptance Criteria:**

**Given** a parsed `SprintStatus` from Story 2.2
**When** `src/sprint/story-selector.ts` is created
**Then** `getNextStory(epicNumber)` returns the first story with status `backlog` in the specified epic
**And** stories are processed in order as defined in sprint-status.yaml
**And** returns `null` when no stories are available for processing
**And** `log.info()` reports which story was selected
**And** when `--epic` filter is applied, only stories from that epic are considered (FR5, FR19)

---

## Epic 3: Pipeline Execution, Process Management & Observability

Ver una story procesada a través de las 3 fases con cleanup garantizado Y ver qué está pasando en tiempo real.

### Story 3.1: Process Manager & Signal Handling

As a **developer**,
I want **guaranteed cleanup of all child processes when the orchestrator exits**,
So that **there are never zombie Claude Code processes left running**.

**Acceptance Criteria:**

**Given** the infrastructure from Epic 1 and 2
**When** `src/executor/process-manager.ts` is created
**Then** `registerProcess(pid)` adds PID to tracking Set
**And** `unregisterProcess(pid)` removes PID from tracking Set
**And** `cleanup()` terminates all registered PIDs with SIGTERM
**And** signal handlers are installed for SIGINT and SIGTERM
**And** on any signal, `cleanup()` is called before process exits
**And** `log.info()` reports cleanup activity
**And** process exits with code 0 after cleanup on SIGINT/SIGTERM

---

### Story 3.2: Claude Code Executor

As a **developer**,
I want **to spawn Claude Code processes and detect when they complete**,
So that **each workflow phase runs in a fresh Claude Code instance**.

**Acceptance Criteria:**

**Given** the process manager from Story 3.1
**When** `src/executor/claude.ts` is created
**Then** `executeClaudeCode(prompt, options)` spawns Claude Code using `Bun.spawn()`
**And** Claude Code runs with `--print` flag (non-interactive)
**And** Claude Code runs with `--dangerously-skip-permissions` flag
**And** Claude Code runs in project directory (cwd) to inherit BMAD config
**And** PID is registered with process manager immediately after spawn
**And** stdout is captured for completion detection
**And** PID is unregistered when process exits
**And** `src/executor/completion.ts` exports `isComplete(stdout)` using pattern `/<promise>\s*COMPLETE\s*<\/promise>/i`
**And** function returns `{ success: boolean, stdout: string, exitCode: number }`

---

### Story 3.3: Pipeline Phase Handlers

As a **developer**,
I want **handlers for each pipeline phase (Create Story, Dev Story, Code Review)**,
So that **each phase invokes the correct BMAD workflow**.

**Acceptance Criteria:**

**Given** the Claude executor from Story 3.2
**When** phase handlers are created in `src/pipeline/`
**Then** `src/pipeline/create-story.ts` exports `executeCreateStory(storyKey)` that invokes `/bmad:bmm:workflows:create-story`
**And** `src/pipeline/dev-story.ts` exports `executeDevStory(storyKey)` that invokes `/bmad:bmm:workflows:dev-story`
**And** `src/pipeline/code-review.ts` exports `executeCodeReview(storyKey)` that invokes `/bmad:bmm:workflows:code-review`
**And** each handler constructs appropriate prompt with story context
**And** each handler uses `executeClaudeCode()` to run the phase
**And** each handler returns phase result (success/failure, output)
**And** phase failures throw `OrchestratorError` with code `PHASE_TIMEOUT` or `CLAUDE_SPAWN_FAILED`

---

### Story 3.4: Pipeline Orchestrator with Observability

As a **developer**,
I want **a main pipeline loop that processes stories sequentially with visible progress**,
So that **I can run an overnight epic and see what's happening**.

**Acceptance Criteria:**

**Given** phase handlers from Story 3.3 and story selector from Epic 2
**When** `src/pipeline/orchestrator.ts` is created
**Then** `runPipeline(epicNumber, options)` loops through stories sequentially
**And** for each story: executes Create Story → Dev Story → Code Review in order
**And** `log.info()` shows `[HH:MM:SS] Epic N: Starting...` at pipeline start
**And** `log.info()` shows `[HH:MM:SS] Story X-Y: Create Story phase` when phase starts
**And** `log.info()` shows `[HH:MM:SS] Story X-Y: ✓ Complete` when story finishes all phases
**And** pipeline stops when no more stories are available (FR9 partial)
**And** `--on-error abort` stops pipeline on first failure
**And** `--on-error skip` logs warning and continues to next story
**And** `--on-error retry` retries failed phase up to 3 times with backoff (`baseMs * 3^attempt`)
**And** `--verbose` streams Claude Code stdout in real-time using `log.debug()`

---

## Epic 4: Progress Persistence & Recovery

Pausar, resumir, y nunca perder progreso.

### Story 4.1: Progress File Management

As a **developer**,
I want **to persist pipeline progress to a file after each story**,
So that **progress is never lost if the orchestrator is interrupted**.

**Acceptance Criteria:**

**Given** the pipeline orchestrator from Epic 3
**When** progress persistence is added
**Then** `progress.txt` is created/updated after each story completes
**And** progress file contains: current epic, last completed story, current phase, timestamp
**And** progress file uses atomic writes (write to temp file, then rename)
**And** `saveProgress(state)` function writes current state
**And** `loadProgress()` function reads saved state or returns null if no file
**And** `log.debug()` reports progress save operations

---

### Story 4.2: Lock File & Concurrent Run Prevention

As a **developer**,
I want **to prevent multiple orchestrator instances from running simultaneously**,
So that **there are no conflicts or race conditions**.

**Acceptance Criteria:**

**Given** progress file management from Story 4.1
**When** lock file handling is added
**Then** `.bmad-orchestrator.lock` is created when pipeline starts
**And** lock file contains: PID, start timestamp
**And** if lock file exists and PID is still running, abort with error message
**And** if lock file exists but PID is dead, warn and remove stale lock
**And** lock file is removed on normal pipeline completion
**And** lock file is removed in cleanup handler (signals)
**And** `OrchestratorError` with code `ALREADY_RUNNING` if lock conflict

---

### Story 4.3: Resume from Interruption

As a **developer**,
I want **to resume pipeline execution from where it was interrupted**,
So that **overnight runs can recover from crashes or manual stops**.

**Acceptance Criteria:**

**Given** lock file handling from Story 4.2
**When** resume capability is added to pipeline orchestrator
**Then** on startup, check for existing `progress.txt`
**And** if progress file exists, ask user: "Resume from Story X-Y?" (or auto-resume with flag)
**And** `--resume` flag auto-resumes without prompting
**And** resume skips already-completed stories
**And** resume starts from the exact phase where it stopped
**And** `log.info()` reports "Resuming from Story X-Y, phase: Dev Story"
**And** if no progress file, start fresh from first story

---

## Epic 5: Version Control & Full CLI Polish

Obtener auto-commits por story y usar todas las opciones del CLI.

### Story 5.1: Sprint Status Updates

As a **developer**,
I want **the orchestrator to update story status in sprint-status.yaml**,
So that **the sprint status reflects actual progress**.

**Acceptance Criteria:**

**Given** the sprint status reader from Epic 2
**When** status update capability is added to `src/sprint/status-manager.ts`
**Then** `updateStoryStatus(storyKey, newStatus)` modifies the story's status in sprint-status.yaml
**And** status transitions: `backlog` → `in-progress` → `done`
**And** status is updated to `in-progress` when story processing starts
**And** status is updated to `done` when all 3 phases complete successfully
**And** YAML file is written using atomic writes (no corruption)
**And** `log.info()` reports status changes

---

### Story 5.2: Auto-Commit per Story

As a **developer**,
I want **an automatic git commit after each story completes successfully**,
So that **my progress is saved to version control incrementally**.

**Acceptance Criteria:**

**Given** sprint status updates from Story 5.1
**When** `src/git/auto-commit.ts` is created
**Then** `commitStory(storyKey, storyTitle)` creates a git commit after story completion
**And** commit message format: `feat(story-X-Y): [Story Title]`
**And** commit includes all changed files (`git add -A`)
**And** `--no-commit` flag disables auto-commit
**And** git errors are logged as warnings but don't stop the pipeline
**And** `log.info()` reports commit hash after successful commit

---

### Story 5.3: Epic Completion Detection

As a **developer**,
I want **the orchestrator to detect when all stories in an epic are completed**,
So that **the pipeline exits cleanly with a summary**.

**Acceptance Criteria:**

**Given** auto-commit from Story 5.2
**When** epic completion detection is added to orchestrator
**Then** after processing each story, check if more stories remain in the epic
**And** when no stories remain with status `backlog`, epic is complete
**And** `log.info()` shows completion summary: "Epic N complete: X stories processed"
**And** pipeline exits with code 0 on successful epic completion
**And** progress.txt is deleted on successful completion (clean state)

---

### Story 5.4: Additional CLI Flags

As a **developer**,
I want **additional CLI options for flexible pipeline control**,
So that **I can start from a specific story**.

**Acceptance Criteria:**

**Given** epic completion detection from Story 5.3
**When** additional CLI flags are added
**Then** `--from-story <key>` starts processing from specific story (e.g., `--from-story 1-3`)
**And** `--from-story` skips stories before the specified one
**And** invalid story key shows error with available story keys
**And** `--help` documents all available flags

---

## Epic 6: SDK Foundation & PoC Validation

Validar que el Claude Agent SDK funciona para BMAD antes de invertir en infraestructura completa.

**Source:** Technical Research - Claude SDK Migration (2026-01-22)
**Goal:** Tener un PoC funcionando que demuestre streaming, hooks, y compatibilidad con Skills de BMAD.

### Story 6.1: SDK Setup & Dependencies

As a **developer**,
I want **to have the Claude Agent SDK installed and configured**,
So that **I can start building SDK-based orchestration**.

**Acceptance Criteria:**

**Given** the existing bmad-orchestrator project
**When** SDK dependencies are added
**Then** `@anthropic-ai/claude-agent-sdk` is added to `package.json`
**And** SDK version is pinned (e.g., `^0.2.17`)
**And** `src/sdk/` folder is created for SDK-related modules
**And** `src/sdk/types.ts` exports SDK-specific types: `SDKQueryOptions`, `SDKMessage`, `ExecutionMetrics`
**And** TypeScript compiles without errors
**And** existing CLI-based code continues to work (no breaking changes)

---

### Story 6.2: Basic SDK Query with Streaming

As a **developer**,
I want **to execute a basic SDK query with streaming enabled**,
So that **I can validate that streaming works and see intermediate messages**.

**Acceptance Criteria:**

**Given** SDK dependencies from Story 6.1
**When** `src/sdk/query.ts` is created
**Then** `executeQuery(prompt, options)` function uses `query()` from SDK
**And** function uses `for await...of` to iterate streaming messages
**And** `includePartialMessages: true` is enabled for streaming
**And** function yields each message as it arrives
**And** function captures `session_id` from init message
**And** function captures final metrics from result message (cost, tokens, duration)
**And** `log.debug()` shows each message type as it arrives
**And** running a simple prompt returns streamed responses

---

### Story 6.3: BMAD Skills Compatibility Validation

As a **developer**,
I want **to validate that BMAD Skills work correctly with the SDK**,
So that **I know existing workflows will function after migration**.

**Acceptance Criteria:**

**Given** basic SDK query from Story 6.2
**When** Skills configuration is tested
**Then** query options include `settingSources: ['project']` to load CLAUDE.md and skills
**And** query options include `cwd: process.cwd()` for correct project context
**And** query options include `'Skill'` in `allowedTools` array
**And** invoking a BMAD skill (e.g., `/bmad:bmm:workflows:research`) works via SDK
**And** skill output is captured in streaming messages
**And** `log.info()` confirms skill was invoked successfully
**And** test covers at least one workflow skill and one agent skill

---

### Story 6.4: Basic Observability Hooks

As a **developer**,
I want **hooks that track tool usage and errors**,
So that **I have visibility into what the SDK is doing**.

**Acceptance Criteria:**

**Given** Skills validation from Story 6.3
**When** `src/sdk/hooks.ts` is created
**Then** `createObservabilityHooks()` function returns hook configuration object
**And** `PreToolUse` hook logs tool name before execution
**And** `PostToolUse` hook logs tool name and captures result
**And** `PostToolUseFailure` hook logs tool name and error message
**And** hooks populate an `ExecutionMetrics` object with tool call history
**And** `log.debug()` shows hook activity in verbose mode
**And** metrics include: toolCalls array, errors array, timestamps

---

## Epic 7: Core Orchestrator Functions & Agent Definitions

Construir la infraestructura funcional central para orquestación con SDK.

**Source:** Technical Research - Claude SDK Migration (2026-01-22)
**Goal:** Tener un módulo de orquestación completo con agentes definidos, métricas, y rollback capability.

### Story 7.1: SDK Orchestrator Module

As a **developer**,
I want **a central module for SDK-based orchestration**,
So that **all SDK operations go through a consistent interface**.

**Acceptance Criteria:**

**Given** the SDK foundation from Epic 6
**When** `src/sdk/orchestrator.ts` is created
**Then** `createOrchestrator(config)` function returns orchestrator object with methods
**And** orchestrator has `execute(prompt, options)` method that wraps SDK query
**And** orchestrator has `executeWithAgent(agentName, prompt)` method for subagent invocation
**And** orchestrator automatically includes BMAD-standard options (settingSources, cwd, allowedTools)
**And** orchestrator integrates observability hooks from Story 6.4
**And** orchestrator tracks session IDs for potential resume capability
**And** `log.info()` reports orchestrator initialization

---

### Story 7.2: BMAD Agent Definitions

As a **developer**,
I want **AgentDefinition objects for all BMAD agents**,
So that **the SDK can invoke specialized subagents programmatically**.

**Acceptance Criteria:**

**Given** SDK orchestrator from Story 7.1
**When** `src/sdk/agents.ts` is created
**Then** `bmadAgents` object exports AgentDefinition for: analyst, architect, pm, dev, sm, ux-designer
**And** each AgentDefinition includes: description, prompt (from agent .md file), tools array, model
**And** `loadAgentDefinition(agentName)` function reads agent prompt from `_bmad/bmm/agents/{name}.md`
**And** agent tools are appropriate per agent role (e.g., dev gets Write/Edit, analyst gets WebSearch)
**And** `log.debug()` shows agent definitions loaded
**And** agents can be invoked via orchestrator's `executeWithAgent()` method

---

### Story 7.3: Metrics & Cost Tracking

As a **developer**,
I want **comprehensive metrics and cost tracking for SDK operations**,
So that **I can monitor usage and detect anomalies**.

**Acceptance Criteria:**

**Given** agent definitions from Story 7.2
**When** `src/sdk/metrics.ts` is created
**Then** `createMetricsTracker()` function returns tracker object
**And** tracker captures per-query metrics: duration, tokens (input/output), cost USD
**And** tracker captures per-agent metrics: invocation count, total cost per agent
**And** tracker captures per-tool metrics: call count, success rate, avg latency
**And** `getMetricsSummary()` returns formatted summary object
**And** `alertIfCostExceeds(threshold)` logs warning if cost exceeds threshold
**And** metrics are persisted to `_bmad-output/sdk-metrics.json` after each session
**And** `log.info()` shows cost summary at end of execution

---

### Story 7.4: Custom MCP Tools (Optional)

As a **developer**,
I want **custom MCP tools for BMAD-specific operations**,
So that **the SDK can perform orchestrator-specific actions**.

**Acceptance Criteria:**

**Given** metrics tracking from Story 7.3
**When** `src/sdk/mcp-tools.ts` is created
**Then** `createBmadMcpServer()` function returns MCP server configuration
**And** `update_sprint_status` tool updates story status in sprint-status.yaml
**And** `get_next_story` tool returns next story to process based on epic filter
**And** `save_progress` tool persists current execution state
**And** tools use Zod for input validation
**And** tools are registered with SDK via `mcpServers` option
**And** tool naming follows convention: `mcp__bmad-tools__<tool_name>`

---

### Story 7.5: Feature Flag for CLI Rollback

As a **developer**,
I want **a feature flag to switch between CLI and SDK execution**,
So that **I can safely rollback if SDK has issues**.

**Acceptance Criteria:**

**Given** custom MCP tools from Story 7.4
**When** feature flag is implemented
**Then** `BMAD_USE_SDK` environment variable controls execution mode
**And** `src/executor/factory.ts` exports `createExecutor()` that returns CLI or SDK executor based on flag
**And** both executors implement same interface: `execute(prompt, options) => AsyncGenerator<Message>`
**And** CLI executor wraps existing `executeClaudeCode()` function
**And** SDK executor wraps orchestrator's `execute()` method
**And** `log.info()` reports which executor mode is active at startup
**And** default is `false` (CLI mode) until SDK is validated in production

---

## Epic 8: Workflow Migration & Production Readiness

Migrar los workflows del pipeline a SDK y preparar para producción.

**Source:** Technical Research - Claude SDK Migration (2026-01-22)
**Goal:** Tener todos los workflows migrados a SDK con feature parity y production-ready.

### Story 8.1: Migrate Create Story Phase to SDK

As a **developer**,
I want **the Create Story phase to use SDK when enabled**,
So that **I get streaming visibility during story creation**.

**Acceptance Criteria:**

**Given** feature flag from Story 7.5
**When** Create Story phase is updated
**Then** `src/pipeline/create-story.ts` uses executor factory to get appropriate executor
**And** SDK mode invokes `/bmad:bmm:workflows:create-story` via SDK query
**And** streaming messages are logged in real-time with `log.debug()`
**And** completion is detected from SDK result message
**And** metrics are captured for the phase execution
**And** existing CLI mode continues to work unchanged
**And** phase output format is identical between CLI and SDK modes

---

### Story 8.2: Migrate Dev Story Phase to SDK

As a **developer**,
I want **the Dev Story phase to use SDK when enabled**,
So that **I get streaming visibility during development**.

**Acceptance Criteria:**

**Given** Create Story migration from Story 8.1
**When** Dev Story phase is updated
**Then** `src/pipeline/dev-story.ts` uses executor factory to get appropriate executor
**And** SDK mode invokes `/bmad:bmm:workflows:dev-story` via SDK query
**And** streaming messages are logged in real-time with `log.debug()`
**And** tool usage is tracked (especially Edit, Write, Bash)
**And** errors are captured with full context from SDK hooks
**And** existing CLI mode continues to work unchanged

---

### Story 8.3: Migrate Code Review Phase to SDK

As a **developer**,
I want **the Code Review phase to use SDK when enabled**,
So that **I get streaming visibility during reviews**.

**Acceptance Criteria:**

**Given** Dev Story migration from Story 8.2
**When** Code Review phase is updated
**Then** `src/pipeline/code-review.ts` uses executor factory to get appropriate executor
**And** SDK mode invokes `/bmad:bmm:workflows:code-review` via SDK query
**And** streaming messages are logged in real-time with `log.debug()`
**And** review findings are captured from SDK messages
**And** existing CLI mode continues to work unchanged

---

### Story 8.4: Full Pipeline Integration with SDK

As a **developer**,
I want **the entire pipeline to run end-to-end with SDK**,
So that **I can validate complete workflow execution**.

**Acceptance Criteria:**

**Given** all phases migrated from Stories 8.1-8.3
**When** pipeline orchestrator is updated
**Then** `src/pipeline/orchestrator.ts` uses SDK orchestrator when flag is enabled
**And** session management persists across phases (same session ID)
**And** cumulative metrics are tracked across all phases
**And** end-of-pipeline summary shows: total cost, total tokens, duration, stories processed
**And** `--verbose` flag streams all SDK messages in real-time
**And** error handling uses SDK's granular error information
**And** running full epic produces identical results between CLI and SDK modes

---

### Story 8.5: Documentation & CLI Deprecation

As a **developer**,
I want **updated documentation and a deprecation path for CLI mode**,
So that **the team can transition to SDK confidently**.

**Acceptance Criteria:**

**Given** full pipeline integration from Story 8.4
**When** documentation is updated
**Then** README.md documents SDK mode and `BMAD_USE_SDK` flag
**And** CHANGELOG.md documents the migration
**And** `docs/sdk-migration.md` explains differences between CLI and SDK modes
**And** CLI mode is marked as deprecated in code comments
**And** deprecation warning is logged when CLI mode is used
**And** `log.warn()` suggests using SDK mode when CLI is active
**And** future version (documented) will remove CLI mode entirely

---

## Epic 9: Config File Migration

Migrar de CLI flags a archivo de configuración JSON para simplificar el uso y mejorar la experiencia de usuario.

### Story 9.1: Config Schema & Validation

As a **developer**,
I want **a Zod schema that validates the config file structure**,
So that **invalid configurations are caught early with clear error messages**.

**Acceptance Criteria:**

**Given** the existing config infrastructure in `src/config/`
**When** the config schema is updated for the new JSON format
**Then** `src/config/schema.ts` exports `ConfigFileSchema` with all fields: `epic`, `fromStory`, `verbose`, `onError`, `autoCommit`, `resume`
**And** `epic` field accepts `number | null` (null = process all epics)
**And** `fromStory` field accepts `string | null`
**And** `onError` field accepts enum `"abort" | "retry" | "skip"`
**And** `verbose`, `autoCommit`, `resume` are booleans
**And** all fields have sensible defaults defined in schema
**And** validation errors throw `OrchestratorError` with code `CONFIG_INVALID` and clear message about which field failed

---

### Story 9.2: Config File Reader

As a **developer**,
I want **to read configuration from `bmad-orchestrator.config.json` in project root**,
So that **the orchestrator uses file-based configuration instead of CLI flags**.

**Acceptance Criteria:**

**Given** config schema from Story 9.1
**When** `src/config/loader.ts` is updated
**Then** `loadConfig()` reads from `bmad-orchestrator.config.json` in `process.cwd()`
**And** if file doesn't exist, returns default config (all defaults applied)
**And** if file exists but is invalid JSON, throws `OrchestratorError` with code `CONFIG_PARSE_ERROR`
**And** if file exists, merges with defaults (file values override defaults)
**And** missing fields in file use default values
**And** `log.debug()` reports config source: "file" or "defaults"
**And** `log.debug()` shows final resolved config values

---

### Story 9.3: Init Command

As a **developer**,
I want **a command `bmad-orchestrator init` that creates a config file with defaults**,
So that **users can easily create and customize their configuration**.

**Acceptance Criteria:**

**Given** config schema from Story 9.1
**When** `init` command is added to CLI
**Then** running `bmad-orchestrator init` creates `bmad-orchestrator.config.json` in current directory
**And** created file contains all fields with their default values, formatted with 2-space indentation
**And** if file already exists, prompts user for confirmation before overwriting
**And** `log.info()` reports "Created bmad-orchestrator.config.json"
**And** `log.info()` shows path to created file
**And** command exits with code 0 on success

**Default config content:**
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

---

### Story 9.4: Remove CLI Flags from Run Command

As a **developer**,
I want **the `run` command to read all options from config file instead of CLI flags**,
So that **the CLI is simplified and configuration is centralized**.

**Acceptance Criteria:**

**Given** config reader from Story 9.2
**When** `src/cli.ts` is updated
**Then** `run` command has NO flags (previously: `--epic`, `--verbose`, `--on-error`, `--resume`, `--no-commit`, `--from-story`)
**And** `run` command calls `loadConfig()` to get all options
**And** all existing functionality works identically using config values
**And** `runPipeline()` receives options from config instead of CLI args
**And** `log.info()` at startup shows "Using config from bmad-orchestrator.config.json" or "Using default config"
**And** `--help` for `run` command explains that options come from config file

---

### Story 9.5: Update Pipeline to Support All-Epics Mode

As a **developer**,
I want **the pipeline to process all epics when `epic` is null in config**,
So that **users can run the entire backlog without specifying an epic**.

**Acceptance Criteria:**

**Given** CLI changes from Story 9.4
**When** pipeline orchestrator handles `epic: null`
**Then** `runPipeline()` accepts `epicNumber: number | null`
**And** when `epicNumber` is `null`, all stories with status `backlog` are processed regardless of epic
**And** stories are still processed in order as defined in sprint-status.yaml
**And** `log.info()` shows "Processing all epics" when epic is null
**And** `log.info()` shows "Processing Epic N" when epic is specified
**And** completion detection works for both modes (all done vs epic done)

---
