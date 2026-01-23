---
stepsCompleted: ['step-01-init', 'step-02-discovery', 'step-03-success', 'step-04-journeys', 'step-05-domain-skipped', 'step-06-innovation-skipped', 'step-07-project-type', 'step-08-scoping', 'step-09-functional', 'step-10-nonfunctional', 'step-11-polish']
inputDocuments: ['product-brief-bmad-orchestrator-2026-01-21.md', 'research/technical-bmad-orchestrator-feasibility-research-2026-01-21.md', 'research/technical-claude-sdk-migration-research-2026-01-22.md']
workflowType: 'prd'
documentCounts:
  briefs: 1
  research: 2
  brainstorming: 0
  projectDocs: 0
classification:
  projectType: cli_tool
  domain: developer_tooling
  complexity: medium
  projectContext: greenfield
date: 2026-01-21
author: Tomi
status: complete
lastEdited: 2026-01-23
editHistory:
  - date: 2026-01-23
    changes: 'Migrated CLI from flags to config file. Removed all CLI flags. Added command init. Added FR33-FR37 for configuration management. Updated Config Schema with full JSON specification.'
  - date: 2026-01-23
    changes: 'Updated scope to reflect SDK migration (Epic 6-8). Added FR27-FR32 and NFR10-NFR11 for SDK integration. Updated Risk Mitigation with SDK-specific risks.'
---

# Product Requirements Document - bmad-orchestrator

**Author:** Tomi
**Date:** 2026-01-21
**Version:** 1.2
**Last Updated:** 2026-01-23

## Executive Summary

**BMAD Orchestrator** es una herramienta que automatiza la Phase 4 (Implementation) del BMAD Method, ejecutando epics completas overnight sin intervención manual. Soporta dos modos de ejecución: **CLI mode** (spawning Claude Code processes) y **SDK mode** (usando Claude Agent SDK directamente).

**Problema:** La ejecución manual de workflows BMAD (Create Story → Dev Story → Code Review) es repetitiva y consume tiempo que podría dedicarse a planificación y diseño.

**Solución:** Un orchestrator que ejecuta cada fase con contexto limpio, preservando la filosofía de BMAD de "contexto limpio por workflow" mientras automatiza el ciclo completo. El SDK mode agrega streaming en tiempo real, métricas de costo/tokens, y observabilidad mejorada.

**Diferenciador clave:** A diferencia de otros orquestadores que ejecutan todo en un solo contexto, BMAD Orchestrator respeta la separación de fases que hace efectivo al método BMAD. Con SDK mode, además obtiene visibilidad completa de cada operación.

**Current State:** CLI mode completo + SDK mode con feature flag (`BMAD_USE_SDK=true`).

## Success Criteria

### User Success

- Configurar epic en `bmad-orchestrator.config.json` y ejecutar `bmad-orchestrator run` antes de dormir
- Despertar con la épica procesada (múltiples stories a través del ciclo Create → Dev → Review)
- **El código implementado refleja fielmente los artefactos de BMAD** (PRD, Architecture, Stories)
- Menos tiempo en ejecución manual de workflows, más tiempo en planificación y diseño

### Business Success

N/A - Este es un proyecto personal, no un producto comercial.

**Indicador pragmático:** ¿Sigo usando la herramienta para proyectos reales, o vuelvo a BMAD manual / Ralph?

### Technical Success

- El proyecto compila y corre después de un overnight run
- Tests pasan
- Auto-commit después de cada story completada
- Pause/resume funciona sin perder progreso
- SDK mode: Streaming funciona sin pérdida de mensajes
- SDK mode: Cost tracking reporta correctamente tokens y USD
- SDK mode: Rollback a CLI mode funciona sin pérdida de funcionalidad

### Measurable Outcomes

| Métrica | Target |
|---------|--------|
| **Fidelidad al intent** | La épica completa refleja lo definido en artefactos BMAD |
| **Ejecución completa** | El pipeline corre de principio a fin sin intervención |
| **Código funcional** | Build + tests pass al finalizar |
| **Adopción personal** | Uso continuo en proyectos reales |
| **SDK observability** | 100% de tool calls capturados en metrics |
| **Cost visibility** | Costo por story visible en summary |

