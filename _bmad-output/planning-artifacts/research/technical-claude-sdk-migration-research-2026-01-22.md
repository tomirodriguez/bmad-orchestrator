---
stepsCompleted: [1, 2, 3, 4, 5]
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

### Patrón de Integración: Skills via Filesystem ✅

**Los Skills de BMAD funcionan en el SDK** - solo requieren configuración correcta.

```typescript
// Skills de BMAD funcionan con esta configuración:
for await (const message of query({
  prompt: "Help me create a product brief",  // Claude invoca skill automáticamente
  options: {
    cwd: "/path/to/bmad-orchestrator",
    settingSources: ['project'],  // ← CRÍTICO: Carga skills desde .claude/skills/
    allowedTools: ['Skill', 'Read', 'Write', 'Edit', 'Bash', 'Task']  // ← Incluir "Skill"
  }
})) {
  console.log(message);
}
```

**Cómo funcionan los Skills en el SDK:**

| Aspecto | Comportamiento |
|---------|----------------|
| **Definición** | Filesystem artifacts (SKILL.md) - NO programático |
| **Ubicación** | `.claude/skills/` (project) o `~/.claude/skills/` (user) |
| **Carga** | Requiere `settingSources: ['project']` explícito |
| **Habilitación** | Requiere `"Skill"` en `allowedTools` |
| **Invocación** | Claude decide autónomamente cuándo usarlos |
| **Descubrimiento** | Automático al startup desde directorios configurados |

**Skills de BMAD existentes:**
```bash
# Ya están en el proyecto:
.claude/skills/bmad:bmm:workflows:*
.claude/skills/bmad:core:*
# Funcionarán automáticamente con settingSources: ['project']
```

**⚠️ Limitación:** El frontmatter `allowed-tools` en SKILL.md **NO funciona en SDK**. Debes controlar tools a nivel de query options.

**Configuración completa para BMAD:**
```typescript
const bmadSdkConfig = {
  cwd: process.cwd(),
  settingSources: ['project'],  // Carga CLAUDE.md + skills + settings.json
  allowedTools: [
    'Skill',   // ← Habilita skills
    'Read', 'Write', 'Edit',
    'Bash', 'Glob', 'Grep',
    'Task',    // ← Habilita subagentes
    'WebSearch', 'WebFetch'
  ]
};
```

_Source: [Agent Skills in the SDK - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/skills)_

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

## Architectural Patterns and Design

### Patrón Arquitectónico Recomendado: Orchestrator-Worker

Basado en cómo Anthropic construyó su propio sistema multi-agente, el patrón recomendado para BMAD es **Orchestrator-Worker**:

```
┌─────────────────────────────────────────────────────────────┐
│                    BMAD ORCHESTRATOR                        │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │   Lead      │  │   Session    │  │    Metrics &     │   │
│  │ Coordinator │  │   Manager    │  │   Observability  │   │
│  └──────┬──────┘  └──────────────┘  └──────────────────┘   │
│         │                                                   │
│         ▼                                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              SUBAGENT POOL (Parallel)                │  │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐ │  │
│  │  │ Analyst │  │Architect│  │   Dev   │  │   PM    │ │  │
│  │  │  Agent  │  │  Agent  │  │  Agent  │  │  Agent  │ │  │
│  │  └─────────┘  └─────────┘  └─────────┘  └─────────┘ │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

**Características Clave:**
- Lead Coordinator analiza queries, desarrolla estrategia, y spawn subagentes
- Subagentes operan en **paralelo** con contextos aislados
- Coordinator sintetiza resultados y decide si necesita más trabajo
- External Memory para persistir contexto cuando se acerca al límite de tokens

_Source: [How Anthropic Built Their Multi-Agent Research System](https://www.anthropic.com/engineering/multi-agent-research-system)_

### Streaming Input Mode: Arquitectura Recomendada

**Streaming Input** es el modo **recomendado** para BMAD Orchestrator:

```typescript
// RECOMENDADO: Streaming Input Mode
async function* generateBmadMessages() {
  // Mensaje inicial con contexto del workflow
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: "Initialize BMAD workflow for story creation"
    }
  };

  // Esperar condiciones o input externo
  const userInput = await waitForExternalInput();

  // Follow-up dinámico
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: userInput
    }
  };
}

