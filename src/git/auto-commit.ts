import { log } from '@/logger'

/**
 * Creates a git commit after successful story completion
 *
 * @param storyKey - Story key (e.g., "5-2-auto-commit-per-story")
 * @param storyTitle - Optional story title for commit message
 * @param verbose - Enable debug logging
 * @returns Commit hash on success, null on failure (non-blocking)
 */
export async function commitStory(
  storyKey: string,
  storyTitle?: string,
  verbose: boolean = false
): Promise<string | null> {
  const title = storyTitle ?? 'Completed story'
  const message = `feat(story-${storyKey}): ${title}`

  log.debug(`Creating commit: ${message}`, verbose)

  try {
    // Stage all changes
    const addProc = Bun.spawn(['git', 'add', '-A'], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await addProc.exited

    if (addProc.exitCode !== 0) {
      const stderrText = await new Response(addProc.stderr).text()
      log.warn(`Git add failed: ${stderrText}`)
      return null
    }

    // Create commit
    const commitProc = Bun.spawn(['git', 'commit', '-m', message], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await commitProc.exited

    // Read both streams before checking exit code to avoid buffer issues
    const stdoutText = await new Response(commitProc.stdout).text()
    const stderrText = await new Response(commitProc.stderr).text()

    if (commitProc.exitCode !== 0) {
      // Check if "nothing to commit" - this is not an error (message is in stdout, not stderr)
      if (stdoutText.includes('nothing to commit')) {
        log.debug('No changes to commit', verbose)
        return null
      }
      log.warn(`Git commit failed: ${stderrText || stdoutText}`)
      return null
    }
    const hashMatch = stdoutText.match(/\[[\w-]+\s+([a-f0-9]{7,40})\]/)
    const hash = hashMatch?.[1] ?? null

    if (hash) {
      log.info(`Story ${storyKey}: Committed as ${hash}`)
    }

    return hash
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    log.warn(`Git operation failed: ${errorMessage}`)
    return null
  }
}
