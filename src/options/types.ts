import type { Harmony } from '../core/color'
import type { Easing } from '../core/easing'

export type StyleName =
  'silk' | 'mesh' | 'aurora' | 'liquid' | 'lines' | 'blobs' | 'waves' | 'dunes' | 'flow' | 'ribbons'

export type PointerMode = 'lens' | 'swirl' | 'ripple' | 'none'

export type Quality = 'auto' | 'low' | 'medium' | 'high'

export interface NumericOptions {
  speed: number
  flowSpeed: number
  waveSpeed: number
  colorSpeed: number
  drift: number
  direction: number
  scale: number
  amplitude: number
  warp: number
  sheen: number
  lightAngle: number
  tilt: number
  grain: number
  vignette: number
  saturation: number
  brightness: number
  pointerStrength: number
  pointerRadius: number
  pointerSmoothing: number
  ripples: number
  parallax: number
  scrollSpeed: number
  seed: number
}

export interface MareOptions extends NumericOptions {
  style: StyleName
  colors: string[]
  background: string
  pointer: PointerMode
  quality: Quality
  fps: number
  resolution: number
  maxPixelRatio: number
  transition: number
  easing: Easing
  reducedMotion: 'respect' | 'ignore'
  autoplay: boolean
}

export type PresetName =
  | 'silk'
  | 'ocean'
  | 'aurora'
  | 'dusk'
  | 'pearl'
  | 'pastel'
  | 'neon'
  | 'mint'
  | 'lava'
  | 'chrome'
  | 'midnight'
  | 'orchid'
  | 'tide'
  | 'nightfall'
  | 'amber'
  | 'dawn'
  | 'breeze'
  | 'lagoon'
  | 'glow'

export type MareInput = Partial<Omit<MareOptions, 'colors'>> & {
  preset?: PresetName | (string & {})
  colors?: string[] | string
  harmony?: Harmony
}

export interface TransitionOptions {
  duration?: number
  easing?: Easing
}
