---
stepsCompleted: [1, 2]
inputDocuments: []
workflowType: 'research'
lastStep: 1
research_type: 'technical'
research_topic: 'Claude SDK Migration - CLI vs SDK para orquestación BMAD'
research_goals: 'Evaluar viabilidad de migrar de Claude Code CLI a Claude SDK para mejor observabilidad (streaming, logs, errores intermedios) manteniendo compatibilidad con agentes y comandos BMAD. Incluye análisis del repo Ralph como referencia.'
user_name: 'Tomi'
date: '2026-01-22'
web_research_enabled: true
source_verification: true
---

# Research Report: Technical

**Date:** 2026-01-22
**Author:** Tomi
**Research Type:** Technical

---

## Research Overview

Este research técnico evalúa la viabilidad de migrar de Claude Code CLI a Claude SDK para mejorar la observabilidad en el proyecto bmad-orchestrator.

---

## Technical Research Scope Confirmation

**Research Topic:** Claude SDK Migration - CLI vs SDK para orquestación BMAD

**Research Goals:** Evaluar viabilidad de migrar de Claude Code CLI a Claude SDK para mejor observabilidad (streaming, logs, errores intermedios) manteniendo compatibilidad con agentes y comandos BMAD. Incluye análisis del repo Ralph como referencia.

**Technical Research Scope:**

- Architecture Analysis - design patterns, frameworks, system architecture
- Implementation Approaches - development methodologies, coding patterns
- Technology Stack - languages, frameworks, tools, platforms
- Integration Patterns - APIs, protocols, interoperability
- Performance Considerations - scalability, optimization, patterns

**Research Methodology:**

- Current web data with rigorous source verification
- Multi-source validation for critical technical claims
- Confidence level framework for uncertain information
- Comprehensive technical coverage with architecture-specific insights

**Scope Confirmed:** 2026-01-22

---

## Technology Stack Analysis

### Claude Code CLI - Arquitectura Actual

El CLI de Claude Code es un archivo monolítico `cli.js` de 10.5MB que corre en Node.js. Incluye binarios nativos de ripgrep y módulos WASM de Tree-sitter para análisis de código.

**Arquitectura en Capas:**
- **Presentation Layer**: React/Ink UI, Status Bar, Input Handler
- **Core Services**: Agent Loop, Session State, Tool Registry, Permissions
- **Integration Layer**: Anthropic API Client, Tool Executors, MCP Servers

**Limitación Principal para BMAD-Orchestrator:**
Cuando se ejecuta programáticamente (spawn → esperar → respuesta), opera como "caja negra" sin visibilidad de estados intermedios.

