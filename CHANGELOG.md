# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Claude Agent SDK integration with native streaming support
- Real-time message visibility in SDK mode via verbose flag
- Token and cost tracking per phase and pipeline total
- Session ID tracking for observability and debugging
- Detailed error context with SDK error information
- `BMAD_USE_SDK` environment variable for mode selection

### Changed

- Default execution mode remains CLI for stability during transition

### Deprecated

- CLI mode is deprecated and will be removed in v2.0.0
- Use `BMAD_USE_SDK=true` to enable SDK mode

## [0.1.0] - 2026-01-22

### Added

- Initial release
- Pipeline orchestration with three phases: create-story, dev-story, code-review
- Sprint status management via YAML file
- Progress persistence with JSON checkpoint files
- Resume capability for interrupted pipelines
- Lock file mechanism for concurrent run prevention
- Auto-commit after story completion
- Process cleanup ensuring no zombie processes
- CLI with `run` command and comprehensive options
- Typed error handling with OrchestratorError and error codes
- Leveled logging (info, warn, error, debug)
- Verbose mode for detailed debugging output
- Epic completion detection
- Story selection by epic number or specific story key

[Unreleased]: https://github.com/anthropics/bmad-orchestrator/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/anthropics/bmad-orchestrator/releases/tag/v0.1.0