for await (const message of query({
  prompt: generateBmadMessages(),
  options: {
    maxTurns: 50,
    allowedTools: ["Read", "Write", "Edit", "Bash", "Task"],
    agents: bmadAgents
  }
})) {
  processMessage(message);
}
```

**Beneficios de Streaming Input:**
| Característica | Single Message | Streaming Input |
|----------------|----------------|-----------------|
| Image uploads | ❌ | ✅ |
| Queued messages | ❌ | ✅ |
| Interruption | ❌ | ✅ |
| Hooks support | Limited | ✅ Full |
| Real-time feedback | ❌ | ✅ |
| Multi-turn natural | ❌ | ✅ |

_Source: [Streaming Input Mode - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/streaming-vs-single-mode)_

### Patrón de Context Management

Anthropic encontró que **token usage explica 80% de la varianza** en performance. Estrategia recomendada:

```typescript
interface BmadContextManager {
  // Short-term: Current task
  currentTask: TaskContext;

  // Medium-term: Session state
  sessionState: {
    workflowProgress: string[];
    agentHistory: AgentInvocation[];
  };

  // Long-term: External memory
  externalMemory: {
    researchPlan: string;      // Guardar en archivo
    synthesizedFindings: string;
  };
}

// Cuando se acerca al límite de contexto:
async function handleContextOverflow(sessionId: string) {
  // 1. Guardar estado esencial a external memory
  await saveToMemory(currentState);

  // 2. Spawn fresh subagent con contexto limpio
  for await (const message of query({
    prompt: "Continue from saved context",
    options: {
      forkSession: true,  // Fork en lugar de continuar
      resume: sessionId
    }
  })) {
    // Subagente fresco con contexto de handoff
  }
}
```

_Source: [How Anthropic Built Their Multi-Agent Research System](https://www.anthropic.com/engineering/multi-agent-research-system)_

### Patrón de Parallel Tool Execution

Subagentes pueden ejecutar **3+ tools en paralelo**, reduciendo tiempo hasta 90%:

```typescript
// El SDK maneja paralelización automáticamente
const parallelAgents: Record<string, AgentDefinition> = {
  "style-checker": {
    description: "Check code style and formatting",
    prompt: "Analyze code style...",
    tools: ["Read", "Grep", "Glob"]
  },
  "security-scanner": {
    description: "Scan for security vulnerabilities",
    prompt: "Scan for security issues...",
    tools: ["Read", "Grep", "Glob"]
  },
  "test-coverage": {
    description: "Analyze test coverage",
    prompt: "Analyze test coverage...",
    tools: ["Read", "Grep", "Glob", "Bash"]
  }
};

// Orchestrator puede invocar múltiples subagentes en paralelo
for await (const message of query({
  prompt: "Run code review: use style-checker, security-scanner, and test-coverage agents in parallel",
  options: {
    allowedTools: ["Read", "Glob", "Grep", "Task"],
    agents: parallelAgents
  }
})) {
  // Resultados llegan a medida que cada subagente termina
}
```

_Source: [AI Agent Orchestration Patterns - Microsoft Azure](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns)_
_Source: [Multi-Agent Orchestration - AWS](https://aws.amazon.com/solutions/guidance/multi-agent-orchestration-on-aws/)_

### Patrón de Error Handling y Circuit Breaker

**Best Practice:** Surface errors en lugar de ocultarlos:

```typescript
interface CircuitBreakerState {
  failures: number;
  lastFailure: Date | null;
  state: 'closed' | 'open' | 'half-open';
}

const circuitBreaker: Record<string, CircuitBreakerState> = {};

