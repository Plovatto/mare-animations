import { describe, expect, it, vi } from 'vitest'
import { defaults } from '../src/options/defaults'
import {
  ATTRIBUTE_NAMES,
  parseAttribute,
  resolveOptions,
  toVisualState,
} from '../src/options/normalize'
import { presets } from '../src/options/presets'

describe('resolveOptions', () => {
  it('expands a preset and lets explicit options win', () => {
    const options = resolveOptions(defaults, { preset: 'ocean', speed: 2 })
    expect(options.colors).toEqual(presets.ocean.colors)
    expect(options.speed).toBe(2)
  })

  it('warns and keeps the base for an unknown preset', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const options = resolveOptions(defaults, { preset: 'nope' })
    expect(warn).toHaveBeenCalledOnce()
    expect(options).toEqual(defaults)
    warn.mockRestore()
  })

  it('generates a palette from a single color', () => {
    expect(resolveOptions(defaults, { colors: '#3d5bd9' }).colors).toHaveLength(5)
    expect(resolveOptions(defaults, { colors: ['#3d5bd9'] }).colors).toHaveLength(5)
  })

  it('splits a color string into a list', () => {
    expect(resolveOptions(defaults, { colors: '#000, #fff #f00' }).colors).toEqual([
      '#000',
      '#fff',
      '#f00',
    ])
  })

  it('ignores unknown styles, pointer modes and keys', () => {
    const options = resolveOptions(defaults, {
      style: 'plasma' as never,
      pointer: 'laser' as never,
      ...({ bogus: 1 } as object),
    })
    expect(options.style).toBe(defaults.style)
    expect(options.pointer).toBe(defaults.pointer)
    expect(options).not.toHaveProperty('bogus')
  })
})

describe('toVisualState', () => {
  it('turns options into numbers and six OKLab stops', () => {
    const state = toVisualState(resolveOptions(defaults, { preset: 'aurora' }))
    expect(state.colors).toHaveLength(6)
    expect(state.style).toBe('aurora')
    expect(typeof state.speed).toBe('number')
  })
})

describe('parseAttribute', () => {
  it('exposes kebab-case attributes without clashing with the style attribute', () => {
    expect(ATTRIBUTE_NAMES).toContain('flow-speed')
    expect(ATTRIBUTE_NAMES).toContain('effect')
    expect(ATTRIBUTE_NAMES).not.toContain('style')
  })

  it('parses numbers, booleans and strings', () => {
    expect(parseAttribute('wave-speed', '1.5')).toEqual({ waveSpeed: 1.5 })
    expect(parseAttribute('wave-speed', 'fast')).toEqual({})
    expect(parseAttribute('autoplay', 'false')).toEqual({ autoplay: false })
    expect(parseAttribute('pointer', 'swirl')).toEqual({ pointer: 'swirl' })
    expect(parseAttribute('effect', 'lines')).toEqual({ style: 'lines' })
    expect(parseAttribute('speed', null)).toEqual({})
  })
})
