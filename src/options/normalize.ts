import { hexToLinear, hexToRgb, paletteFrom, resamplePalette } from '../core/color'
import type { Vec3 } from '../core/math'
import { defaults, NUMERIC_KEYS, POINTER_MODES, STYLE_NAMES } from './defaults'
import { presets } from './presets'
import type { MareInput, MareOptions, NumericOptions, PresetName, StyleName } from './types'

const isPreset = (name: string): name is PresetName => Object.hasOwn(presets, name)

function expandPreset(input: MareInput): MareInput {
  const { preset, ...rest } = input
  if (preset === undefined) return rest
  if (!isPreset(preset)) {
    console.warn(`[mare] unknown preset "${preset}"`)
    return rest
  }
  return { ...presets[preset], ...rest }
}

function toColorList(
  colors: MareInput['colors'],
  harmony: MareInput['harmony'],
): string[] | undefined {
  if (colors === undefined) return undefined
  if (typeof colors === 'string') {
    const parts = colors.split(/[\s,]+/).filter(Boolean)
    if (parts.length === 1) return paletteFrom(parts[0] as string, harmony)
    return parts
  }
  return colors.length === 1 ? paletteFrom(colors[0] as string, harmony) : [...colors]
}

export function resolveOptions(base: MareOptions, input: MareInput): MareOptions {
  const expanded = expandPreset(input)
  const { colors, harmony, ...rest } = expanded
  const next: MareOptions = { ...base }
  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined && key in defaults) Object.assign(next, { [key]: value })
  }
  const list = toColorList(colors, harmony)
  if (list?.length) next.colors = list
  if (!STYLE_NAMES.includes(next.style)) next.style = base.style
  if (!POINTER_MODES.includes(next.pointer)) next.pointer = base.pointer
  return next
}

export interface VisualState extends NumericOptions {
  colors: Vec3[]
  raw: Vec3[]
  rawCount: number
  background: Vec3
  style: StyleName
}

const RAW_SLOTS = 6

function rawPalette(hexes: readonly string[]): Vec3[] {
  const list = (hexes.length ? hexes : ['#000000']).slice(0, RAW_SLOTS).map(hexToRgb)
  while (list.length < RAW_SLOTS) list.push([...(list[list.length - 1] as Vec3)])
  return list
}

export function toVisualState(options: MareOptions): VisualState {
  const numeric = Object.fromEntries(
    NUMERIC_KEYS.map((key) => [key, Number(options[key]) || 0]),
  ) as unknown as NumericOptions
  return {
    ...numeric,
    colors: resamplePalette(options.colors),
    raw: rawPalette(options.colors),
    rawCount: Math.min(RAW_SLOTS, Math.max(1, options.colors.length)),
    background: hexToLinear(options.background),
    style: options.style,
  }
}

export const cloneVisualState = (state: VisualState): VisualState => ({
  ...state,
  colors: state.colors.map((c) => [...c] as Vec3),
  raw: state.raw.map((c) => [...c] as Vec3),
  background: [...state.background],
})

const toCamel = (name: string): string =>
  name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())

const toKebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

export const ATTRIBUTE_NAMES = [
  'preset',
  'harmony',
  'effect',
  ...Object.keys(defaults).filter((key) => key !== 'style'),
].map(toKebab)

export function parseAttribute(name: string, raw: string | null): MareInput {
  const key = toCamel(name)
  if (raw === null) return {}
  if (key === 'effect') return { style: raw as StyleName }
  if (key === 'preset' || key === 'harmony' || key === 'colors') return { [key]: raw } as MareInput
  const fallback = (defaults as unknown as Record<string, unknown>)[key]
  if (typeof fallback === 'number') {
    const n = Number(raw)
    return Number.isFinite(n) ? ({ [key]: n } as MareInput) : {}
  }
  if (typeof fallback === 'boolean') return { [key]: raw !== 'false' } as MareInput
  if (typeof fallback === 'string') return { [key]: raw } as MareInput
  return {}
}