## Product Scope

### MVP (Phase 1) - CLI Foundation

**Core Features:**
- CLI: comandos `run` y `init` sin flags
- Archivo de configuración JSON (`bmad-orchestrator.config.json`)
- Pipeline secuencial de 3 fases (Create Story → Dev Story → Code Review)
- Progress tracking (`progress.txt`)
- Pause/resume capability
- Auto-commit por story
- Detección de completion (token-based pattern matching)
- Process cleanup garantizado (no zombies)
- Signal handling (SIGINT, SIGTERM)

**MVP Philosophy:** Problema resuelto mínimo - lo mínimo que demuestra que la automatización overnight funciona mejor que ejecución manual de BMAD.

### Growth (Phase 2) - SDK Integration ✅ IMPLEMENTED

**SDK Foundation:**
- Claude Agent SDK integration con streaming
- Feature flag `BMAD_USE_SDK` para cambiar entre CLI y SDK mode
- Observability hooks (PreToolUse, PostToolUse, PostToolUseFailure)
- Métricas y cost tracking por sesión
- BMAD Agent Definitions para subagent invocation

**SDK Orchestration:**
- Módulo sdk-orchestrator centralizado
- Migración de las 3 fases (Create/Dev/Review) a SDK
- Session management con streaming en tiempo real
- Metrics persistence a `_bmad-output/sdk-metrics.json`
- Rollback capability via feature flag (CLI mode como fallback)

**CLI Enhancements:**
- `--verbose` flag para streaming de SDK messages
- Deprecation warnings cuando se usa CLI mode
- Documentación de migración SDK

### Vision (Phase 3) - Future

- Ejecución paralela de stories independientes
- Multi-agent orchestration con SDK
- Custom prompt injection por fase
- Validation hooks (build check, test run)
- Integración con CI/CD
- TUI con comandos pause/start/exit

### Risk Mitigation

| Riesgo | Mitigación |
|--------|------------|
| **Completion detection** | Token-based pattern matching implementado, status file watching como fallback |
| **Process management** | Signal handling con PID tracking implementado (CLI mode) |
| **Context limits** | SDK mode maneja context automáticamente; CLI usa `--add-dir` selectivo |
| **Quality drift** | Code Review como gate obligatorio |
| **SDK compatibility issues** | Feature flag permite rollback inmediato a CLI mode |
| **Cost runaway** | Metrics tracking con alertas si cost excede threshold |
| **SDK API changes** | Version pinning de SDK dependency |

## User Journey

### Journey 1: El Overnight Epic Run (Happy Path)

**Persona:** Tomi - Independent Developer

**Situación inicial:**
Tomi termina de planificar con BMAD (PRD → Architecture → Epics & Stories). Tiene 5 stories listas en `sprint-status.yaml` con status `backlog`. Son las 11pm, está cansado pero quiere que el proyecto avance mientras duerme.

**Trigger:**
```bash
# Config ya tiene epic: 1 configurado
bmad-orchestrator run
```

**Flujo de la experiencia:**

1. **Lanzamiento** - El CLI confirma inicio, muestra qué epic va a procesar
2. **Ejecución nocturna** - Para cada story:
   - Create Story (instancia fresca de Claude Code)
   - Dev Story (instancia fresca de Claude Code)
   - Code Review + fixes (instancia fresca de Claude Code)
   - Auto-commit al completar
3. **Progreso persistente** - `progress.txt` se actualiza, `sprint-status.yaml` refleja avances
4. **Completion** - Todas las stories procesadas, pipeline termina limpiamente

**Momento de resolución (mañana siguiente):**
Tomi despierta, abre terminal:
- 5/5 stories con status `done`
- Commits en el repo para cada story
- `git pull && pnpm build && pnpm test` → todo verde
- El código implementado refleja fielmente los artefactos BMAD

**Emoción:** Satisfacción y confianza. "Puedo delegar la ejecución y enfocarme en planificación."

## CLI Tool Requirements

### Command Structure

**Comandos disponibles:**