async function executeWithCircuitBreaker(
  agentName: string,
  task: () => Promise<void>
) {
  const cb = circuitBreaker[agentName] ?? {
    failures: 0,
    lastFailure: null,
    state: 'closed'
  };

  if (cb.state === 'open') {
    // Check if enough time has passed
    const cooldown = 60000; // 1 minute
    if (Date.now() - (cb.lastFailure?.getTime() ?? 0) > cooldown) {
      cb.state = 'half-open';
    } else {
      throw new Error(`Circuit breaker open for ${agentName}`);
    }
  }

  try {
    await task();
    cb.failures = 0;
    cb.state = 'closed';
  } catch (error) {
    cb.failures++;
    cb.lastFailure = new Date();

    if (cb.failures >= 3) {
      cb.state = 'open';
    }

    throw error;
  }
}
```

_Source: [AI Agent Orchestration Patterns - Microsoft Azure](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns)_

### Patrón de Human-in-the-Loop

Para decisiones críticas, usar el hook `PermissionRequest`:

```typescript
for await (const message of query({
  prompt: "Deploy to production",
  options: {
    permissionMode: 'default',  // Requiere aprobación
    hooks: {
      PermissionRequest: [{
        hooks: [async (input) => {
          // High-stakes actions require human approval
          if (input.tool_name === 'Bash' &&
              input.tool_input?.command?.includes('deploy')) {

            const approved = await requestHumanApproval({
              action: 'Production Deployment',
              details: input.tool_input.command
            });

            return {
              decision: approved ? 'approve' : 'block',
              reason: approved ? 'Human approved' : 'Human rejected'
            };
          }
          return {};
        }]
      }]
    }
  }
})) {
  // Process messages
}
```

_Source: [AI Agent Orchestration - Kanerika](https://kanerika.com/blogs/ai-agent-orchestration/)_

### Arquitectura de Datos: Estado del Workflow

```typescript
// Estructura de estado para BMAD workflows
interface BmadWorkflowState {
  // Identificación
  workflowId: string;
  sessionId: string;

  // Progreso
  currentPhase: 'analysis' | 'planning' | 'implementation' | 'review';
  completedSteps: string[];
  pendingSteps: string[];

  // Artifacts
  artifacts: {
    productBrief?: string;
    prd?: string;
    architecture?: string;
    stories?: string[];
  };

  // Métricas
  metrics: {
    totalCostUsd: number;
    totalTokens: { input: number; output: number };
    duration: number;
    agentInvocations: number;
  };

  // Errores
  errors: Array<{
    timestamp: Date;
    agent: string;
    error: string;
    recovered: boolean;
  }>;
}

// Persistencia en archivo YAML para recuperación
async function saveWorkflowState(state: BmadWorkflowState) {
  await fs.writeFile(
    `_bmad-output/workflow-state-${state.workflowId}.yaml`,
    yaml.stringify(state)
  );
}
```

### Regla de Decisión: ¿Cuándo usar Orchestrator?

**Usar orchestrador si tienes 3+ de estos:**
- State management complejo
- Branching/conditional logic
- Parallelization de tareas
- Múltiples tools/LLMs
- Observabilidad estricta

**BMAD cumple todos ✅** → Orchestrator pattern es la elección correcta.

_Source: [Multi-agent Systems - LangChain](https://docs.langchain.com/oss/python/langchain/multi-agent)_

---

## Implementation Approaches and Technology Adoption

### Estrategia de Migración: Incremental (Recomendada)

**NO hacer Big Bang.** La migración incremental es la estrategia recomendada:

```
Fase 1: Proof of Concept
├── Crear wrapper básico del SDK
├── Migrar UN workflow simple (ej: research)
├── Validar streaming y observabilidad
└── Benchmark: CLI vs SDK performance

Fase 2: Core Infrastructure
├── Implementar BmadOrchestrator class
├── Definir todos los AgentDefinition
├── Configurar hooks de observabilidad
└── Integrar con sistema de métricas existente

Fase 3: Workflow Migration (uno a uno)
├── Migrar workflows de Análisis
├── Migrar workflows de Planning
├── Migrar workflows de Implementation
└── Migrar workflows de Review

Fase 4: Deprecate CLI
├── Feature parity validation
├── Performance comparison
├── Documentación actualizada
└── Sunset CLI implementation
```

**Ventajas del approach incremental:**
- Issues en un componente no bloquean otros
- Diferentes miembros del equipo pueden trabajar en paralelo
- Rollback fácil si algo falla
- Validación continua de funcionalidad

_Source: [TypeScript Progressive Adoption Strategy](https://dev.to/tianyaschool/typescripts-progressive-adoption-strategy-for-front-end-projects-1dl3)_
_Source: [How Unsplash Migrated to TypeScript](https://gist.github.com/OliverJAsh/13b5410843d6bee692927897f0c84197)_

### CI/CD Integration

**Principios clave para CI/CD con Agent SDK:**

```typescript
// .claude/settings.json para CI
{
  "permissions": {
    "allow": ["Read", "Grep", "Glob"],
    "deny": ["Write", "Edit", "Bash"]  // Read-only en CI
  }
}
```

```yaml
# GitHub Actions workflow
name: BMAD Agent Tests
on: [pull_request]

