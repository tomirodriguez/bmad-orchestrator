import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { executeCodeReview } from '@/pipeline/code-review'
import * as claude from '@/executor/claude'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

describe('pipeline/code-review', () => {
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
    test('executeCodeReview is exported', () => {
      expect(typeof executeCodeReview).toBe('function')
    })
  })

  describe('executeCodeReview', () => {
    test('calls executeClaudeCode with correct prompt (no storyKey)', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '<promise>COMPLETE</promise>',
        stderr: '',
        exitCode: 0,
      })

      await executeCodeReview('2-3-story-selector')

      // code-review workflow doesn't include storyKey in prompt
      expect(mockExecute).toHaveBeenCalledWith(
        '/bmad:bmm:workflows:code-review',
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
      })

      const result = await executeCodeReview('2-3-story-selector')

      expect(result).toMatchObject({
        phase: 'code-review',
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
      })

      await executeCodeReview('2-3-story-selector')

      expect(infoSpy).toHaveBeenCalledWith('Story 2-3-story-selector: Starting code-review phase')

      mockExecute.mockRestore()
    })

    test('logs phase complete on success', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
      })

      await executeCodeReview('2-3-story-selector')

      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringMatching(/Story 2-3-story-selector: code-review phase complete \(\d+ms\)/)
      )

      mockExecute.mockRestore()
    })

    test('throws PHASE_TIMEOUT on failure', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: false,
        stdout: '',
        stderr: 'error message',
        exitCode: 1,
      })

      const error = await executeCodeReview('2-3-story-selector').catch((e: unknown) => e)

      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('PHASE_TIMEOUT')
      expect(orchError.message).toContain('code-review')
      expect(orchError.message).toContain('2-3-story-selector')

      mockExecute.mockRestore()
    })

    test('logs error on failure', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: false,
        stdout: '',
        stderr: '',
        exitCode: 1,
      })

      await executeCodeReview('2-3-story-selector').catch(() => {})

      expect(errorSpy).toHaveBeenCalledWith(
        'Story 2-3-story-selector: code-review phase failed (exit: 1)'
      )

      mockExecute.mockRestore()
    })

    test('passes verbose option to executeClaudeCode', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '',
        stderr: '',
        exitCode: 0,
      })

      await executeCodeReview('test-story', { verbose: true })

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
      })

      await executeCodeReview('test-story', { cwd: '/custom/path' })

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
      })

      const error = await executeCodeReview('test-story').catch((e: unknown) => e)
      const orchError = error as OrchestratorError

      expect(orchError.context).toMatchObject({
        storyKey: 'test-story',
        phase: 'code-review',
        exitCode: 42,
        stderr: 'stderr content',
      })

      mockExecute.mockRestore()
    })
  })
})
