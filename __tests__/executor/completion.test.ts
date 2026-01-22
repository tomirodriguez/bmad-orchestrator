import { describe, test, expect } from 'bun:test'
import { isComplete, COMPLETE_PATTERN } from '@/executor/completion'

describe('executor/completion', () => {
  describe('COMPLETE_PATTERN', () => {
    test('is a RegExp', () => {
      expect(COMPLETE_PATTERN).toBeInstanceOf(RegExp)
    })

    test('is case insensitive', () => {
      expect(COMPLETE_PATTERN.flags).toContain('i')
    })
  })

  describe('isComplete', () => {
    test('returns true for exact match', () => {
      expect(isComplete('<promise>COMPLETE</promise>')).toBe(true)
    })

    test('returns true for lowercase', () => {
      expect(isComplete('<promise>complete</promise>')).toBe(true)
    })

    test('returns true for mixed case', () => {
      expect(isComplete('<promise>Complete</promise>')).toBe(true)
    })

    test('returns true for all uppercase COMPLETE', () => {
      expect(isComplete('<PROMISE>COMPLETE</PROMISE>')).toBe(true)
    })

    test('returns true with surrounding content', () => {
      expect(isComplete('Some output\n<promise>COMPLETE</promise>\nMore output')).toBe(true)
    })

    test('returns true with whitespace inside tag before COMPLETE', () => {
      expect(isComplete('<promise>  COMPLETE</promise>')).toBe(true)
    })

    test('returns true with whitespace inside tag after COMPLETE', () => {
      expect(isComplete('<promise>COMPLETE  </promise>')).toBe(true)
    })

    test('returns true with whitespace on both sides', () => {
      expect(isComplete('<promise>  COMPLETE  </promise>')).toBe(true)
    })

    test('returns true with newline inside tag', () => {
      expect(isComplete('<promise>\nCOMPLETE\n</promise>')).toBe(true)
    })

    test('returns true with tab inside tag', () => {
      expect(isComplete('<promise>\tCOMPLETE\t</promise>')).toBe(true)
    })

    test('returns false for missing tag', () => {
      expect(isComplete('Some output without completion marker')).toBe(false)
    })

    test('returns false for partial match - COMPLET', () => {
      expect(isComplete('<promise>COMPLET</promise>')).toBe(false)
    })

    test('returns false for partial match - only opening tag', () => {
      expect(isComplete('<promise>COMPLETE')).toBe(false)
    })

    test('returns false for partial match - only closing tag', () => {
      expect(isComplete('COMPLETE</promise>')).toBe(false)
    })

    test('returns false for wrong tag name', () => {
      expect(isComplete('<done>COMPLETE</done>')).toBe(false)
    })

    test('returns false for empty string', () => {
      expect(isComplete('')).toBe(false)
    })

    test('returns false for whitespace only', () => {
      expect(isComplete('   \n\t  ')).toBe(false)
    })

    test('returns false for similar but incorrect text', () => {
      expect(isComplete('<promise>COMPLETED</promise>')).toBe(false)
    })

    test('returns false for text with COMPLETE but no tags', () => {
      expect(isComplete('Task COMPLETE')).toBe(false)
    })
  })
})