jobs:
  agent-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Run agent tests
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          # Single-message mode para CI (no streaming)
          npm run test:agents -- --output-format json
```

**Best Practices CI:**
- API key dedicada para CI (no usar personal)
- Single-message mode (más predecible que streaming)
- Read-only permissions por defecto
- maxTurns limitado para prevenir loops

_Source: [Claude Code CI/CD Integration Guide](https://skywork.ai/blog/how-to-integrate-claude-code-ci-cd-guide-2025/)_
_Source: [Hosting the Agent SDK - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/hosting)_

### Deployment Patterns para BMAD

**Pattern Recomendado: Hybrid Sessions**

```typescript
// Hybrid: Ephemeral containers + session state persistence
interface BmadDeploymentConfig {
  // Container ephemeral pero estado persistido
  containerLifecycle: 'ephemeral';

  // Estado recuperable desde archivo/DB
  stateRecovery: {
    source: '_bmad-output/workflow-state-*.yaml';
    sessionResume: true;
  };

  // Recursos por container
  resources: {
    memory: '1GiB';
    disk: '5GiB';
    cpu: 1;
  };

  // Network: Solo API de Anthropic + MCP servers
  network: {
    allowedHosts: ['api.anthropic.com'];
    mcpServers: ['localhost:3000'];
  };
}
```

**Cuándo usar cada pattern:**

| Pattern | Uso | Ejemplo BMAD |
|---------|-----|--------------|
| Ephemeral | One-off tasks | Code review de un PR |
| Long-Running | Proactive agents | Sprint monitoring agent |
| **Hybrid** | Multi-step workflows | Story creation, research |
| Single Container | Agent collaboration | Party mode discussions |

_Source: [Hosting the Agent SDK - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/hosting)_

### Security: Sandbox Configuration

**Configuración de seguridad para producción:**

```typescript
import { query } from "@anthropic-ai/claude-agent-sdk";

for await (const message of query({
  prompt: "Execute BMAD workflow",
  options: {
    // Sandbox settings
    sandbox: {
      enabled: true,
      allowedPaths: [
        process.cwd(),  // Solo proyecto actual
        '/tmp/bmad-workspace'
      ],
      networkAccess: 'restricted',  // Solo allowedHosts
      allowedHosts: ['api.anthropic.com']
    },

    // Permission boundaries
    permissionMode: 'acceptEdits',  // Auto-accept dentro de allowedPaths

    // Tool restrictions
    allowedTools: ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Task'],
    disallowedTools: ['Bash'],  // No shell en producción

    // Custom validation
    canUseTool: async (toolName, input) => {
      // Block writes fuera del workspace
      if (toolName === 'Write' || toolName === 'Edit') {
        const path = input.file_path as string;
        if (!path.startsWith(process.cwd())) {
          return { behavior: 'deny', message: 'Write outside workspace blocked' };
        }
      }
      return { behavior: 'allow', updatedInput: input };
    }
  }
})) {
  // Process messages
}
```

**Niveles de aislamiento:**

| Tecnología | Fortaleza | Overhead | Recomendación |
|------------|-----------|----------|---------------|
| Sandbox Runtime | Bueno | Muy bajo | Dev/CI |
| Docker | Dependiente | Bajo | Staging |
| gVisor | Excelente | Medio | Multi-tenant |
| VM (Firecracker) | Excelente | Alto | Producción crítica |

_Source: [Secure Deployment - Anthropic Docs](https://platform.claude.com/docs/en/agent-sdk/secure-deployment)_

### Observability y Cost Tracking

**Framework de métricas para BMAD:**

```typescript
interface BmadMetricsFramework {
  // Per-request metrics
  request: {
    sessionId: string;
    workflowId: string;
    agentName: string;
    startTime: Date;
    endTime: Date;
    durationMs: number;
  };

  // Token metrics (80% de varianza en performance!)
  tokens: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheCreationTokens: number;
  };

  // Cost metrics
  cost: {
    totalUsd: number;
    perAgentUsd: Record<string, number>;
    perToolUsd: Record<string, number>;
  };

  // Tool metrics
  tools: {
    invocations: Array<{
      tool: string;
      success: boolean;
      latencyMs: number;
      input: unknown;
    }>;
    successRate: number;
    avgLatencyMs: number;
  };

  // Error tracking
  errors: Array<{
    timestamp: Date;
    type: 'tool_failure' | 'api_error' | 'timeout' | 'circuit_breaker';
    message: string;
    recovered: boolean;
  }>;
}

