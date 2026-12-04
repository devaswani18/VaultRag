import { describe, expect, it } from 'vitest'
import { getContrastPairs } from '../tokens'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return [r, g, b]
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg)
  const l2 = relativeLuminance(bg)
  const bright = Math.max(l1, l2)
  const dark = Math.min(l1, l2)
  return (bright + 0.05) / (dark + 0.05)
}

describe('WCAG 2.1 AA color contrast tokens', () => {
  it.each(['light', 'dim'] as const)(
    'meets WCAG AA minimums across all %s theme text and UI pairs',
    (theme) => {
      const pairs = getContrastPairs(theme)
      for (const pair of pairs) {
        const ratio = contrastRatio(pair.fg, pair.bg)
        expect(
          ratio,
          `${pair.name} (${pair.fg} on ${pair.bg}) contrast ${ratio.toFixed(2)} < ${pair.minRatio}`
        ).toBeGreaterThanOrEqual(pair.minRatio)
      }
    }
  )
})
