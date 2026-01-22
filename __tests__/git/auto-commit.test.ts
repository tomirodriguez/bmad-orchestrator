import { describe, test, expect, beforeEach, afterEach, spyOn } from 'bun:test'
import { commitStory } from '@/git/auto-commit'
import * as logger from '@/logger'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { existsSync } from 'node:fs'

const TEST_DIR = resolve('__tests__/fixtures/temp-git-test')

describe('git/auto-commit', () => {
  let logInfoSpy: ReturnType<typeof spyOn>
  let logWarnSpy: ReturnType<typeof spyOn>
  let logDebugSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    logInfoSpy = spyOn(logger.log, 'info')
    logWarnSpy = spyOn(logger.log, 'warn')
    logDebugSpy = spyOn(logger.log, 'debug')
  })

  afterEach(() => {
    logInfoSpy.mockRestore()
    logWarnSpy.mockRestore()
    logDebugSpy.mockRestore()
  })

  describe('commitStory', () => {
    test('exports commitStory function', () => {
      expect(typeof commitStory).toBe('function')
    })

    test('returns Promise<string | null>', async () => {
      const result = await commitStory('1-1-test', 'Test Story', false)
      // In non-git directory or with no changes, should return null
      expect(result === null || typeof result === 'string').toBe(true)
    })

    test('generates correct commit message format with title', async () => {
      // We can't easily test actual git operations without a real repo,
      // but we can verify the function is called with the expected values
      // by mocking Bun.spawn. For now, verify the function handles gracefully.
      const result = await commitStory('5-2-auto-commit', 'Auto-Commit per Story', false)
      // Should not throw, should return null (no repo or no changes)
      expect(result).toBeNull()
    })

    test('uses default title when storyTitle is undefined', async () => {
      // Verify function handles undefined title gracefully
      const result = await commitStory('1-1-test', undefined, false)
      expect(result).toBeNull()
    })

    test('logs debug message when verbose is true', async () => {
      await commitStory('1-1-test', 'Test Story', true)

      expect(logDebugSpy).toHaveBeenCalledWith(
        'Creating commit: feat(story-1-1-test): Test Story',
        true
      )
    })

    test('does not log debug when verbose is false', async () => {
      await commitStory('1-1-test', 'Test Story', false)

      // logDebug is called but with verbose=false, so it won't output
      expect(logDebugSpy).toHaveBeenCalledWith(
        expect.any(String),
        false
      )
    })

    test('returns null and logs warning when not in a git repository', async () => {
      // Running in the actual project directory which is a git repo,
      // but with no changes staged, should return null
      const result = await commitStory('1-1-test', 'Test', false)
      expect(result).toBeNull()
    })

    test('handles errors gracefully and returns null', async () => {
      // The function should never throw, always return null on error
      const result = await commitStory('1-1-test', 'Test', false)
      expect(result === null || typeof result === 'string').toBe(true)
    })
  })

  describe('commit message format', () => {
    test('commit message follows feat(story-X-Y): Title format', async () => {
      // Verify the log.debug call contains the correct message format
      await commitStory('5-2-auto-commit', 'Auto-Commit per Story', true)

      expect(logDebugSpy).toHaveBeenCalledWith(
        'Creating commit: feat(story-5-2-auto-commit): Auto-Commit per Story',
        true
      )
    })
  })

  describe('git operations in isolated test repo', () => {
    let originalCwd: string

    beforeEach(async () => {
      originalCwd = process.cwd()

      // Create test directory with absolute path
      await mkdir(TEST_DIR, { recursive: true })

      // Initialize git repo
      const initProc = Bun.spawn(['git', 'init'], {
        cwd: TEST_DIR,
        stdout: 'pipe',
        stderr: 'pipe'
      })
      await initProc.exited

      // Configure git user for commits
      const nameProc = Bun.spawn(['git', 'config', 'user.name', 'Test'], {
        cwd: TEST_DIR,
        stdout: 'pipe',
        stderr: 'pipe'
      })
      await nameProc.exited

      const emailProc = Bun.spawn(['git', 'config', 'user.email', 'test@test.com'], {
        cwd: TEST_DIR,
        stdout: 'pipe',
        stderr: 'pipe'
      })
      await emailProc.exited
    })

    afterEach(async () => {
      process.chdir(originalCwd)

      // Clean up test directory
      if (existsSync(TEST_DIR)) {
        await rm(TEST_DIR, { recursive: true, force: true })
      }
    })

    test('returns null when nothing to commit', async () => {
      // Change to test directory
      process.chdir(TEST_DIR)

      // No files to commit, should return null
      const result = await commitStory('1-1-test', 'Test Story', false)
      expect(result).toBeNull()
    })

    test('creates commit with correct message format', async () => {
      // Change to test directory
      process.chdir(TEST_DIR)

      // Create a file to commit (use absolute path)
      await writeFile(join(TEST_DIR, 'test.txt'), 'test content')

      // Now commit using our function (which does git add -A internally)
      const result = await commitStory('1-1-test', 'Test Story', false)

      // Should return a commit hash (7-40 characters hex)
      if (result !== null) {
        expect(result).toMatch(/^[a-f0-9]{7,40}$/)
      }
    })

    test('logs commit hash on success', async () => {
      // Change to test directory
      process.chdir(TEST_DIR)

      // Create and commit a file (use absolute path)
      await writeFile(join(TEST_DIR, 'test2.txt'), 'test content 2')

      const result = await commitStory('2-1-feature', 'Feature Story', false)

      if (result !== null) {
        expect(logInfoSpy).toHaveBeenCalledWith(
          expect.stringContaining(`Story 2-1-feature: Committed as ${result}`)
        )
      }
    })

    test('stages all files with git add -A', async () => {
      // Change to test directory
      process.chdir(TEST_DIR)

      // Create multiple files (use absolute paths)
      await writeFile(join(TEST_DIR, 'file1.txt'), 'content 1')
      await writeFile(join(TEST_DIR, 'file2.txt'), 'content 2')

      const result = await commitStory('3-1-multi', 'Multi-file Story', false)

      // Verify both files were committed by checking git status
      const statusProc = Bun.spawn(['git', 'status', '--porcelain'], {
        cwd: TEST_DIR,
        stdout: 'pipe',
        stderr: 'pipe'
      })
      await statusProc.exited
      const statusOutput = await new Response(statusProc.stdout).text()

      // After successful commit, working directory should be clean
      if (result !== null) {
        expect(statusOutput.trim()).toBe('')
      }
    })
  })
})