// Real-time cost tracking
function trackCosts(message: SDKResultMessage) {
  const costPerInputToken = 0.000003;   // Claude Sonnet
  const costPerOutputToken = 0.000015;

  const estimatedCost =
    message.usage.input_tokens * costPerInputToken +
    message.usage.output_tokens * costPerOutputToken;

  // Alert si cost excede threshold
  if (estimatedCost > COST_ALERT_THRESHOLD) {
    alertOps(`High cost detected: $${estimatedCost.toFixed(4)}`);
  }

  return estimatedCost;
}
```

**Herramientas de observabilidad recomendadas:**

| Herramienta | Uso | Integración |
|-------------|-----|-------------|
| Datadog | Full-stack monitoring | LLM Observability plugin |
| Grafana | Dashboards y alertas | AI Observability module |
| LangSmith | LLM tracing específico | Direct integration |
| AgentOps | Multi-agent monitoring | SDK hooks |

_Source: [AI Agent Observability - IBM](https://www.ibm.com/think/insights/ai-agent-observability)_
_Source: [AI Cost Observability - Portkey](https://portkey.ai/blog/ai-cost-observability-a-practical-guide-to-understanding-and-managing-llm-spend/)_
_Source: [AI Agent Cost Optimization - Galileo](https://galileo.ai/blog/ai-agent-cost-optimization-observability)_

### Testing Strategy

**Test-Driven Development con Agent SDK:**

```typescript
// tests/agents/analyst.test.ts
import { query } from "@anthropic-ai/claude-agent-sdk";
import { bmadAgents } from "../../src/agents";

describe("Analyst Agent", () => {
  it("should create a product brief from requirements", async () => {
    const messages: SDKMessage[] = [];

    for await (const message of query({
      prompt: "Create a product brief for: A CLI tool that helps developers",
      options: {
        agents: { analyst: bmadAgents.analyst },
        allowedTools: ["Read", "Grep", "Glob", "Task"],
        maxTurns: 10,  // Limit para tests
        // Mock external services
        mcpServers: { "mock-web": mockWebServer }
      }
    })) {
      messages.push(message);
    }

    const result = messages.find(m => m.type === "result");

    expect(result?.is_error).toBe(false);
    expect(result?.result).toContain("Product Brief");
  });
});
```

**Deployment gates:**

```yaml
# Pre-deployment checklist
quality_gates:
  - tests_pass: true
  - coverage_minimum: 80%
  - no_security_vulnerabilities: true
  - cost_per_run_under: $0.50
  - avg_latency_under: 30s

rollout:
  strategy: canary
  initial_percentage: 5%
  increment: 10%
  rollback_on:
    - error_rate > 5%
    - cost_spike > 200%
    - latency_p99 > 60s
```

_Source: [Claude Code Best Practices - Anthropic](https://www.anthropic.com/engineering/claude-code-best-practices)_
_Source: [Building Agents with Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk)_

### Risk Assessment and Mitigation

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Skills allowed-tools ignorado | Baja | Bajo | Controlar tools en query options |
| Performance degradation | Baja | Medio | Benchmark antes de migrar cada workflow |
| Cost increase | Media | Medio | Observabilidad de tokens + alertas |
| Breaking changes en SDK | Baja | Alto | Pin version, test en staging primero |
| Context overflow | Media | Medio | External memory + session fork |

**Rollback plan:**

```typescript
// Feature flag para rollback rápido
const USE_SDK = process.env.BMAD_USE_SDK === 'true';

async function executeWorkflow(workflow: BmadWorkflow) {
  if (USE_SDK) {
    return executeWithSdk(workflow);
  } else {
    return executeWithCli(workflow);  // Fallback a CLI
  }
}
```

---

## Technical Research Recommendations

### Implementation Roadmap

```
┌─────────────────────────────────────────────────────────────────┐
│                    BMAD SDK MIGRATION ROADMAP                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  EPIC 1: Foundation (Sprint 1-2)                               │
│  ├── 1.1 Setup SDK infrastructure                              │
│  ├── 1.2 Create BmadOrchestrator class                         │
│  ├── 1.3 Define AgentDefinition for all BMAD agents            │
│  ├── 1.4 Implement observability hooks                         │
│  └── 1.5 Create test harness                                   │
│                                                                 │
│  EPIC 2: Workflow Migration (Sprint 3-4)                       │
│  ├── 2.1 Migrate research workflow (PoC)                       │
│  ├── 2.2 Migrate product-brief workflow                        │
│  ├── 2.3 Migrate PRD workflow                                  │
│  ├── 2.4 Migrate architecture workflow                         │
│  └── 2.5 Migrate story creation workflow                       │
│                                                                 │
│  EPIC 3: Production Hardening (Sprint 5)                       │
│  ├── 3.1 Security audit & sandbox config                       │
│  ├── 3.2 Cost optimization & alerts                            │
│  ├── 3.3 CI/CD integration                                     │
│  ├── 3.4 Documentation & runbooks                              │
│  └── 3.5 Deprecate CLI implementation                          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Technology Stack Recommendations

