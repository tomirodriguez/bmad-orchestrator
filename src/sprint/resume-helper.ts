import type { Story } from './types'

/**
 * Finds the index to start processing from when resuming
 *
 * @param stories - Ordered array of stories to process
 * @param lastCompletedKey - Key of the last completed story
 * @returns Index of first story to process (after lastCompletedKey)
 */
export function findResumeStartIndex(
  stories: Story[],
  lastCompletedKey: string
): number {
  const lastIndex = stories.findIndex(s => s.key === lastCompletedKey)

  // If not found, start from beginning
  if (lastIndex === -1) return 0

  // Start from the story AFTER the last completed one
  return lastIndex + 1
}
