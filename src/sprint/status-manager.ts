import { parse as parseYaml, parseDocument } from 'yaml'
import { rename } from 'node:fs/promises'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import {
  SprintStatusSchema,
  type SprintStatus,
  type StoryStatusValue,
} from './types'
import { parseStoryKey } from './story-selector'

/**
 * Default path for sprint-status.yaml file
 */
const DEFAULT_PATH = '_bmad-output/implementation-artifacts/sprint-status.yaml'

/**
 * Reads and parses the sprint-status.yaml file
 *
 * @param filePath - Path to the sprint-status.yaml file (defaults to standard location)
 * @param verbose - Whether to enable debug logging
 * @returns Parsed and validated SprintStatus object
 * @throws {OrchestratorError} With code SPRINT_STATUS_NOT_FOUND if file doesn't exist
 * @throws {OrchestratorError} With code YAML_PARSE_ERROR if YAML is malformed or schema invalid
 */
export async function readSprintStatus(
  filePath: string = DEFAULT_PATH,
  verbose: boolean = false
): Promise<SprintStatus> {
  log.debug(`Reading sprint status from: ${filePath}`, verbose)

  // Check file existence
  const file = Bun.file(filePath)
  const exists = await file.exists()

  if (!exists) {
    throw new OrchestratorError(
      'SPRINT_STATUS_NOT_FOUND',
      `Sprint status file not found: ${filePath}`,
      { filePath }
    )
  }

  // Read and parse YAML
  let parsed: unknown

  try {
    const content = await file.text()
    parsed = parseYaml(content)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown parsing error'
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      `Failed to parse sprint status YAML: ${message}`,
      { filePath, originalError: message }
    )
  }

  // Validate with Zod
  const result = SprintStatusSchema.safeParse(parsed)

  if (!result.success) {
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Sprint status file has invalid structure',
      { filePath, validationErrors: result.error.flatten() }
    )
  }

  return result.data
}

/**
 * Updates a story's status in sprint-status.yaml
 *
 * @param storyKey - Story key to update (e.g., "5-1-sprint-status-updates")
 * @param newStatus - New status value
 * @param verbose - Whether to enable debug logging
 * @param filePath - Path to sprint-status.yaml (defaults to standard location)
 * @throws {OrchestratorError} With code STORY_NOT_FOUND if story key doesn't exist
 * @throws {OrchestratorError} With code SPRINT_STATUS_NOT_FOUND if file doesn't exist
 * @throws {OrchestratorError} With code YAML_PARSE_ERROR if file is invalid
 */
export async function updateStoryStatus(
  storyKey: string,
  newStatus: StoryStatusValue,
  verbose: boolean = false,
  filePath: string = DEFAULT_PATH
): Promise<void> {
  log.debug(`Updating story status: ${storyKey} -> ${newStatus}`, verbose)

  // Read current file
  const file = Bun.file(filePath)
  const exists = await file.exists()

  if (!exists) {
    throw new OrchestratorError(
      'SPRINT_STATUS_NOT_FOUND',
      `Sprint status file not found: ${filePath}`,
      { filePath }
    )
  }

  // Parse with Document to preserve comments
  let content: string
  let doc: ReturnType<typeof parseDocument>

  try {
    content = await file.text()
    doc = parseDocument(content)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown parsing error'
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      `Failed to parse sprint status YAML: ${message}`,
      { filePath, originalError: message }
    )
  }

  // Validate structure
  const parsed = doc.toJS()
  const result = SprintStatusSchema.safeParse(parsed)

  if (!result.success) {
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Sprint status file has invalid structure',
      { filePath, validationErrors: result.error.flatten() }
    )
  }

  // Verify story exists
  const currentStatus = result.data.development_status[storyKey]
  if (currentStatus === undefined) {
    throw new OrchestratorError(
      'STORY_NOT_FOUND',
      `Story ${storyKey} not found in sprint-status.yaml`,
      { storyKey, filePath }
    )
  }

  // Update status in the document (preserves comments)
  doc.setIn(['development_status', storyKey], newStatus)

  // Re-validate after mutation
  const validateResult = SprintStatusSchema.safeParse(doc.toJS())
  if (!validateResult.success) {
    throw new OrchestratorError(
      'YAML_PARSE_ERROR',
      'Invalid sprint status after update',
      { validationErrors: validateResult.error.flatten() }
    )
  }

  // Serialize back to YAML (preserves comments)
  const newContent = doc.toString()

  // Atomic write: temp file + rename
  const tempPath = `${filePath}.tmp`
  await Bun.write(tempPath, newContent)
  await rename(tempPath, filePath)

  log.info(`Story ${storyKey}: Status updated ${currentStatus} -> ${newStatus}`)
}

/**
 * Checks if all stories in an epic are complete (status = 'done')
 *
 * @param status - Parsed SprintStatus object
 * @param epicNumber - Epic number to check (must be a positive integer)
 * @param verbose - Whether to enable debug logging
 * @returns true if all stories in the epic have status 'done', false otherwise
 *
 * Edge cases:
 * - Returns true if no stories exist for the epic (nothing to do)
 * - Returns true if no stories in the status match the specified epic number
 * - Ignores epic entries (epic-N) and retrospective entries (epic-N-retrospective)
 * - Only checks entries matching story key pattern (X-Y-title)
 *
 * Note: If epicNumber <= 0 or is not a valid number, returns true (no valid stories can match)
 */
export function checkEpicCompletion(
  status: SprintStatus,
  epicNumber: number,
  verbose: boolean = false
): boolean {
  // Validate epicNumber - if invalid, no stories can match, so return true
  if (epicNumber <= 0 || !Number.isFinite(epicNumber)) {
    log.debug(`Invalid epicNumber ${epicNumber}, returning true (no stories to check)`, verbose)
    return true
  }

  log.debug(`Checking epic completion for Epic ${epicNumber}`, verbose)

  // Track if we found any stories for this epic
  let foundStories = false

  for (const [key, storyStatus] of Object.entries(status.development_status)) {
    // Parse the key to check if it's a story in this epic
    const parsed = parseStoryKey(key)

    // Skip non-story keys (epic entries, retrospectives, etc.)
    if (!parsed) continue

    // Skip stories not in this epic
    if (parsed.epicNumber !== epicNumber) continue

    foundStories = true

    // Check if story is NOT done
    if (storyStatus !== 'done') {
      log.debug(`Epic ${epicNumber} incomplete: ${key} has status '${storyStatus}'`, verbose)
      return false
    }
  }

  // If we found stories and all are done, epic is complete
  // If no stories found, epic is complete (nothing to do)
  if (foundStories) {
    log.debug(`Epic ${epicNumber}: All stories are done`, verbose)
  } else {
    log.debug(`Epic ${epicNumber}: No stories found`, verbose)
  }

  return true
}
