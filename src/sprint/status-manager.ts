import { parse as parseYaml } from 'yaml'
import { log } from '@/logger'
import { OrchestratorError } from '@/errors'
import { SprintStatusSchema, type SprintStatus } from './types'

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
