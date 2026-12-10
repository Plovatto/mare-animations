import { describe, expect, it } from 'vitest'
import { easings, resolveEasing, type EasingName } from '../src/core/easing'

const names = Object.keys(easings) as EasingName[]

describe('easings', () => {
  it.each(names)('%s starts at 0 and ends at 1', (name) => {
    expect(easings[name](0)).toBeCloseTo(0, 5)
    expect(easings[name](1)).toBeCloseTo(1, 5)
  })

  it.each(names.filter((name) => name !== 'spring'))('%s never moves backwards', (name) => {
    let previous = -Infinity
    for (let i = 0; i <= 100; i++) {
      const value = easings[name](i / 100)
      expect(value).toBeGreaterThanOrEqual(previous - 1e-9)
      previous = value
    }
  })

  it('lets the spring overshoot only a little', () => {
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => easings.spring(i / 100)))
    expect(peak).toBeGreaterThan(1)
    expect(peak).toBeLessThan(1.15)
  })
})

describe('resolveEasing', () => {
  it('defaults to smooth', () => {
    expect(resolveEasing(undefined)).toBe(easings.smooth)
  })

  it('passes custom functions through', () => {
    const custom = (t: number) => t * t
    expect(resolveEasing(custom)).toBe(custom)
  })
})