```bash
bmad-orchestrator init    # Crear archivo de configuración
bmad-orchestrator run     # Ejecutar pipeline según configuración
```

**Filosofía:** Sin flags. Toda la configuración vive en el archivo `bmad-orchestrator.config.json` en la raíz del proyecto. Esto simplifica el uso y permite versionar la configuración junto con el proyecto.

**Shell Completion:**
- Soporte para bash/zsh autocompletado
- Tab completion para comandos

### Output Formats

**Mensajes de progreso:**
```
[12:01:03] Epic 1: Starting...
[12:01:05] Story 1-1: Create Story phase
[12:15:22] Story 1-1: Dev Story phase
[12:45:10] Story 1-1: Code Review phase
[12:52:33] Story 1-1: ✓ Complete
[12:52:35] Story 1-2: Create Story phase
...
```

**Output de Claude Code:**
- Ideal: Stream en tiempo real del output de cada instancia
- Fallback: Nuestro propio tracking (story, fase, progreso)
- Preparar para TUI en el futuro

### Config Schema

**Archivo:** `bmad-orchestrator.config.json` (raíz del proyecto)

**Estructura completa:**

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

**Especificación de campos:**

| Campo | Tipo | Default | Descripción |
|-------|------|---------|-------------|
| `epic` | `number \| null` | `null` | Epic a procesar. `null` = procesar todas las epics con stories pendientes |
| `fromStory` | `string \| null` | `null` | Story desde donde iniciar (ej: `"1-3"`, `"2-1-setup"`). `null` = desde la primera pendiente |
| `verbose` | `boolean` | `false` | Habilitar output detallado de debug |
| `onError` | `"abort" \| "retry" \| "skip"` | `"abort"` | Comportamiento ante errores: `abort` = detener pipeline, `retry` = reintentar story fallida, `skip` = continuar con siguiente |
| `autoCommit` | `boolean` | `true` | Crear commit automático después de cada story completada |
| `resume` | `boolean` | `false` | Auto-resume desde progreso anterior sin prompt de confirmación |

**Comportamiento de defaults:**

1. **Config no existe:** El sistema usa todos los defaults (procesa todas las epics pendientes)
2. **Campo faltante:** El sistema usa el default para ese campo específico
3. **Campo con valor explícito:** El sistema usa el valor del config

**Comando `init`:**

```bash
bmad-orchestrator init
```

Genera `bmad-orchestrator.config.json` con todos los campos en sus valores default. El usuario puede editarlo manualmente según necesidad.

**Ejemplo: Configuración típica overnight**

```json
{
  "epic": 1,
  "verbose": false,
  "onError": "skip",
  "autoCommit": true,
  "resume": true
}
```

**Ejemplo: Debug de una story específica**

```json
{
  "epic": 2,
  "fromStory": "2-3",
  "verbose": true,
  "onError": "abort",
  "autoCommit": false,
  "resume": false
}
```

### Process Management (CRÍTICO)

**Requisito no negociable:**

Cuando el orchestrator termina (normal o forzado), **TODOS los procesos hijos deben terminar**.

**Implementación requerida:**
- Signal handling (SIGINT, SIGTERM, SIGKILL)
- Process group management o tracking explícito de PIDs hijos
- Cleanup garantizado - no procesos zombie de Claude Code
- Diferente a Ralph: el problema de agentes huérfanos NO puede repetirse

## Functional Requirements

### Pipeline Execution

- **FR1:** El sistema puede ejecutar el workflow Create Story invocando una instancia fresca de Claude Code
- **FR2:** El sistema puede ejecutar el workflow Dev Story invocando una instancia fresca de Claude Code
- **FR3:** El sistema puede ejecutar el workflow Code Review invocando una instancia fresca de Claude Code
- **FR4:** El sistema puede procesar stories secuencialmente en el orden definido por sprint-status.yaml
- **FR5:** El sistema puede filtrar la ejecución a una epic específica

### Sprint Status Management

