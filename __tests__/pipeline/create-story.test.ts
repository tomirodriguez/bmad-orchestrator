import { describe, test, expect, spyOn, beforeEach, afterEach } from 'bun:test'
import { executeCreateStory } from '@/pipeline/create-story'
import * as claude from '@/executor/claude'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'

describe('pipeline/create-story', () => {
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
    test('executeCreateStory is exported', () => {
      expect(typeof executeCreateStory).toBe('function')
    })
  })

  describe('executeCreateStory', () => {
    test('calls executeClaudeCode with correct prompt', async () => {
      const mockExecute = spyOn(claude, 'executeClaudeCode').mockResolvedValue({
        success: true,
        stdout: '<promise>COMPLETE</promise>',
        stderr: '',
        exitCode: 0,
        timedOut: false,
      })

      await executeCreateStory('2-3-story-selector')

      expect(mockExecute).toHaveBeenCalledWith(
        '/bmad:bmm:workflows:create-story 2-3-story-selector',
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

      const result = await executeCreateStory('2-3-story-selector')

      expect(result).toMatchObject({
        phase: 'create-story',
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

      await executeCreateStory('2-3-story-selector')

      expect(infoSpy).toHaveBeenCalledWith('Story 2-3-story-selector: Starting create-story phase')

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

      await executeCreateStory('2-3-story-selector')

      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringMatching(/Story 2-3-story-selector: create-story phase complete \(\d+ms\)/)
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

      const error = await executeCreateStory('2-3-story-selector').catch((e: unknown) => e)

      expect(error).toBeInstanceOf(OrchestratorError)
      const orchError = error as OrchestratorError
      expect(orchError.code).toBe('PHASE_TIMEOUT')
      expect(orchError.message).toContain('create-story')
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

      await executeCreateStory('2-3-story-selector').catch(() => {})

      expect(errorSpy).toHaveBeenCalledWith(
        'Story 2-3-story-selector: create-story phase failed (exit: 1)'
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

      await executeCreateStory('test-story', { verbose: true })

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

      await executeCreateStory('test-story', { cwd: '/custom/path' })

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

      const error = await executeCreateStory('test-story').catch((e: unknown) => e)
      const orchError = error as OrchestratorError

      expect(orchError.context).toMatchObject({
        storyKey: 'test-story',
        phase: 'create-story',
        exitCode: 42,
        stderr: 'stderr content',
      })

      mockExecute.mockRestore()
    })
  })
})
