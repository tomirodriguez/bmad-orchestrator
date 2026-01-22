import { describe, test, expect, afterEach, mock, spyOn } from 'bun:test'
import { unlink } from 'node:fs/promises'
import {
  saveProgress,
  loadProgress,
  clearProgress,
  PROGRESS_FILE,
} from '@/progress/progress-manager'
import { log } from '@/logger'
import type { ProgressState } from '@/progress/types'

const TEST_STATE: ProgressState = {
  epicNumber: 1,
  lastCompletedStoryKey: '1-1-project-scaffolding',
  currentPhase: null,
  timestamp: new Date().toISOString(),
  storiesCompleted: 1,
}

async function cleanup(): Promise<void> {
  try {
    await unlink(PROGRESS_FILE)
  } catch {
    // Ignore if doesn't exist
  }
  try {
    await unlink(`${PROGRESS_FILE}.tmp`)
  } catch {
    // Ignore if doesn't exist
  }
}

describe('progress-manager', () => {
  afterEach(cleanup)

  describe('saveProgress', () => {
    test('creates progress file with correct content', async () => {
      await saveProgress(TEST_STATE)

      const file = Bun.file(PROGRESS_FILE)
      const content = await file.text()
      const parsed: unknown = JSON.parse(content)

      expect(parsed).toEqual(
        expect.objectContaining({
          epicNumber: 1,
          lastCompletedStoryKey: '1-1-project-scaffolding',
          storiesCompleted: 1,
        })
      )
    })

    test('uses atomic write (no temp file left behind)', async () => {
      await saveProgress(TEST_STATE)

      const tempFile = Bun.file(`${PROGRESS_FILE}.tmp`)
      const tempExists = await tempFile.exists()

      expect(tempExists).toBe(false)
    })

    test('overwrites existing progress file', async () => {
      await saveProgress(TEST_STATE)

      const updatedState: ProgressState = {
        ...TEST_STATE,
        lastCompletedStoryKey: '1-2-new-story',
        storiesCompleted: 2,
      }
      await saveProgress(updatedState)

      const file = Bun.file(PROGRESS_FILE)
      const content = await file.text()
      const parsed: unknown = JSON.parse(content)

      expect(parsed).toEqual(
        expect.objectContaining({
          lastCompletedStoryKey: '1-2-new-story',
          storiesCompleted: 2,
        })
      )
    })

    test('saves phase when provided', async () => {
      const stateWithPhase: ProgressState = {
        ...TEST_STATE,
        currentPhase: 'dev-story',
      }

      await saveProgress(stateWithPhase)

      const file = Bun.file(PROGRESS_FILE)
      const content = await file.text()
      const parsed: unknown = JSON.parse(content)

      expect(parsed).toEqual(
        expect.objectContaining({
          currentPhase: 'dev-story',
        })
      )
    })
  })

  describe('loadProgress', () => {
    test('returns null when no file exists', async () => {
      const result = await loadProgress()
      expect(result).toBeNull()
    })

    test('returns parsed state when file exists', async () => {
      await saveProgress(TEST_STATE)

      const result = await loadProgress()

      expect(result).not.toBeNull()
      expect(result?.epicNumber).toBe(1)
      expect(result?.lastCompletedStoryKey).toBe('1-1-project-scaffolding')
      expect(result?.storiesCompleted).toBe(1)
    })

    test('throws on invalid JSON', async () => {
      await Bun.write(PROGRESS_FILE, '{ invalid json }')

      await expect(loadProgress()).rejects.toThrow()
    })

    test('throws on invalid schema', async () => {
      const invalidState = {
        epicNumber: -1, // Invalid: must be positive
        lastCompletedStoryKey: '1-1-test',
        currentPhase: null,
        timestamp: new Date().toISOString(),
        storiesCompleted: 0,
      }
      await Bun.write(PROGRESS_FILE, JSON.stringify(invalidState))

      await expect(loadProgress()).rejects.toThrow('Invalid progress file format')
    })

    test('throws on missing required fields', async () => {
      const incompleteState = {
        epicNumber: 1,
        // Missing other required fields
      }
      await Bun.write(PROGRESS_FILE, JSON.stringify(incompleteState))

      await expect(loadProgress()).rejects.toThrow('Invalid progress file format')
    })
  })

  describe('clearProgress', () => {
    test('removes progress file', async () => {
      await saveProgress(TEST_STATE)

      await clearProgress()

      const file = Bun.file(PROGRESS_FILE)
      const exists = await file.exists()

      expect(exists).toBe(false)
    })

    test('does not throw when file does not exist', async () => {
      // Verify no file exists
      const file = Bun.file(PROGRESS_FILE)
      const existsBefore = await file.exists()
      expect(existsBefore).toBe(false)

      // Should complete without throwing
      await clearProgress()

      // Still no file
      const existsAfter = await file.exists()
      expect(existsAfter).toBe(false)
    })
  })

  describe('verbose logging (AC #6)', () => {
    test('saveProgress calls log.debug when verbose=true', async () => {
      const debugSpy = spyOn(log, 'debug')

      await saveProgress(TEST_STATE, true)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('Progress saved'),
        true
      )

      debugSpy.mockRestore()
    })

    test('loadProgress calls log.debug when verbose=true and file exists', async () => {
      await saveProgress(TEST_STATE)
      const debugSpy = spyOn(log, 'debug')

      await loadProgress(true)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('Progress loaded'),
        true
      )

      debugSpy.mockRestore()
    })

    test('loadProgress calls log.debug when verbose=true and no file', async () => {
      const debugSpy = spyOn(log, 'debug')

      await loadProgress(true)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('No progress file found'),
        true
      )

      debugSpy.mockRestore()
    })

    test('clearProgress calls log.debug when verbose=true and file exists', async () => {
      await saveProgress(TEST_STATE)
      const debugSpy = spyOn(log, 'debug')

      await clearProgress(true)

      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('Progress file cleared'),
        true
      )

      debugSpy.mockRestore()
    })
  })
})
