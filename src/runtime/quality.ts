import type { Quality } from '../options/types'

const FIXED_SCALE: Record<Exclude<Quality, 'auto'>, number> = { low: 0.6, medium: 0.8, high: 1 }

const MIN_SCALE = 0.5
const SETTLE_SECONDS = 1.2

export class QualityGovernor {
  scale = 1
  private average = 1 / 60
  private sinceChange = 0
  private calm = 0

  reset(quality: Quality): void {
    this.scale = quality === 'auto' ? 1 : FIXED_SCALE[quality]
    this.average = 1 / 60
    this.sinceChange = 0
    this.calm = 0
  }

  observe(dt: number, quality: Quality, budget: number): void {
    if (quality !== 'auto') return
    this.average += (dt - this.average) * 0.08
    this.sinceChange += dt
    if (this.sinceChange < SETTLE_SECONDS) return
    this.calm = this.average < budget * 1.08 ? this.calm + dt : 0
    if (this.average > budget * 1.35 && this.scale > MIN_SCALE) {
      this.change(Math.max(MIN_SCALE, this.scale * 0.82))
    } else if (this.calm > 4 && this.scale < 1) {
      this.change(Math.min(1, this.scale * 1.12))
    }
  }

  private change(scale: number): void {
    this.scale = scale
    this.calm = 0
    this.sinceChange = 0
  }
}