_Source: [Claude Code Internals - Medium](https://kotrotsos.medium.com/claude-code-internals-part-1-high-level-architecture-9881c68c799f)_
_Source: [How Claude Code is Built - Pragmatic Engineer](https://newsletter.pragmaticengineer.com/p/how-claude-code-is-built)_

### Claude Agent SDK - La Solución

**Hallazgo Crítico:** El Claude Code SDK fue renombrado a **Claude Agent SDK** para reflejar sus capacidades más amplias.

**Package:** `@anthropic-ai/claude-agent-sdk`
**Runtime:** Node.js 18+
**Versión Actual:** v0.2.17 (Enero 2026)

El Agent SDK proporciona las **mismas capacidades que Claude Code CLI** pero de forma programática, incluyendo:
- Tools built-in (Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch)
- Agent loop y context management
- Soporte para subagents
- MCP server integration
- Session management (resume, fork)

_Source: [Agent SDK Overview - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/overview)_
_Source: [GitHub - anthropics/claude-agent-sdk-typescript](https://github.com/anthropics/claude-agent-sdk-typescript)_

### Streaming y Eventos - Solución al Problema de Observabilidad

**Esta es la capacidad clave que resuelve el problema de BMAD:**

```typescript
import { query } from "@anthropic-ai/claude-agent-sdk";

for await (const message of query({
  prompt: "Find and fix the bug in auth.py",
  options: {
    allowedTools: ["Read", "Edit", "Bash"],
    includePartialMessages: true  // ← CLAVE: Habilita streaming
  }
})) {
  // Cada iteración yield un mensaje:
  // - Claude's reasoning
  // - Tool calls
  // - Tool results
  // - Final outcome
  console.log(message);
}
```

**Tipos de Mensajes Disponibles:**
| Tipo | Descripción |
|------|-------------|
| `SDKAssistantMessage` | Respuestas del asistente |
| `SDKUserMessage` | Mensajes de usuario |
| `SDKResultMessage` | Resultado final con métricas |
| `SDKSystemMessage` | Inicialización de sesión |
| `SDKPartialAssistantMessage` | **Eventos de streaming en tiempo real** |

**Información en SDKResultMessage:**
- `duration_ms` - Duración total
- `total_cost_usd` - Costo en USD
- `usage` - Tokens utilizados
- `is_error` - Si hubo error
- `errors[]` - Array de errores si los hubo

_Source: [Agent SDK TypeScript Reference](https://platform.claude.com/docs/en/api/agent-sdk/typescript)_

### Sistema de Hooks - Control Granular

El SDK provee hooks para interceptar y controlar el comportamiento del agente:

**Eventos de Hook Disponibles:**
- `PreToolUse` - Antes de ejecutar una herramienta
- `PostToolUse` - Después de ejecutar una herramienta
- `PostToolUseFailure` - Cuando una herramienta falla
- `SessionStart` / `SessionEnd` - Inicio/fin de sesión
- `Stop` - Cuando el agente se detiene
- `SubagentStart` / `SubagentStop` - Control de subagentes

```typescript
const result = query({
  prompt: "Refactor utils.py",
  options: {
    hooks: {
      PostToolUse: [{
        matcher: "Edit|Write",
        hooks: [async (input) => {
          // Log cada cambio de archivo
          console.log(`Modified: ${input.tool_input?.file_path}`);
          return {};
        }]
      }]
    }
  }
});
```

_Source: [Hooks Guide - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/hooks)_

### Análisis del Repo Ralph

**Hallazgo:** Ralph usa el **CLI, no el SDK**.

**Tecnologías:**
- Shell scripting (100%)
- `jq`, `tmux`, `coreutils`
- Package: `@anthropic-ai/claude-code` (CLI tool)

**Arquitectura:**
1. PRD → JSON Conversion
2. Task Execution Loop (spawn CLI processes)
3. Learning & Persistence (progress.txt, AGENTS.md)

**Mecanismos de Seguridad:**
- Rate limiting (100 calls/hour)
- Circuit breaker pattern
- Auto-timeout (15 minutes)
- Branch isolation

**Conclusión Ralph:** No es una referencia útil para migración a SDK ya que usa el mismo approach de CLI que queremos reemplazar.

_Source: [GitHub - ky-zo/ralph](https://github.com/ky-zo/ralph)_

### Frameworks y Dependencias

**Claude Agent SDK:**
- TypeScript-first design
- Zod para validación de schemas
- AsyncGenerator para streaming
- AbortController para cancelación

**Compatibilidad:**
- Node.js 18+
- Bun
- Deno

**Providers Soportados:**
- Anthropic API (directo)
- Amazon Bedrock (`CLAUDE_CODE_USE_BEDROCK=1`)
- Google Vertex AI (`CLAUDE_CODE_USE_VERTEX=1`)
- Microsoft Foundry (`CLAUDE_CODE_USE_FOUNDRY=1`)

_Source: [Agent SDK Overview](https://platform.claude.com/docs/en/agent-sdk/overview)_

### Comparación Directa: CLI vs SDK

| Aspecto | CLI | SDK |
|---------|-----|-----|
| **Uso** | Interactivo, terminal | Programático, embedding |
| **Streaming** | No disponible programáticamente | ✅ Full streaming con `includePartialMessages` |
| **Hooks** | Via filesystem (.claude/hooks) | ✅ Programáticos, inline |
| **Error Tracking** | Solo salida final | ✅ Eventos granulares |
| **Observabilidad** | Mínima | ✅ Total (cada tool call, resultado, costo) |
| **Best For** | Desarrollo diario | CI/CD, Automatización, Custom apps |

_Source: [Claude Code vs Claude Agent SDK - Dr. Ernesto Lee](https://drlee.io/claude-code-vs-claude-agent-sdk-whats-the-difference-177971c442a9)_
_Source: [Agent SDK Overview](https://platform.claude.com/docs/en/agent-sdk/overview)_

---
