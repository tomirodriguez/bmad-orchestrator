import { describe, test, expect, beforeEach, afterEach, spyOn } from 'bun:test'
import { updateStoryStatus } from '@/sprint/status-manager'
import { OrchestratorError } from '@/errors'
import { log } from '@/logger'
import { mkdir, rm, readFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'

const TEST_DIR = '__tests__/fixtures/temp-sprint-update'
const TEST_FILE = join(TEST_DIR, 'sprint-status.yaml')
const SOURCE_FIXTURE = '__tests__/fixtures/sprint-status.yaml'

describe('sprint/status-manager updateStoryStatus', () => {
  let infoSpy: ReturnType<typeof spyOn>
  let debugSpy: ReturnType<typeof spyOn>

  beforeEach(async () => {
    // Create temp directory and copy fixture
    await mkdir(TEST_DIR, { recursive: true })
    await copyFile(SOURCE_FIXTURE, TEST_FILE)

    // Set up spies
    infoSpy = spyOn(log, 'info')
    debugSpy = spyOn(log, 'debug')
  })

  afterEach(async () => {
    // Clean up temp directory
    await rm(TEST_DIR, { recursive: true, force: true })

    // Restore spies
    infoSpy.mockRestore()
    debugSpy.mockRestore()
  })

  describe('successful updates', () => {
    test('updates story status correctly', async () => {
      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      expect(content).toContain('1-2-config: in-progress')
    })

    test('updates from backlog to ready-for-dev', async () => {
      await updateStoryStatus('1-3-logging', 'ready-for-dev', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      expect(content).toContain('1-3-logging: ready-for-dev')
    })

    test('updates from in-progress to review', async () => {
      // First set to in-progress
      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)
      // Then update to review
      await updateStoryStatus('1-2-config', 'review', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      expect(content).toContain('1-2-config: review')
    })

    test('updates from review to done', async () => {
      // First set to review
      await updateStoryStatus('1-2-config', 'review', false, TEST_FILE)
      // Then update to done
      await updateStoryStatus('1-2-config', 'done', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      expect(content).toContain('1-2-config: done')
    })

    test('preserves other entries when updating', async () => {
      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      // Original entries should still exist
      expect(content).toContain('1-1-setup: done')
      expect(content).toContain('epic-1: in-progress')
      expect(content).toContain('1-3-logging: backlog')
    })

    test('preserves YAML comments when updating', async () => {
      // Create a file with comments
      const yamlWithComments = `# Header comment
generated: 2026-01-22
project: test-project
tracking_system: file-system
story_location: _bmad-output

# Development status section
development_status:
  # Epic 1 stories
  epic-1: in-progress
  1-1-setup: done
  1-2-config: backlog  # inline comment
  1-3-logging: backlog
`
      await Bun.write(TEST_FILE, yamlWithComments)

      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      // Comments should be preserved
      expect(content).toContain('# Header comment')
      expect(content).toContain('# Development status section')
      expect(content).toContain('# Epic 1 stories')
      // Value should be updated
      expect(content).toContain('1-2-config: in-progress')
    })
  })

  describe('atomic write pattern', () => {
    test('temp file does not exist after successful write', async () => {
      await updateStoryStatus('1-2-config', 'done', false, TEST_FILE)

      // Verify temp file doesn't exist
      const tempFile = Bun.file(`${TEST_FILE}.tmp`)
      const tempExists = await tempFile.exists()
      expect(tempExists).toBe(false)

      // Verify main file was updated
      const content = await readFile(TEST_FILE, 'utf-8')
      expect(content).toContain('1-2-config: done')
    })
  })

  describe('logging', () => {
    test('logs status change with log.info', async () => {
      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)

      expect(infoSpy).toHaveBeenCalled()
      const calls = infoSpy.mock.calls
      const statusUpdateCall = calls.find(
        (call: unknown[]) =>
          typeof call[0] === 'string' && call[0].includes('Status updated')
      )
      expect(statusUpdateCall).toBeDefined()
    })

    test('log message contains old and new status', async () => {
      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)

      const calls = infoSpy.mock.calls
      const statusUpdateCall = calls.find(
        (call: unknown[]) =>
          typeof call[0] === 'string' && call[0].includes('Status updated')
      )
      expect(statusUpdateCall).toBeDefined()
      const message = statusUpdateCall?.[0]
      expect(message).toContain('backlog')
      expect(message).toContain('in-progress')
    })

    test('logs debug message with verbose=true', async () => {
      await updateStoryStatus('1-2-config', 'in-progress', true, TEST_FILE)

      expect(debugSpy).toHaveBeenCalled()
      const calls = debugSpy.mock.calls
      const updateCall = calls.find(
        (call: unknown[]) =>
          typeof call[0] === 'string' && call[0].includes('Updating story status')
      )
      expect(updateCall).toBeDefined()
    })
  })

  describe('error handling', () => {
    test('throws STORY_NOT_FOUND for non-existent story', async () => {
      const result = await updateStoryStatus(
        'non-existent-story',
        'done',
        false,
        TEST_FILE
      ).catch((e: unknown) => e)

      expect(result).toBeInstanceOf(OrchestratorError)
      const error = result as OrchestratorError
      expect(error.code).toBe('STORY_NOT_FOUND')
      expect(error.message).toContain('non-existent-story')
      expect(error.context?.storyKey).toBe('non-existent-story')
    })

    test('throws SPRINT_STATUS_NOT_FOUND for missing file', async () => {
      const result = await updateStoryStatus(
        '1-2-config',
        'done',
        false,
        'nonexistent/path.yaml'
      ).catch((e: unknown) => e)

      expect(result).toBeInstanceOf(OrchestratorError)
      const error = result as OrchestratorError
      expect(error.code).toBe('SPRINT_STATUS_NOT_FOUND')
      expect(error.message).toContain('nonexistent/path.yaml')
    })

    test('throws YAML_PARSE_ERROR for malformed YAML', async () => {
      // Write invalid YAML content
      await Bun.write(TEST_FILE, 'invalid: yaml: content: :::')

      const result = await updateStoryStatus(
        '1-2-config',
        'done',
        false,
        TEST_FILE
      ).catch((e: unknown) => e)

      expect(result).toBeInstanceOf(OrchestratorError)
      const error = result as OrchestratorError
      expect(error.code).toBe('YAML_PARSE_ERROR')
    })

    test('throws YAML_PARSE_ERROR for invalid schema', async () => {
      // Write valid YAML but invalid schema
      await Bun.write(TEST_FILE, 'invalid_key: value\n')

      const result = await updateStoryStatus(
        '1-2-config',
        'done',
        false,
        TEST_FILE
      ).catch((e: unknown) => e)

      expect(result).toBeInstanceOf(OrchestratorError)
      const error = result as OrchestratorError
      expect(error.code).toBe('YAML_PARSE_ERROR')
      expect(error.message).toContain('invalid structure')
    })
  })

  describe('validation', () => {
    test('validates file content after write', async () => {
      // This test ensures the file remains valid YAML after update
      await updateStoryStatus('1-2-config', 'in-progress', false, TEST_FILE)

      // Reading it again should work without errors
      await updateStoryStatus('1-2-config', 'done', false, TEST_FILE)

      const content = await readFile(TEST_FILE, 'utf-8')
      expect(content).toContain('1-2-config: done')
    })
  })
})
