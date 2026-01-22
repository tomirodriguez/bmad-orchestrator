import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { executeDevStory } from '@/pipeline/dev-story'
import * as claude from '@/executor/claude'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

describe('pipeline/dev-story', () => {
  let infoSpy: ReturnType<typeof spyOn>
  let errorSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    infoSpy = spyOn(log, 'info')
    errorSpy = spyOn(log, 'error')
  })

  afterEach(() => {
    infoSpy.mockRestore()
    errorSpy.mockRestore()
  })

  describe('exports', () => {
    test('executeDevStory is exported', () => {
      expect(typeof executeDevStory).toBe('function')
    })
  })

  describe('executeDevStory', () => {
    test('calls executeClaudeCode with correct prompt including story path', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '<promise>COMPLETE</promise>',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeDevStory('2-3-story-selector')

      // dev-story workflow includes story file path for explicit targeting
      expect(mockExecute).toHaveBeenCalledWith(
        '/bmad:bmm:workflows:dev-story _bmad-output/implementation-artifacts/2-3-story-selector.md',
        expect.any(Object)
      )

      mockExecute.mockRestore()
    })

    test('uses custom storyFilePath when provided', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '<promise>COMPLETE</promise>',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeDevStory('2-3-story-selector', { storyFilePath: '/custom/path/story.md' })

      expect(mockExecute).toHaveBeenCalledWith(
        '/bmad:bmm:workflows:dev-story /custom/path/story.md',
        expect.any(Object)
      )

      mockExecute.mockRestore()
    })

    test('returns PhaseResult on success', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: 'output content',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      const result = await executeDevStory('2-3-story-selector')

      expect(result).toMatchObject({
        phase: 'dev-story',
        success: true,
        output: 'output content',
      })
      expect(result.durationMs).toBeGreaterThanOrEqual(0)

      mockExecute.mockRestore()
    })

    test('logs phase start', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeDevStory('2-3-story-selector')

      expect(infoSpy).toHaveBeenCalledWith('Story 2-3-story-selector: Starting dev-story phase')

      mockExecute.mockRestore()
    })

    test('logs phase complete on success', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeDevStory('2-3-story-selector')

      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringMatching(/Story 2-3-story-selector: dev-story phase complete \(\d+ms\)/)
      )

      mockExecute.mockRestore()
    })

    test('throws PHASE_TIMEOUT on failure', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: false,
        stdout: '',
        stderr: 'error message',
        exitCode: 1,
        timedOut: false,
      })

      const error = await executeDevStory('2-3-story-selector').catch((e: unknown) => e)

      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('PHASE_TIMEOUT')
      expect(orchError.message).toContain('dev-story')
      expect(orchError.message).toContain('2-3-story-selector')

      mockExecute.mockRestore()
    })

    test('logs error on failure', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: false,
        stdout: '',
        stderr: '',
        exitCode: 1,
        timedOut: false,
      })

      await executeDevStory('2-3-story-selector').catch(() => {})

      expect(errorSpy).toHaveBeenCalledWith(
        'Story 2-3-story-selector: dev-story phase failed (exit: 1)'
      )

      mockExecute.mockRestore()
    })

    test('passes verbose option to executeClaudeCode', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeDevStory('test-story', { verbose: true })

      expect(mockExecute).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ verbose: true })
      )

      mockExecute.mockRestore()
    })

    test('passes cwd option to executeClaudeCode', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeDevStory('test-story', { cwd: '/custom/path' })

      expect(mockExecute).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ cwd: '/custom/path' })
      )

      mockExecute.mockRestore()
    })

    test('includes context in error', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: false,
        stdout: '',
        stderr: 'stderr content',
        exitCode: 42,
        timedOut: false,
      })

      const error = await executeDevStory('test-story').catch((e: unknown) => e)
      const orchError = error as OrchestratorError

      expect(orchError.context).toMatchObject({
        storyKey: 'test-story',
        phase: 'dev-story',
        exitCode: 42,
        stderr: 'stderr content',
      })

      mockExecute.mockRestore()
    })
  })
})
