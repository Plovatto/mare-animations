import { clamp, lerp3, type Vec3 } from './math'

const srgbToLinear = (c: number): number =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4

const linearToSrgb = (c: number): number =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055

export function hexToRgb(hex: string): Vec3 {
  let h = String(hex).trim().replace(/^#/, '')
  if (h.length === 3 || h.length === 4) {
    h = h
      .slice(0, 3)
      .split('')
      .map((c) => c + c)
      .join('')
  }
  if (!/^[0-9a-f]{6}/i.test(h)) return [0, 0, 0]
  const n = parseInt(h.slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function rgbToHex(rgb: Vec3): string {
  return (
    '#' +
    rgb
      .map((v) =>
        Math.round(clamp(v, 0, 1) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

export const hexToLinear = (hex: string): Vec3 => hexToRgb(hex).map(srgbToLinear) as Vec3

export function hexToOklab(hex: string): Vec3 {
  const [r, g, b] = hexToLinear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToLinear([L, a, b]: Vec3): Vec3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const GAMUT_EPSILON = 1e-4
const GAMUT_STEPS = 20

const inGamut = (rgb: Vec3): boolean =>
  rgb.every((v) => v >= -GAMUT_EPSILON && v <= 1 + GAMUT_EPSILON)

function gamutMapped([L, a, b]: Vec3): Vec3 {
  const linear = oklabToLinear([L, a, b])
  if (inGamut(linear)) return linear
  let low = 0
  let high = 1
  for (let i = 0; i < GAMUT_STEPS; i++) {
    const k = (low + high) / 2
    if (inGamut(oklabToLinear([L, a * k, b * k]))) low = k
    else high = k
  }
  return oklabToLinear([L, a * low, b * low])
}

export function oklabToHex(lab: Vec3): string {
  return rgbToHex(gamutMapped(lab).map(linearToSrgb) as Vec3)
}

export const PALETTE_STOPS = 6

export function resamplePalette(hexes: readonly string[]): Vec3[] {
  const labs = (hexes.length ? hexes : ['#000000']).map(hexToOklab)
  const out: Vec3[] = []
  for (let i = 0; i < PALETTE_STOPS; i++) {
    const first = labs[0] as Vec3
    if (labs.length === 1) {
      out.push([...first])
      continue
    }
    const x = (i / (PALETTE_STOPS - 1)) * (labs.length - 1)
    const k = Math.min(labs.length - 2, Math.floor(x))
    out.push(lerp3(labs[k] as Vec3, labs[k + 1] as Vec3, x - k))
  }
  return out
}

export type Harmony = 'analogous' | 'complementary' | 'triadic' | 'monochrome'

const HARMONY_HUES: Record<Harmony, number[]> = {
  analogous: [-40, -20, 0, 20, 40],
  complementary: [-15, 0, 15, 165, 195],
  triadic: [0, 30, 120, 150, 240],
  monochrome: [0, 0, 0, 0, 0],
}

export function paletteFrom(color: string, harmony: Harmony = 'analogous'): string[] {
  const [L, a, b] = hexToOklab(color)
  const chroma = Math.hypot(a, b)
  const hue = Math.atan2(b, a)
  const offsets = HARMONY_HUES[harmony]
  return offsets.map((deg, i) => {
    const t = i / (offsets.length - 1)
    const lightness = clamp(L + (t - 0.5) * 0.55, 0.12, 0.96)
    const c = chroma * (1 - Math.abs(t - 0.5) * 0.6)
    const h = hue + (deg * Math.PI) / 180
    return oklabToHex([lightness, c * Math.cos(h), c * Math.sin(h)])
  })
}