**Recomendado:**

| Componente | Tecnología | Justificación |
|------------|------------|---------------|
| SDK | `@anthropic-ai/claude-agent-sdk` | Official, mismo motor que CLI |
| Runtime | Node.js 20+ | LTS, mejor performance |
| Type Safety | TypeScript strict | 78% enterprise adoption |
| Validation | Zod | SDK usa Zod internamente |
| Testing | Vitest | Fast, TypeScript-first |
| Observability | Grafana + custom hooks | Flexible, cost-effective |
| Container | Docker + gVisor | Balance security/performance |

### Skill Development Requirements

**Conocimientos requeridos:**

1. **TypeScript Avanzado**
   - AsyncGenerators
   - Generic types
   - Type guards

2. **Claude Agent SDK**
   - Streaming patterns
   - Hook system
   - Subagent configuration

3. **Observability**
   - Token tracking
   - Cost attribution
   - Anomaly detection

### Success Metrics and KPIs

| Métrica | Target | Medición |
|---------|--------|----------|
| **Observabilidad** | 100% de tool calls tracked | Hooks PostToolUse |
| **Error Visibility** | 100% errores capturados | Hooks PostToolUseFailure |
| **Cost per Workflow** | < $0.50 promedio | SDKResultMessage.total_cost_usd |
| **Latency P95** | < 45s por workflow step | Timestamps en hooks |
| **Feature Parity** | 100% workflows migrados | Checklist manual |
| **Test Coverage** | > 80% | Vitest coverage |

---

## Conclusión del Research

### Viabilidad: ✅ MUY ALTA

La migración de CLI a SDK es **totalmente viable** y **altamente recomendada** para BMAD:

1. **El SDK provee las mismas capacidades que el CLI** - mismo motor, mismos tools
2. **Resuelve el problema de observabilidad** - streaming, hooks, métricas granulares
3. **Skills de BMAD funcionan sin modificación** - solo requieren `settingSources: ['project']`
4. **Subagentes programáticos** - para lógica adicional que requiera definición en código
5. **Settings de filesystem soportados** - CLAUDE.md, settings.json, y skills funcionan
6. **Session management** - resume, fork para workflows multi-step

### Compatibilidad de Skills ✅

| Componente BMAD | Funciona en SDK | Configuración Requerida |
|-----------------|-----------------|-------------------------|
| Skills (`bmad:bmm:workflows:*`) | ✅ Sí | `settingSources: ['project']` + `allowedTools: ['Skill']` |
| CLAUDE.md | ✅ Sí | `settingSources: ['project']` |
| Agentes (`.claude/agents/`) | ✅ Sí | `settingSources: ['project']` + `allowedTools: ['Task']` |
| Settings (`.claude/settings.json`) | ✅ Sí | `settingSources: ['project']` |

### Única Limitación Menor

El frontmatter `allowed-tools` en SKILL.md no funciona en SDK - los tools se controlan a nivel de query options. Esto no afecta la funcionalidad, solo la forma de configurar permisos.

### Recomendación Final

**Proceder con la migración** usando estrategia incremental:
1. PoC con workflow de research (validar skills + streaming)
2. Confirmar que todos los skills de BMAD funcionan
3. Migrar workflows uno a uno
4. Deprecar CLI cuando haya feature parity

**Riesgo de migración: BAJO** - Los skills existentes funcionan, solo hay que configurar correctamente el SDK.

---

**Research completado:** 2026-01-22
**Autor:** Mary (Business Analyst) con Tomi
**Confianza en hallazgos:** Alta [Múltiples fuentes verificadas, documentación oficial de Anthropic]
