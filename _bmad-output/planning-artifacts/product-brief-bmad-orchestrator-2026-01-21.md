---
stepsCompleted: [1, 2, 3, 4, 5, 6]
status: complete
inputDocuments: ['research/technical-bmad-orchestrator-feasibility-research-2026-01-21.md']
date: 2026-01-21
author: Tomi
---

# Product Brief: bmad-orchestrator

## Executive Summary

BMAD Orchestrator is a personal automation tool that brings BMAD Method's context-optimized development workflow to headless execution. By combining Ralph TUI's automation patterns with BMAD's disciplined phase separation (Create Story → Dev Story → Code Review), this tool tests the hypothesis that separating concerns across fresh Claude Code instances produces higher quality code than single-agent approaches.

The project addresses a key limitation in existing automation: when a single agent handles everything in one context, results are inconsistent. BMAD's philosophy—where each phase prepares optimal context for the next—should translate well to automated execution.

**MVP scope:** Execute complete epics overnight (3-12 stories) using BMAD's three core phases, with the Code Review agent also implementing any required fixes.

---

## Core Vision

### Problem Statement

Current AI agent automation tools like Ralph TUI execute tasks in a single agent context, combining research, implementation, and review responsibilities. This monolithic approach forces the agent to spend valuable context on investigation rather than focused execution, resulting in inconsistent code quality and unreliable results.

### Problem Impact

- **Context dilution:** Agents juggle too many responsibilities, losing focus on implementation
- **Inconsistent results:** Quality varies because the agent must context-switch between research and coding
- **Lost optimization:** The careful context preparation that makes BMAD effective is absent in single-agent automation

### Why Existing Solutions Fall Short

**Ralph TUI** excels at automation mechanics (task sequencing, error handling, session persistence) but executes everything in one agent. This works for simple tasks but struggles with complex development workflows that benefit from phase separation.

**BMAD Method** excels at context optimization and disciplined workflows but requires manual execution of each phase. The framework is designed for fresh context per workflow, but there's no automation layer to orchestrate this.

### Proposed Solution

BMAD Orchestrator bridges this gap with a simple, phase-separated pipeline:

```
For each Story in Epic:

  1. CREATE STORY (fresh Claude Code instance)
     └── Analyzes epic context, prepares implementation details
     └── Defines acceptance criteria (including tests)
     └── Output: Story file ready for development

  2. DEV STORY (fresh Claude Code instance)
     └── Implements with focused context
     └── Follows story file exactly as written
     └── Output: Implemented code, status → review

  3. CODE REVIEW (fresh Claude Code instance)
     └── Reviews code quality, architecture, tests
     └── Implements any required fixes (same agent)
     └── Output: Approved code, status → done
```

**Key simplification:** The Code Review agent handles both review and fixes, avoiding an extra iteration cycle.

### Key Differentiators

| Aspect | Ralph TUI | BMAD Orchestrator |
|--------|-----------|-------------------|
| **Context per task** | Single agent, shared context | Fresh instance per phase |
| **Workflow philosophy** | Generic task execution | BMAD's optimized development phases |
| **Quality assurance** | Optional, same context | Mandatory review with fresh perspective |
| **Test strategy** | Ad-hoc | Defined in Create Story acceptance criteria |

### Future Considerations (Not MVP)

These are ideas to explore after the core pipeline works:

- **Custom prompt injection:** Ability to add project-specific instructions per phase
- **Additional validation:** Build checks, E2E tests, endpoint verification
- **Flexible review handling:** Option for separate fix agent vs reviewer-fixes-all

**Core principle:** Start simple with BMAD's proven workflow. Add complexity only when needed.

---

## Target Users

### Primary User

**Profile: Independent Developer**

A solo developer who uses AI-assisted development to turn ideas into reality—from proof of concept to production.

**Current Workflow:**
- Uses BMAD Method for planning phases: Analysis → PRD → Epic breakdown
- Implementation phase is currently flexible: manual BMAD workflows or Ralph TUI
- Seeks to automate the implementation phase while preserving BMAD's quality

**Core Need:**
Ability to define epics through BMAD's planning phases, then let automation handle the repetitive Create Story → Dev Story → Code Review cycle overnight.

**Success Criteria:**
- Execute an epic before sleeping
- Wake up to implemented, reviewed code
- Spend mental energy on planning and design, not manual workflow execution

### Secondary Users

N/A for MVP. This is a personal tool. Potential future sharing with colleagues who adopt BMAD, but not a design consideration for initial development.

