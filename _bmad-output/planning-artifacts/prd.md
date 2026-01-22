---
stepsCompleted: ['step-01-init', 'step-02-discovery', 'step-03-success', 'step-04-journeys', 'step-05-domain-skipped', 'step-06-innovation-skipped', 'step-07-project-type', 'step-08-scoping', 'step-09-functional', 'step-10-nonfunctional', 'step-11-polish']
inputDocuments: ['product-brief-bmad-orchestrator-2026-01-21.md', 'research/technical-bmad-orchestrator-feasibility-research-2026-01-21.md']
workflowType: 'prd'
documentCounts:
  briefs: 1
  research: 1
  brainstorming: 0
  projectDocs: 0
classification:
  projectType: cli_tool
  domain: developer_tooling
  complexity: low
  projectContext: greenfield
date: 2026-01-21
author: Tomi
status: complete
---

# Product Requirements Document - bmad-orchestrator

**Author:** Tomi
**Date:** 2026-01-21
**Version:** 1.0

## Executive Summary

**BMAD Orchestrator** es una herramienta CLI que automatiza la Phase 4 (Implementation) del BMAD Method, ejecutando epics completas overnight sin intervención manual.

**Problema:** La ejecución manual de workflows BMAD (Create Story → Dev Story → Code Review) es repetitiva y consume tiempo que podría dedicarse a planificación y diseño.

**Solución:** Un orchestrator que spawna instancias frescas de Claude Code para cada fase, preservando la filosofía de BMAD de "contexto limpio por workflow" mientras automatiza el ciclo completo.

**Diferenciador clave:** A diferencia de otros orquestadores que ejecutan todo en un solo contexto, BMAD Orchestrator respeta la separación de fases que hace efectivo al método BMAD.

**MVP:** CLI que ejecuta epics overnight con pipeline de 3 fases, progress tracking, y auto-commit por story.

## Success Criteria

### User Success

- Ejecutar `bmad-orchestrator run --epic 1` antes de dormir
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

### Measurable Outcomes

| Métrica | Target |
|---------|--------|
| **Fidelidad al intent** | La épica completa refleja lo definido en artefactos BMAD |
| **Ejecución completa** | El pipeline corre de principio a fin sin intervención |
| **Código funcional** | Build + tests pass al finalizar |
| **Adopción personal** | Uso continuo en proyectos reales |

## Product Scope

### MVP (Phase 1)

**Core Features:**
- CLI: `run` con flags `--epic`, `--from-story`, `--with-epic-prep`
- Pipeline secuencial de 3 fases (Create Story → Dev Story → Code Review)
- Progress tracking (`progress.txt`)
- Pause/resume capability
- Auto-commit por story
- Detección de completion (token o cambios en sprint-status.yaml)
- Shell completion (bash/zsh)
- Process cleanup garantizado (no zombies)

**MVP Philosophy:** Problema resuelto mínimo - lo mínimo que demuestra que la automatización overnight funciona mejor que ejecución manual de BMAD.

### Growth (Phase 2)

- TUI con comandos pause/start/exit (estilo Ralph)
- Archivo de configuración TOML
- Mejor visualización de progreso

### Vision (Phase 3)

- Ejecución paralela de stories independientes
- Custom prompt injection por fase
- Validation hooks (build check, test run)
- Integración con CI/CD

### Risk Mitigation

| Riesgo | Mitigación |
|--------|------------|
| **Completion detection** | Referencia: Ralph TUI patterns, token-based o status file watching |
| **Process management** | Referencia: Ralph TUI signal handling |
| **Context limits** | Usar `--add-dir` selectivo, no cargar todo |
| **Quality drift** | Code Review como gate obligatorio |

## User Journey

### Journey 1: El Overnight Epic Run (Happy Path)

**Persona:** Tomi - Independent Developer

**Situación inicial:**
Tomi termina de planificar con BMAD (PRD → Architecture → Epics & Stories). Tiene 5 stories listas en `sprint-status.yaml` con status `backlog`. Son las 11pm, está cansado pero quiere que el proyecto avance mientras duerme.

**Trigger:**
```bash
bmad-orchestrator run --epic 1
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

**Main Command:**
```bash
bmad-orchestrator run [options]
```

**Flags:**

| Flag | Descripción |
|------|-------------|
| `--epic <n>` | Limitar a epic específica |
| `--from-story <key>` | Iniciar desde story específica |
| `--with-epic-prep` | Habilitar preparación de contexto de epic |

**Shell Completion:**
- Soporte para bash/zsh autocompletado
- Tab completion para flags y valores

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

**Dos opciones de configuración:**
1. **Menú interactivo** - Selección guiada de opciones
2. **Archivo de config** - Editable directamente (TOML o similar)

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

- **FR18:** El usuario puede ejecutar el comando `run` para iniciar el pipeline
- **FR19:** El usuario puede especificar una epic con `--epic <n>`
- **FR20:** El usuario puede especificar story inicial con `--from-story <key>`
- **FR21:** El usuario puede habilitar preparación de epic con `--with-epic-prep`

### Version Control Integration

- **FR22:** El sistema puede crear un commit automático después de completar cada story
- **FR23:** El sistema puede generar mensajes de commit descriptivos

### Output & Observability

- **FR24:** El sistema puede mostrar mensajes al iniciar cada fase de ejecución
- **FR25:** El sistema puede mostrar el progreso general (story actual, fase actual)
- **FR26:** El sistema puede mostrar cuando una story se completa exitosamente

## Non-Functional Requirements

### Reliability

- **NFR1:** El sistema debe completar una ejecución de epic sin crashes no manejados
- **NFR2:** Si un proceso de Claude Code falla, el sistema debe capturar el error y actualizar el estado correctamente
- **NFR3:** El progreso debe persistirse después de cada story completada (no perder trabajo si hay interrupción)
- **NFR4:** Al resumir, el sistema debe continuar exactamente donde se detuvo

### Integration

- **NFR5:** El sistema debe ser compatible con Claude Code CLI (versión actual)
- **NFR6:** Claude Code debe ejecutarse en el directorio del proyecto para heredar skills, subagents, y hooks configurados
- **NFR7:** El sistema debe leer/escribir sprint-status.yaml sin corromper el formato YAML
- **NFR8:** Los commits de Git deben seguir convenciones estándar (mensaje descriptivo)
- **NFR9:** Los workflows de BMAD deben invocarse con los parámetros correctos según documentación
