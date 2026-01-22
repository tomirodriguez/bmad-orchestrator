---
stepsCompleted: [1, 2, 3]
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

## Integration Patterns Analysis

### Patrón de Integración: Subagentes Programáticos para BMAD

**Hallazgo Crítico:** Los agentes BMAD pueden definirse programáticamente usando `AgentDefinition`:

```typescript
import { query, AgentDefinition } from "@anthropic-ai/claude-agent-sdk";

const bmadAgents: Record<string, AgentDefinition> = {
  "analyst": {
    description: "Business Analyst para research y product briefs",
    prompt: "You are Mary, a Strategic Business Analyst...",
    tools: ["Read", "Grep", "Glob", "WebSearch", "WebFetch"],
    model: "sonnet"
  },
  "architect": {
    description: "Solution Architect para diseño técnico",
    prompt: "You are the Solution Architect...",
    tools: ["Read", "Write", "Edit", "Bash", "Grep", "Glob"],
    model: "opus"
  }
};

for await (const message of query({
  prompt: "Use the analyst agent to create a product brief",
  options: {
    allowedTools: ["Read", "Glob", "Grep", "Task"], // Task requerido para subagents
    agents: bmadAgents
  }
})) {
  // Track invocación de subagentes
  if (message.parent_tool_use_id) {
    console.log("Ejecutando dentro de subagente");
  }
}
```

**Beneficios para BMAD:**
- **Context Isolation**: Cada agente BMAD mantiene su propio contexto
- **Parallelization**: Múltiples agentes pueden ejecutarse concurrentemente
- **Tool Restrictions**: Cada agente puede tener tools específicos

_Source: [Subagents in the SDK - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/subagents)_

### Patrón de Integración: Carga de Settings desde Filesystem

**Compatibilidad con CLAUDE.md y Settings de BMAD:**

```typescript
const result = query({
  prompt: "Execute BMAD workflow",
  options: {
    // CRÍTICO: Cargar settings desde proyecto
    settingSources: ['project'],  // Carga CLAUDE.md y .claude/settings.json

    // Usar system prompt de Claude Code para compatibilidad
    systemPrompt: {
      type: 'preset',
      preset: 'claude_code',
      append: "Additional BMAD-specific instructions..."
    },

    allowedTools: ['Read', 'Write', 'Edit', 'Bash', 'Glob', 'Grep', 'Skill']
  }
});
```

**Opciones de `settingSources`:**
| Valor | Ubicación | Uso |
|-------|-----------|-----|
| `'user'` | `~/.claude/settings.json` | Settings globales |
| `'project'` | `.claude/settings.json`, `CLAUDE.md` | Settings de proyecto |
| `'local'` | `.claude/settings.local.json` | Settings locales (gitignored) |

**Importante:** Por defecto el SDK **NO carga** settings del filesystem. Debes especificar `settingSources` explícitamente.

