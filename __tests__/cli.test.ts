import { describe, test, expect } from 'bun:test'
import { spawn } from 'bun'

const CLI_PATH = 'src/cli.ts'

describe('CLI', () => {
  describe('--help', () => {
    test('shows usage information with bmad-orchestrator name', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, '--help'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toContain('bmad-orchestrator')
      expect(output).toContain('run')
    })

    test('shows run command in help output', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, '--help'])
      const output = await new Response(proc.stdout).text()

      expect(output).toContain('run')
    })
  })

  describe('--version', () => {
    test('shows package version', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, '--version'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toMatch(/\d+\.\d+\.\d+/)
    })
  })

  describe('run command', () => {
    test('requires --epic option', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run'], {
        stderr: 'pipe',
      })
      const exitCode = await proc.exited

      expect(exitCode).not.toBe(0)
    })

    test('accepts valid epic number', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--epic', '1'])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('accepts -e shorthand for --epic', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '-e', '2'])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('rejects non-numeric epic value', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--epic', 'abc'], {
        stderr: 'pipe',
      })
      const stderr = await new Response(proc.stderr).text()
      const exitCode = await proc.exited

      expect(exitCode).not.toBe(0)
      expect(stderr).toContain('INVALID_EPIC_NUMBER')
    })

    test('rejects zero epic number', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--epic', '0'], {
        stderr: 'pipe',
      })
      const stderr = await new Response(proc.stderr).text()
      const exitCode = await proc.exited

      expect(exitCode).not.toBe(0)
      expect(stderr).toContain('INVALID_EPIC_NUMBER')
    })

    test('rejects negative epic number', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--epic', '-1'], {
        stderr: 'pipe',
      })
      const stderr = await new Response(proc.stderr).text()
      const exitCode = await proc.exited

      expect(exitCode).not.toBe(0)
      expect(stderr).toContain('INVALID_EPIC_NUMBER')
    })
  })

  describe('--verbose flag', () => {
    test('accepts --verbose flag', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--verbose',
      ])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toContain('[DEBUG]')
    })

    test('accepts -v shorthand for --verbose', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--epic', '1', '-v'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toContain('[DEBUG]')
    })

    test('does not show debug output without --verbose', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--epic', '1'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).not.toContain('[DEBUG]')
    })
  })

  describe('--on-error option', () => {
    test('accepts abort mode', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--on-error',
        'abort',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('accepts retry mode', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--on-error',
        'retry',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('accepts skip mode', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--on-error',
        'skip',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('rejects invalid on-error mode', async () => {
      const proc = spawn(
        [
          'bun',
          'run',
          CLI_PATH,
          'run',
          '--epic',
          '1',
          '--on-error',
          'invalid',
        ],
        {
          stderr: 'pipe',
        }
      )
      const exitCode = await proc.exited

      expect(exitCode).not.toBe(0)
    })

    test('defaults to abort when not specified', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--verbose',
      ])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toContain('onError=abort')
    })
  })

  describe('--no-commit flag', () => {
    test('accepts --no-commit flag', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--no-commit',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('run command help shows --no-commit option', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--help'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toContain('--no-commit')
      expect(output).toContain('Disable auto-commit')
    })

    test('defaults to false (auto-commit enabled) when not specified', async () => {
      // The default behavior is to have auto-commit enabled
      // We can't directly test the option value, but we verify the flag is accepted
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('can be combined with other flags', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--verbose',
        '--no-commit',
        '--on-error',
        'skip',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })
  })

  describe('--from-story option', () => {
    test('accepts --from-story flag with full story key', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--from-story',
        '1-3-configuration-schema-loader',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('accepts -f shorthand for --from-story', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '-f',
        '1-3',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })

    test('run command help shows --from-story option', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--help'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toContain('--from-story')
      expect(output).toContain('-f')
    })

    test('run command help shows example for --from-story', async () => {
      const proc = spawn(['bun', 'run', CLI_PATH, 'run', '--help'])
      const output = await new Response(proc.stdout).text()
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
      expect(output).toMatch(/--from-story.*1-3|e\.g\.\s*1-3/)
    })

    test('can be combined with other flags', async () => {
      const proc = spawn([
        'bun',
        'run',
        CLI_PATH,
        'run',
        '--epic',
        '1',
        '--verbose',
        '--from-story',
        '1-2',
        '--no-commit',
      ])
      const exitCode = await proc.exited

      expect(exitCode).toBe(0)
    })
  })
})