### User Journey

```
1. PLANNING (manual, BMAD-assisted)
   └── Analysis → PRD → Architecture → Epic breakdown
   └── Output: sprint-status.yaml with stories ready

2. EXECUTION (automated, BMAD Orchestrator)
   └── Run: `bmad-orchestrator run --epic 1`
   └── Go to sleep / do other work

3. REVIEW (next morning)
   └── Check results: stories completed, code reviewed
   └── Handle any edge cases manually if needed
   └── Continue to next epic or ship to production
```

**Key Insight:** The user's valuable time is in planning and decision-making. Execution should be automated.

---

## Success Metrics

### Definition of Success

This is a personal tool. Success is measured pragmatically through usage, not formal KPIs.

**MVP Success:**
- The orchestrator executes a complete epic overnight without manual intervention
- The resulting code is functional (builds, runs, tests pass)
- Quality is subjectively comparable or better than previous approaches

**Ongoing Success:**
- Continued usage for real projects
- Iterative improvements based on practical experience
- Less time spent on manual workflow execution, more time on planning and design

### Business Objectives

N/A - This is a personal project, not a commercial product.

### Key Performance Indicators

**Informal indicators to watch:**
- Does the project run after an overnight epic? (vs Ralph where it sometimes didn't)
- How many stories complete successfully vs need manual fixes?
- Do I keep using it, or go back to manual BMAD / Ralph?

**No formal tracking required.** The tool proves itself through practical use.

---

## MVP Scope

### Core Features

**1. CLI Interface**
```bash
bmad-orchestrator run                      # Run all stories indefinitely
bmad-orchestrator run --epic 1             # Limit to epic 1
bmad-orchestrator run --from-story 1-3     # Start from specific story
bmad-orchestrator run --with-epic-prep     # Enable epic context preparation
```

**2. Story Pipeline (Sequential)**

For each story, execute three fresh Claude Code instances:

| Phase | BMAD Workflow | Output |
|-------|---------------|--------|
| 1. Create Story | `/bmad:bmm:workflows:create-story` | Story file with acceptance criteria |
| 2. Dev Story | `/bmad:bmm:workflows:dev-story` | Implemented code |
| 3. Code Review | `/bmad:bmm:workflows:code-review` | Reviewed + fixed code |

- BMAD's Create Story auto-detects which story to process next
- Code Review agent implements any required fixes (no separate fix phase)
- Auto-commit after each story completion

**3. Progress Tracking (Ralph-style)**
- `progress.txt` file to track current state
- Support for pause (`.pause` file or similar mechanism)
- Resume capability from last completed story
- Completion detection via sprint-status.yaml changes or `<promise>COMPLETE</promise>` token

**4. Output & Logging**
- Stream Claude Code output to terminal (if technically feasible)
- Custom messages for phase transitions: "Starting story 1-3", "Create Story complete", etc.
- Clear indication of overall progress

**5. Foundation from Ralph TUI**

Leverage Ralph's open-source patterns:
- Subprocess management for Claude Code instances
- Error handling and retry logic
- Session persistence architecture
- Completion detection patterns

### Out of Scope for MVP

| Feature | Reason for Deferral |
|---------|---------------------|
| **TUI (Terminal UI)** | Nice to have - start with simple CLI output |
| **Custom prompt injection** | Explore after core pipeline works |
| **Additional validation** | Build checks, E2E tests - future enhancement |
| **Parallel story execution** | Start sequential, optimize later |
| **Remote monitoring** | Personal use doesn't require this |
| **CI/CD integration** | Future consideration |

### MVP Success Criteria

The MVP is successful when:

1. **Runs overnight:** Execute `bmad-orchestrator run` before sleep, wake up to progress
2. **Stories complete:** Multiple stories processed through full Create → Dev → Review cycle
3. **Code works:** Project builds and runs after automated development
4. **Commits exist:** Each completed story has an auto-commit
5. **Resumable:** Can pause and resume without losing progress

### Future Vision

**Phase 2: Polish**
- TUI with pause/start/exit commands (like Ralph)
- Better progress visualization
- Configuration file for defaults

**Phase 3: Advanced**
- Custom prompt injection per phase
- Validation hooks (build check, test run)
- Multiple review cycles if needed

**Phase 4: Ecosystem**
- Parallel story execution for independent stories
- Integration with other BMAD workflows
- Potential sharing with BMAD community
