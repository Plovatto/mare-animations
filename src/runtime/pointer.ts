import { clamp, damp } from '../core/math'
import { RIPPLE_SLOTS } from '../render/shaders/common'

interface Ripple {
  x: number
  y: number
  age: number
  strength: number
}

export class PointerField {
  x = 0
  y = 0
  energy = 0
  readonly ripples = new Float32Array(RIPPLE_SLOTS * 4)
  private vx = 0
  private vy = 0
  private tx = 0
  private ty = 0
  private inside = false
  private readonly active: Ripple[] = []

  aim(x: number, y: number): void {
    this.tx = x
    this.ty = y
    this.inside = true
  }

  leave(): void {
    this.inside = false
  }

  splash(x: number, y: number, strength: number): void {
    if (strength <= 0) return
    this.active.push({ x, y, age: 0, strength })
    if (this.active.length > RIPPLE_SLOTS) this.active.shift()
  }

  step(dt: number, smoothing: number): void {
    const stiffness = 12 + (1 - clamp(smoothing, 0, 1)) * 140
    const damping = 2 * Math.sqrt(stiffness)
    this.vx += ((this.tx - this.x) * stiffness - this.vx * damping) * dt
    this.vy += ((this.ty - this.y) * stiffness - this.vy * damping) * dt
    this.x += this.vx * dt
    this.y += this.vy * dt
    const target = this.inside ? Math.min(1, 0.35 + Math.hypot(this.vx, this.vy) * 0.9) : 0
    this.energy = damp(this.energy, target, target > this.energy ? 6 : 1.5, dt)

    for (const ripple of this.active) ripple.age += dt
    while (this.active.length && (this.active[0]?.age ?? 0) > 3.5) this.active.shift()
    this.ripples.fill(0)
    this.active.forEach((r, i) => this.ripples.set([r.x, r.y, r.age, r.strength], i * 4))
  }

  get busy(): boolean {
    return this.energy > 0.001 || this.active.length > 0
  }
}