- **FR6:** El sistema puede leer sprint-status.yaml para obtener el estado de stories
- **FR7:** El sistema puede identificar la próxima story a procesar basado en status y prioridad
- **FR8:** El sistema puede actualizar el status de una story en sprint-status.yaml
- **FR9:** El sistema puede detectar cuando todas las stories de una epic están completadas

### State Persistence & Recovery

- **FR10:** El sistema puede guardar el progreso actual en un archivo de estado
- **FR11:** El sistema puede resumir ejecución desde el punto donde se detuvo
- **FR12:** El sistema puede pausar la ejecución de forma controlada
- **FR13:** El sistema puede detectar si hay una ejecución previa incompleta

### Process Lifecycle Management

- **FR14:** El sistema puede spawnar procesos de Claude Code como subprocesos
- **FR15:** El sistema puede capturar signals del sistema operativo (SIGINT, SIGTERM)
- **FR16:** El sistema puede terminar todos los procesos hijos cuando el orchestrator termina
- **FR17:** El sistema puede detectar cuando un proceso de Claude Code ha terminado

### CLI Interface

- **FR18:** El usuario puede ejecutar el comando `run` para iniciar el pipeline según configuración
- **FR19:** El usuario puede ejecutar el comando `init` para generar archivo de configuración con defaults
- **FR20:** El sistema lee configuración desde `bmad-orchestrator.config.json` en raíz del proyecto
- **FR21:** El sistema aplica valores default cuando el archivo de config no existe o le faltan campos

### Version Control Integration

- **FR22:** El sistema puede crear un commit automático después de completar cada story
- **FR23:** El sistema puede generar mensajes de commit descriptivos

### Output & Observability

- **FR24:** El sistema puede mostrar mensajes al iniciar cada fase de ejecución
- **FR25:** El sistema puede mostrar el progreso general (story actual, fase actual)
- **FR26:** El sistema puede mostrar cuando una story se completa exitosamente

### SDK Integration (Growth Phase)

- **FR27:** El sistema puede ejecutar workflows usando Claude Agent SDK con streaming
- **FR28:** El sistema puede capturar métricas por sesión (tokens, cost, duration, tool calls)
- **FR29:** El sistema puede cambiar entre CLI mode y SDK mode via feature flag (`BMAD_USE_SDK`)
- **FR30:** El sistema puede invocar BMAD agents como subagents via SDK (analyst, architect, pm, dev, sm)
- **FR31:** El sistema puede persistir métricas de ejecución a archivo JSON
- **FR32:** El sistema puede mostrar warnings de deprecación cuando CLI mode está activo

### Configuration Management

- **FR33:** El sistema puede leer y parsear archivo JSON de configuración desde raíz del proyecto
- **FR34:** El sistema puede validar que los valores del config son del tipo esperado
- **FR35:** El sistema puede generar archivo de configuración con valores default via comando `init`
- **FR36:** El sistema puede operar sin archivo de config usando defaults para todos los campos
- **FR37:** El sistema puede procesar todas las epics pendientes cuando `epic` es `null` o no está definido

## Non-Functional Requirements

### Reliability

- **NFR1:** El sistema debe completar una ejecución de epic sin crashes no manejados
- **NFR2:** Si un proceso de Claude Code falla, el sistema debe capturar el error y actualizar el estado correctamente
- **NFR3:** El progreso debe persistirse después de cada story completada (no perder trabajo si hay interrupción)
- **NFR4:** Al resumir, el sistema debe continuar exactamente donde se detuvo

### Integration

- **NFR5:** El sistema debe ser compatible con Claude Code CLI (versión actual) y Claude Agent SDK
- **NFR6:** Claude Code debe ejecutarse en el directorio del proyecto para heredar skills, subagents, y hooks configurados
- **NFR7:** El sistema debe leer/escribir sprint-status.yaml sin corromper el formato YAML
- **NFR8:** Los commits de Git deben seguir convenciones estándar (mensaje descriptivo)
- **NFR9:** Los workflows de BMAD deben invocarse con los parámetros correctos según documentación
- **NFR10:** SDK mode debe cargar BMAD Skills correctamente via `settingSources: ['project']`
- **NFR11:** El sistema debe proveer rollback capability de SDK a CLI sin pérdida de funcionalidad
