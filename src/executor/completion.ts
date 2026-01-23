/**
 * Pattern to detect completion marker in Claude Code output
 * Matches: <promise>COMPLETE</promise> (case insensitive, with optional whitespace)
 */
export const COMPLETE_PATTERN = /<promise>\s*COMPLETE\s*<\/promise>/i;

/**
 * Checks if Claude Code output indicates completion
 *
 * @param stdout - The stdout from Claude Code
 * @returns true if the completion marker is found
 */
export function isComplete(stdout: string): boolean {
	return COMPLETE_PATTERN.test(stdout);
}