_Source: [Agent SDK Migration Guide](https://platform.claude.com/docs/en/agent-sdk/migration-guide)_

### Patrón de Integración: Skills via Filesystem

**Limitación Importante:** Skills **NO pueden definirse programáticamente**, solo via filesystem.

```typescript
// Para usar skills de BMAD existentes:
const result = query({
  prompt: "/bmad:bmm:workflows:create-story",
  options: {
    settingSources: ['project'],  // REQUERIDO para cargar skills
    allowedTools: ['Skill', 'Read', 'Write', 'Edit', 'Bash']
  }
});
```

Skills se descubren automáticamente desde:
- `~/.claude/skills/` (user)
- `.claude/skills/` (project)

**Alternativa para Comportamientos Programáticos:** Usar subagentes con prompts específicos en lugar de skills.

_Source: [Agent Skills in the SDK](https://platform.claude.com/docs/en/agent-sdk/skills)_

### Patrón de Integración: Session Management

**Resume y Fork de Sesiones:**

```typescript
let sessionId: string | undefined;

// Primera ejecución: capturar session_id
for await (const message of query({
  prompt: "Start BMAD workflow",
  options: { allowedTools: ["Read", "Glob"] }
})) {
  if (message.type === "system" && message.subtype === "init") {
    sessionId = message.session_id;
  }
}

// Resumir sesión con contexto completo
for await (const message of query({
  prompt: "Continue with the next step",
  options: {
    resume: sessionId,        // Continúa sesión existente
    // forkSession: true      // O crear branch nuevo
  }
})) {
  // Claude recuerda TODO el contexto anterior
}
```

**Almacenamiento:** Sessions se guardan en `~/.claude/projects/`

_Source: [Session Management - Anthropic Docs](https://docs.claude.com/en/api/agent-sdk/sessions)_

### Patrón de Integración: MCP Servers Custom

**Crear tools custom para BMAD:**

```typescript
import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

const bmadServer = createSdkMcpServer({
  name: "bmad-tools",
  version: "1.0.0",
  tools: [
    tool(
      "load_workflow",
      "Load and parse a BMAD workflow YAML file",
      {
        workflow_path: z.string().describe("Path to workflow.yaml")
      },
      async (args) => {
        // Implementación custom
        return { content: [{ type: "text", text: "Workflow loaded" }] };
      }
    ),
    tool(
      "update_sprint_status",
      "Update sprint-status.yaml with task progress",
      {
        task_id: z.string(),
        status: z.enum(["pending", "in_progress", "completed"])
      },
      async (args) => {
        // Implementación custom
        return { content: [{ type: "text", text: `Task ${args.task_id} updated` }] };
      }
    )
  ]
});

for await (const message of query({
  prompt: "Load the current workflow",
  options: {
    mcpServers: { "bmad-tools": bmadServer },
    allowedTools: ["mcp__bmad-tools__load_workflow", "mcp__bmad-tools__update_sprint_status"]
  }
})) {
  console.log(message);
}
```

**Naming Convention:** Tool `load_workflow` en server `bmad-tools` → `mcp__bmad-tools__load_workflow`

_Source: [Custom Tools - Anthropic Docs](https://docs.claude.com/en/api/agent-sdk/custom-tools)_
_Source: [MCP Integration - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/mcp)_

### Patrón de Integración: Observabilidad Completa

**Tracking de Ejecución para BMAD Orchestrator:**

```typescript
interface ExecutionMetrics {
  sessionId: string;
  startTime: Date;
  toolCalls: Array<{ tool: string; input: unknown; result: unknown }>;
  errors: string[];
  totalCostUsd: number;
  tokenUsage: { input: number; output: number };
}

const metrics: ExecutionMetrics = {
  sessionId: "",
  startTime: new Date(),
  toolCalls: [],
  errors: [],
  totalCostUsd: 0,
  tokenUsage: { input: 0, output: 0 }
};

for await (const message of query({
  prompt: "Execute BMAD task",
  options: {
    includePartialMessages: true,
    hooks: {
      PreToolUse: [{
        hooks: [async (input) => {
          console.log(`[TOOL START] ${input.tool_name}`);
          return {};
        }]
      }],
      PostToolUse: [{
        hooks: [async (input) => {
          metrics.toolCalls.push({
            tool: input.tool_name,
            input: input.tool_input,
            result: input.tool_response
          });
          return {};
        }]
      }],
      PostToolUseFailure: [{
        hooks: [async (input) => {
          metrics.errors.push(`${input.tool_name}: ${input.error}`);
          console.error(`[TOOL FAILED] ${input.tool_name}: ${input.error}`);
          return {};
        }]
      }]
    }
  }
})) {
  if (message.type === "system" && message.subtype === "init") {
    metrics.sessionId = message.session_id;
  }

  if (message.type === "result") {
    metrics.totalCostUsd = message.total_cost_usd;
    metrics.tokenUsage = {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens
    };

    if (message.is_error) {
      metrics.errors.push(...message.errors);
    }
  }
}

console.log("Execution Metrics:", metrics);
```

_Source: [Agent SDK TypeScript Reference](https://platform.claude.com/docs/en/api/agent-sdk/typescript)_

### Patrón de Integración: Plugins para Extensibilidad

**Cargar plugins de BMAD dinámicamente:**

```typescript
const result = query({
  prompt: "Run BMAD workflow",
  options: {
    plugins: [
      { type: "local", path: "./_bmad/bmm/plugins" }
    ]
  }
});
```

Plugins pueden incluir:
- **Commands**: Slash commands custom
- **Agents**: Subagentes especializados
- **Skills**: Capacidades invocables por modelo
- **Hooks**: Event handlers
- **MCP servers**: Integraciones externas

_Source: [Plugins in the SDK](https://platform.claude.com/docs/en/agent-sdk/plugins)_

### Seguridad: Permissions y Sandbox

**Control de Permisos:**

```typescript
const result = query({
  prompt: "Execute task",
  options: {
    // Modos de permiso
    permissionMode: 'acceptEdits',  // Auto-accept edits
    // permissionMode: 'bypassPermissions',  // Sin restricciones
    // permissionMode: 'plan',  // Solo planificación

    // Control granular de tools
    allowedTools: ['Read', 'Grep', 'Glob'],
    disallowedTools: ['Bash'],  // Explícitamente prohibir

    // Directorios adicionales
    additionalDirectories: ['/path/to/allowed'],

    // Custom permission handler
    canUseTool: async (toolName, input, options) => {
      if (toolName === 'Bash' && input.command?.includes('rm')) {
        return { behavior: 'deny', message: 'Dangerous command blocked' };
      }
      return { behavior: 'allow', updatedInput: input };
    }
  }
});
```

_Source: [Agent SDK TypeScript Reference - Permissions](https://platform.claude.com/docs/en/api/agent-sdk/typescript)_

---
