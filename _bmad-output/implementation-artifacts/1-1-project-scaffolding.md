# Story 1.1: Project Scaffolding

Status: done

## Story

As a **developer**,
I want **to have a properly initialized Bun project with all dependencies and folder structure**,
So that **I have a solid foundation to build the orchestrator**.

## Acceptance Criteria

1. **Given** an empty directory **When** the project is initialized **Then** `package.json` exists with correct name and scripts (dev, build, test, typecheck)
2. **Given** project initialization **When** tsconfig.json is created **Then** strict mode is enabled and `@/` path alias is configured pointing to `src/`
3. **Given** project setup **When** dependencies are installed **Then** `commander`, `yaml`, `zod` are in dependencies
4. **Given** project setup **When** dev dependencies are installed **Then** `typescript`, `@types/node` are in devDependencies
5. **Given** project setup **When** folder structure is created **Then** these directories exist: `src/`, `src/config/`, `src/sprint/`, `src/pipeline/`, `src/executor/`, `src/git/`, `src/templates/`, `__tests__/`
6. **Given** project initialization **When** git config is created **Then** `.gitignore` exists with `node_modules`, `dist`, `.env`

## Tasks / Subtasks

- [x] Task 1: Initialize Bun project and install dependencies (AC: #1, #3, #4)
  - [x] Run `bun init -y`
  - [x] Run `bun add commander yaml zod`
  - [x] Run `bun add -D typescript @types/node`
  - [x] Update `package.json` with project name `bmad-orchestrator` and scripts

- [x] Task 2: Configure TypeScript with strict mode and path aliases (AC: #2)
  - [x] Create `tsconfig.json` with strict mode enabled
  - [x] Configure `@/*` path alias pointing to `src/*`
  - [x] Set target to `ESNext` for Bun compatibility
  - [x] Set module resolution to `bundler`

- [x] Task 3: Create project directory structure (AC: #5)
  - [x] Create `src/` directory
  - [x] Create `src/config/` directory
  - [x] Create `src/sprint/` directory
  - [x] Create `src/pipeline/` directory
  - [x] Create `src/executor/` directory
  - [x] Create `src/git/` directory
  - [x] Create `src/templates/` directory
  - [x] Create `__tests__/` directory
  - [x] Create `__tests__/fixtures/` directory

- [x] Task 4: Create .gitignore file (AC: #6)
  - [x] Add `node_modules/` to .gitignore
  - [x] Add `dist/` to .gitignore
  - [x] Add `.env` to .gitignore
  - [x] Add `.bmad-orchestrator.lock` to .gitignore
  - [x] Add `progress.txt` to .gitignore

- [x] Task 5: Create placeholder entry point (AC: #1)
  - [x] Create `src/cli.ts` with minimal placeholder code
  - [x] Verify project builds successfully with `bun run build`
  - [x] Verify typecheck passes with `bun run typecheck`

## Dev Notes

### Critical Architecture Requirements

This story establishes the foundation for the entire bmad-orchestrator project. All subsequent stories depend on this scaffolding being correct.

**From Architecture Document:**
- **Runtime:** Bun 1.x (NOT Node.js) - use Bun APIs, not Node.js equivalents
- **TypeScript:** strict mode MUST be enabled
- **Path aliases:** `@/` MUST point to `src/` for all cross-module imports

### Package.json Scripts (EXACT)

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

### tsconfig.json Configuration (EXACT)

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "dist",
    "rootDir": ".",
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    },
    "types": ["bun-types"]
  },
  "include": ["src/**/*", "__tests__/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**IMPORTANT:** Add `bun-types` to devDependencies: `bun add -D bun-types`

### Complete Directory Structure

```
bmad-orchestrator/
├── README.md
├── package.json
├── tsconfig.json
├── .gitignore
├── src/
│   ├── cli.ts              # Entry point (placeholder)
│   ├── config/             # Empty - Story 1.3
│   ├── sprint/             # Empty - Epic 2
│   ├── pipeline/           # Empty - Epic 3
│   ├── executor/           # Empty - Epic 3
│   ├── git/                # Empty - Epic 5
│   └── templates/          # Empty - Epic 3
├── __tests__/
│   └── fixtures/
└── dist/                   # Build output (gitignored)
```

### Project Structure Notes

- All directories are created empty with `.gitkeep` files to ensure they're tracked in git
- The `src/cli.ts` placeholder should be minimal (just verify imports work)
- No barrel files (`index.ts`) - NEVER create these per project rules
- Use direct imports in all future code

### Naming Conventions (MUST FOLLOW)

| Element | Convention | Example |
|---------|------------|---------|
| Files | kebab-case | `status-manager.ts` |
| Folders | kebab-case | `sprint/`, `pipeline/` |
| Functions | camelCase | `getNextStory()` |
| Types/Interfaces | PascalCase | `StoryStatus` |
| Constants | SCREAMING_SNAKE | `MAX_RETRIES` |

### Verification Checklist

After completing all tasks, verify:
1. `bun run typecheck` passes with no errors
2. `bun run build` produces output in `dist/`
3. All specified directories exist
4. `package.json` has correct scripts and dependencies
5. `tsconfig.json` has `@/` path alias configured

### References

- [Source: architecture.md#Starter Template Evaluation]
- [Source: architecture.md#Project Structure]
- [Source: architecture.md#Implementation Patterns & Consistency Rules]
- [Source: epics.md#Story 1.1: Project Scaffolding]
- [Source: project-context.md#Technology Stack & Versions]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Typecheck passed: `bun run typecheck` completed without errors
- Build passed: `bun run build` produced dist/cli.js (70 bytes)
- All 8 setup tests pass

### Completion Notes List

- Configured package.json with name "bmad-orchestrator" and all required scripts (dev, build, test, typecheck)
- Added commander, yaml, zod as dependencies
- Added typescript, @types/node, bun-types as devDependencies
- Configured tsconfig.json with strict mode, @/* path alias pointing to src/*, ESNext target, bundler moduleResolution
- Created all required directories with .gitkeep files: src/, src/config/, src/sprint/, src/pipeline/, src/executor/, src/git/, src/templates/, __tests__/, __tests__/fixtures/
- Updated .gitignore with node_modules, dist, .env, .bmad-orchestrator.lock, progress.txt
- Created src/cli.ts placeholder entry point
- Created __tests__/setup.test.ts with 8 tests validating all acceptance criteria

### File List

- package.json (modified)
- tsconfig.json (modified)
- .gitignore (modified)
- bun.lock (generated)
- README.md (created by bun init)
- src/cli.ts (created)
- src/config/.gitkeep (created)
- src/sprint/.gitkeep (created)
- src/pipeline/.gitkeep (created)
- src/executor/.gitkeep (created)
- src/git/.gitkeep (created)
- src/templates/.gitkeep (created)
- __tests__/fixtures/.gitkeep (created)
- __tests__/setup.test.ts (created)

## Change Log

- 2026-01-22: Initial implementation of project scaffolding - all tasks completed, all AC satisfied
- 2026-01-22: Code review fixes - removed residual index.ts, updated .gitignore node_modules/, documented bun.lock and README.md in File List
