import {
  describe,
  test,
  expect,
  spyOn,
  beforeEach,
  afterEach,
} from 'bun:test'
import { log } from '@/logger'

describe('log', () => {
  let consoleLogSpy: ReturnType<typeof spyOn>
  let consoleErrorSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    consoleLogSpy = spyOn(console, 'log').mockImplementation(() => {})
    consoleErrorSpy = spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleLogSpy.mockRestore()
    consoleErrorSpy.mockRestore()
  })

  test('info outputs with correct format', () => {
    log.info('Test message')
    expect(consoleLogSpy).toHaveBeenCalled()
    const output = consoleLogSpy.mock.calls[0]?.[0]
    expect(typeof output).toBe('string')
    expect(output).toMatch(/^\[INFO\]\[\d{2}:\d{2}:\d{2}\] Test message$/)
  })

  test('warn outputs with correct format', () => {
    log.warn('Warning message')
    expect(consoleLogSpy).toHaveBeenCalled()
    const output = consoleLogSpy.mock.calls[0]?.[0]
    expect(typeof output).toBe('string')
    expect(output).toMatch(/^\[WARN\]\[\d{2}:\d{2}:\d{2}\] Warning message$/)
  })

  test('error outputs with correct format', () => {
    log.error('Error message')
    expect(consoleErrorSpy).toHaveBeenCalled()
    const output = consoleErrorSpy.mock.calls[0]?.[0]
    expect(typeof output).toBe('string')
    expect(output).toMatch(/^\[ERROR\]\[\d{2}:\d{2}:\d{2}\] Error message$/)
  })

  test('debug with verbose=true produces output', () => {
    log.debug('Debug message', true)
    expect(consoleLogSpy).toHaveBeenCalled()
    const output = consoleLogSpy.mock.calls[0]?.[0]
    expect(typeof output).toBe('string')
    expect(output).toMatch(/^\[DEBUG\]\[\d{2}:\d{2}:\d{2}\] Debug message$/)
  })

  test('debug with verbose=false produces no output', () => {
    log.debug('Debug message', false)
    expect(consoleLogSpy).not.toHaveBeenCalled()
  })

  test('timestamp format is HH:MM:SS', () => {
    log.info('Test')
    const output = consoleLogSpy.mock.calls[0]?.[0]
    if (typeof output !== 'string') {
      throw new Error('Expected output to be a string')
    }
    const match = output.match(/\[(\d{2}:\d{2}:\d{2})\]/)
    expect(match).not.toBeNull()
    const timestamp = match?.[1] ?? ''
    const parts = timestamp.split(':')
    expect(parts.length).toBe(3)
    expect(Number(parts[0])).toBeGreaterThanOrEqual(0)
    expect(Number(parts[0])).toBeLessThanOrEqual(23)
    expect(Number(parts[1])).toBeGreaterThanOrEqual(0)
    expect(Number(parts[1])).toBeLessThanOrEqual(59)
    expect(Number(parts[2])).toBeGreaterThanOrEqual(0)
    expect(Number(parts[2])).toBeLessThanOrEqual(59)
  })
})
