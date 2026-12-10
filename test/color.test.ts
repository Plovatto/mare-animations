import { describe, expect, it } from 'vitest'
import {
  hexToOklab,
  hexToRgb,
  oklabToHex,
  paletteFrom,
  PALETTE_STOPS,
  resamplePalette,
} from '../src/core/color'

function itemAt<T>(list: readonly T[], index: number): T {
  const item = list[index]
  if (item === undefined) throw new Error(`missing item at index ${index}`)
  return item
}

describe('hexToRgb', () => {
  it('parses long and short hex codes', () => {
    expect(hexToRgb('#ff0000')).toEqual([1, 0, 0])
    expect(hexToRgb('0f0')).toEqual([0, 1, 0])
  })

  it('falls back to black for invalid input', () => {
    expect(hexToRgb('not-a-color')).toEqual([0, 0, 0])
  })
})

describe('OKLab conversion', () => {
  it.each(['#000000', '#ffffff', '#ff4f5a', '#0a3d91', '#7a5cff'])('round-trips %s', (hex) => {
    expect(oklabToHex(hexToOklab(hex))).toBe(hex)
  })
})

describe('resamplePalette', () => {
  it('always returns six stops', () => {
    expect(resamplePalette(['#ff0000'])).toHaveLength(PALETTE_STOPS)
    expect(resamplePalette(['#ff0000', '#0000ff'])).toHaveLength(PALETTE_STOPS)
    expect(resamplePalette([])).toHaveLength(PALETTE_STOPS)
  })

  it('keeps the first and last colors at the ends', () => {
    const stops = resamplePalette(['#ff0000', '#00ff00', '#0000ff'])
    expect(oklabToHex(itemAt(stops, 0))).toBe('#ff0000')
    expect(oklabToHex(itemAt(stops, PALETTE_STOPS - 1))).toBe('#0000ff')
  })
})

describe('paletteFrom', () => {
  it('builds five valid colors that go from dark to light', () => {
    const palette = paletteFrom('#3d5bd9')
    expect(palette).toHaveLength(5)
    for (const color of palette) expect(color).toMatch(/^#[0-9a-f]{6}$/)
    expect(hexToOklab(itemAt(palette, 0))[0]).toBeLessThan(hexToOklab(itemAt(palette, 4))[0])
  })

  it('keeps the hue for a monochrome palette', () => {
    const hues = paletteFrom('#c43b7a', 'monochrome').map((hex) => {
      const [, a, b] = hexToOklab(hex)
      return Math.atan2(b, a)
    })
    for (const hue of hues) expect(hue).toBeCloseTo(itemAt(hues, 2), 1)
  })
})
