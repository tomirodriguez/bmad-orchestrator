/**
 * Returns timestamp in HH:MM:SS format
 */
function timestamp(): string {
  return new Date().toTimeString().slice(0, 8)
}

/**
 * Leveled logger for the orchestrator
 */
export const log = {
  info: (msg: string) => console.log(`[INFO][${timestamp()}] ${msg}`),
  warn: (msg: string) => console.log(`[WARN][${timestamp()}] ${msg}`),
  error: (msg: string) => console.error(`[ERROR][${timestamp()}] ${msg}`),
  debug: (msg: string, verbose: boolean) => {
    if (verbose) console.log(`[DEBUG][${timestamp()}] ${msg}`)
  },
}
