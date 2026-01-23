---
project_name: 'bmad-orchestrator'
user_name: 'Tomi'
date: '2026-01-22'
sections_completed: ['technology_stack', 'language_rules', 'testing_rules', 'code_quality', 'workflow_rules', 'critical_rules']
---

# Project Context for AI Agents

_Critical rules and patterns for implementing bmad-orchestrator. Follow these exactly._

---

## Technology Stack & Versions

| Technology | Version | Notes |
|------------|---------|-------|
| Bun | 1.x | Runtime - use Bun APIs, not Node.js equivalents |
| TypeScript | strict mode | Always enable strict in tsconfig |
| Commander.js | latest | CLI parsing |
| Zod | latest | Schema validation for all external data |
| YAML | latest | Config file parsing |

---

## Critical Implementation Rules

### TypeScript Rules

**NEVER use type casting (`as`) outside tests:**
```typescript
// BAD
const user = data as User

// GOOD
const userResult = userSchema.safeParse(data)
if (!userResult.success) throw new OrchestratorError('YAML_PARSE_ERROR', 'Invalid data')
const user = userResult.data

// GOOD - Allow "as const" since is not a type casting
const status = 'pending' as const
```

**NEVER use non-null assertion (`!`):**
```typescript
// BAD
const name = user!.name

// GOOD
const name = user?.name ?? 'default'
```

**NEVER create barrel files (index.ts re-exports):**
```typescript
// BAD - src/sprint/index.ts
export * from './status-manager'

// GOOD - Direct imports
import { StatusManager } from '@/sprint/status-manager'
```

### Import Rules

**Always use path aliases for cross-module imports:**
```typescript
// GOOD
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

// BAD
import { log } from '../logger'
```

**Use relative imports only within same module:**
```typescript
// Inside src/sprint/
import { StorySelector } from './story-selector'  // OK
```

### Error Handling Rules

**Always use OrchestratorError with error codes:**
```typescript
// GOOD
throw new OrchestratorError('CLAUDE_SPAWN_FAILED', 'Failed to spawn Claude', { pid })

// BAD
throw new Error('Failed to spawn Claude')
```

**Valid error codes:** `NO_STORIES`, `SPRINT_STATUS_NOT_FOUND`, `CLAUDE_SPAWN_FAILED`, `PHASE_TIMEOUT`, `YAML_PARSE_ERROR`, `CONFIG_INVALID`, `CONFIG_PARSE_ERROR`, `INVALID_EPIC_NUMBER`, `FILE_WRITE_ERROR`, `FILE_READ_ERROR`, `ALREADY_RUNNING`, `STORY_NOT_FOUND`, `SDK_QUERY_FAILED`, `INVALID_AGENT_NAME`

### Logging Rules

**Always use the leveled logger, never console.log:**
```typescript
// GOOD
log.info('Story 1-1: Starting phase')
log.error('Phase failed')
log.debug('Claude output', verbose)

// BAD
console.log('Starting...')
```

---

## Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Files | kebab-case | `status-manager.ts` |
| Folders | kebab-case | `sprint/`, `pipeline/` |
| Functions | camelCase | `getNextStory()` |
| Types/Interfaces | PascalCase | `StoryStatus` |
| Constants | SCREAMING_SNAKE | `MAX_RETRIES` |
| Test files | `*.test.ts` | `status-manager.test.ts` |

---

## Process Management Rules (CRITICAL)

**Always register child PIDs immediately after spawn:**
```typescript
const proc = Bun.spawn(['claude', ...args])
childPids.add(proc.pid)
```

**Always unregister on exit (success or failure):**
```typescript
proc.exited.then(() => childPids.delete(proc.pid))
```

**Never leave zombie processes - cleanup handler must kill all:**
```typescript
function cleanup() {
  for (const pid of childPids) {
    process.kill(pid, 'SIGTERM')
  }
}
```

---

## YAML Operations

**Always use atomic writes:**
```typescript
// Write to temp, then rename
await Bun.write(`${path}.tmp`, content)
await rename(`${path}.tmp`, path)
```

**Always validate with Zod before writing:**
```typescript
const result = sprintStatusSchema.safeParse(data)
if (!result.success) throw new OrchestratorError('YAML_PARSE_ERROR', ...)
```

---

## Testing Rules

- Place tests in `__tests__/` mirroring src structure
- Use Bun's built-in test runner
- Fixtures go in `__tests__/fixtures/`
- Test files: `{module-name}.test.ts`

---

## Anti-Patterns to Avoid

1. **Never use `as` casting** - Fix the actual type
2. **Never use `!` assertion** - Use nullish coalescing
3. **Never create index.ts barrel files** - Use direct imports
4. **Never use raw console.log** - Use the logger
5. **Never throw plain Error** - Use OrchestratorError
6. **Never use relative cross-module imports** - Use @/ aliases
7. **Never leave child processes untracked** - Always register PIDs
8. **Never run tests against files without a timeout setup or in watch mode** - Make sure that they wont be running indefinitely if something goes wrong

---

## Before Every Commit

```bash
bun typecheck && bun test
```

**Only the code reviewer is allowed to commit changes after his approval**: When develop a story do not commit