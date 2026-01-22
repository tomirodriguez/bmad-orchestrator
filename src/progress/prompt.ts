import { log } from '@/logger'
import type { ProgressState } from './types'

/**
 * Prompts user to confirm resume from previous progress
 *
 * @param state - Previous progress state
 * @returns Promise resolving to true if user wants to resume
 */
export async function promptResume(state: ProgressState): Promise<boolean> {
  const phaseInfo = state.currentPhase ? `, phase: ${state.currentPhase}` : ''
  const timeAgo = getTimeAgo(state.timestamp)

  log.info('')
  log.info(`Previous progress found:`)
  log.info(`  Epic: ${state.epicNumber}`)
  log.info(`  Last completed: ${state.lastCompletedStoryKey}${phaseInfo}`)
  log.info(`  Stories completed: ${state.storiesCompleted}`)
  log.info(`  Saved: ${timeAgo}`)
  log.info('')

  const answer = await question('Resume from this point? [Y/n]: ')
  const normalized = answer.trim().toLowerCase()

  // Empty or 'y' means yes
  return normalized === '' || normalized === 'y' || normalized === 'yes'
}

/**
 * Reads a line from stdin
 */
async function question(prompt: string): Promise<string> {
  process.stdout.write(prompt)

  return new Promise(resolve => {
    let input = ''
    process.stdin.setEncoding('utf8')
    process.stdin.resume()
    process.stdin.once('data', (data: string) => {
      input = data
      process.stdin.pause()
      resolve(input.trim())
    })
  })
}

/**
 * Formats timestamp as relative time
 *
 * @param isoTimestamp - ISO 8601 timestamp string
 * @returns Human-readable relative time string
 */
export function getTimeAgo(isoTimestamp: string): string {
  const date = new Date(isoTimestamp)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffDays > 0) return `${diffDays} day(s) ago`
  if (diffHours > 0) return `${diffHours} hour(s) ago`
  if (diffMins > 0) return `${diffMins} minute(s) ago`
  return 'just now'
}
