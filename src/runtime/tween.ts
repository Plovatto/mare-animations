import type { EasingFunction } from '../core/easing'
import { clamp, lerp, lerp3 } from '../core/math'
import { NUMERIC_KEYS } from '../options/defaults'
import { cloneVisualState, type VisualState } from '../options/normalize'
import type { StyleBlend } from '../render/renderer'

export class StateTween {
  readonly current: VisualState
  readonly blend: StyleBlend
  private from: VisualState
  private to: VisualState
  private start = 0
  private styleStart = 0
  private mixStart = 1
  private duration = 0
  private ease: EasingFunction = (t) => t
  private active = false

  constructor(state: VisualState) {
    this.current = cloneVisualState(state)
    this.from = cloneVisualState(state)
    this.to = state
    this.blend = { from: state.style, to: state.style, mix: 1 }
  }

  get running(): boolean {
    return this.active
  }

  get pendingStyle(): VisualState['style'] {
    return this.blend.to
  }

  begin(target: VisualState, duration: number, ease: EasingFunction, now: number): void {
    const { blend } = this
    if (target.style === blend.to) {
      this.mixStart = blend.mix
    } else if (target.style === blend.from) {
      blend.from = blend.to
      this.mixStart = 1 - blend.mix
    } else {
      blend.from = blend.mix >= 0.5 ? blend.to : blend.from
      this.mixStart = 0
    }
    blend.to = target.style
    if (blend.from === blend.to) this.mixStart = 1

    this.from = cloneVisualState(this.current)
    this.to = target
    this.ease = ease
    this.duration = duration
    this.start = now
    this.styleStart = now
    this.active = true
    if (duration <= 0) this.step(now, true)
  }

  step(now: number, styleReady: boolean): void {
    if (!this.active) return
    const { from, to, current, blend } = this
    const k = this.duration > 0 ? clamp((now - this.start) / this.duration, 0, 1) : 1
    const e = this.ease(k)
    for (const key of NUMERIC_KEYS) current[key] = lerp(from[key], to[key], e)
    current.background = lerp3(from.background, to.background, e)
    current.colors = from.colors.map((c, i) => lerp3(c, to.colors[i] ?? c, e))
    current.raw = from.raw.map((c, i) => lerp3(c, to.raw[i] ?? c, e))
    current.rawCount = to.rawCount

    if (!styleReady) this.styleStart = now
    const ks =
      this.duration > 0 ? clamp((now - this.styleStart) / this.duration, 0, 1) : styleReady ? 1 : 0
    blend.mix = this.mixStart + (1 - this.mixStart) * clamp(this.ease(ks), 0, 1)

    if (k >= 1 && ks >= 1) {
      Object.assign(current, cloneVisualState(to))
      blend.from = blend.to
      blend.mix = 1
      this.active = false
    }
  }
}
