import { describe, it, expect } from 'vitest'
import { formatTimestamp, formatTime, parseTimestamp } from '../format'

describe('timestamp formatting helpers', () => {
  it('parses unix epoch seconds cleanly', () => {
    const d = parseTimestamp(1727900000)
    expect(d).not.toBeNull()
    expect(d?.getUTCFullYear()).toBe(2024)
    expect(formatTimestamp(1727900000)).not.toContain('Invalid Date')
    expect(formatTime(1727900000)).not.toContain('Invalid Date')
  })

  it('parses ISO 8601 strings without Invalid Date', () => {
    const iso = '2026-10-06T00:29:28+00:00'
    const d = parseTimestamp(iso)
    expect(d).not.toBeNull()
    expect(formatTimestamp(iso)).not.toContain('Invalid Date')
    expect(formatTime(iso)).not.toContain('Invalid Date')
  })

  it('returns fallback for null, empty, or malformed values', () => {
    expect(formatTimestamp(null, 'N/A')).toBe('N/A')
    expect(formatTimestamp('', 'N/A')).toBe('N/A')
    expect(formatTimestamp('not-a-date', 'N/A')).toBe('N/A')
    expect(formatTime(undefined, 'N/A')).toBe('N/A')
  })
})
