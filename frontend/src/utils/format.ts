/**
 * Parse Unix seconds, Unix milliseconds, or ISO-8601 strings safely.
 */
export function parseTimestamp(ts: string | number | null | undefined): Date | null {
  if (ts === null || ts === undefined || ts === '') return null

  if (typeof ts === 'number') {
    if (!Number.isFinite(ts) || ts <= 0) return null
    const ms = ts < 1e12 ? ts * 1000 : ts
    const d = new Date(ms)
    return Number.isNaN(d.getTime()) ? null : d
  }

  const trimmed = String(ts).trim()
  if (!trimmed) return null

  // Numeric string (seconds or ms)
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed)
    if (!Number.isFinite(num) || num <= 0) return null
    const ms = num < 1e12 ? num * 1000 : num
    const d = new Date(ms)
    return Number.isNaN(d.getTime()) ? null : d
  }

  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatTimestamp(
  ts: string | number | null | undefined,
  fallback = 'Just now'
): string {
  const d = parseTimestamp(ts)
  return d ? d.toLocaleString() : fallback
}

export function formatTime(
  ts: string | number | null | undefined,
  fallback = 'Just now'
): string {
  const d = parseTimestamp(ts)
  return d ? d.toLocaleTimeString() : fallback
}
