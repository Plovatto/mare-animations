export type EasingFunction = (t: number) => number

export type EasingName = 'linear' | 'smooth' | 'easeIn' | 'easeOut' | 'easeInOut' | 'spring'

export type Easing = EasingName | EasingFunction

export const easings: Record<EasingName, EasingFunction> = {
  linear: (t) => t,
  smooth: (t) => t * t * t * (t * (t * 6 - 15) + 10),
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - (1 - t) ** 3,
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  spring: (t) => {
    if (t >= 1) return 1
    const omega = 9
    return 1 - Math.exp(-omega * t * 0.62) * Math.cos(omega * t * 0.78)
  },
}

export function resolveEasing(easing: Easing | undefined): EasingFunction {
  if (typeof easing === 'function') return easing
  return easings[easing ?? 'smooth'] ?? easings.smooth
}
