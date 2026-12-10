import { resolveEasing } from './core/easing'
import { clamp, damp } from './core/math'
import { defaults, POINTER_MODES } from './options/defaults'
import { resolveOptions, toVisualState } from './options/normalize'
import type { MareInput, MareOptions, PresetName, TransitionOptions } from './options/types'
import { Renderer } from './render/renderer'
import type { UniformValues } from './render/program'
import { PointerField } from './runtime/pointer'
import { QualityGovernor } from './runtime/quality'
import {
  applyFallback,
  createBackgroundSurface,
  createSurface,
  type MareTarget,
  type Surface,
} from './runtime/surface'
import { StateTween } from './runtime/tween'

const INTRO_SECONDS = 1.1
const MAX_STEP = 1 / 20
const MAX_PIXELS = 2_600_000

export interface CycleOptions extends TransitionOptions {
  interval?: number
}

export type CycleItem = PresetName | (string & {}) | MareInput

const DEG = Math.PI / 180

export class Mare {
  readonly canvas: HTMLCanvasElement
  readonly supported: boolean
  readonly ready: Promise<void>

  private config: MareOptions
  private readonly surface: Surface
  private renderer: Renderer | null = null
  private readonly tween: StateTween
  private readonly pointer = new PointerField()
  private readonly quality = new QualityGovernor()
  private readonly uniforms: UniformValues
  private readonly colorBuffer = new Float32Array(18)
  private readonly rawBuffer = new Float32Array(18)
  private readonly cleanups: (() => void)[] = []
  private resolveReady: () => void = () => undefined

  private raf = 0
  private running = false
  private visible = true
  private onScreen = true
  private reduced = false
  private destroyed = false
  private drawn = false
  private last = 0
  private lastDraw = 0
  private bestDt = 1 / 60
  private frame = 0
  private intro = 0
  private introStart = 0
  private flow = Math.random() * 40
  private wave = this.flow
  private colorT = 0
  private driftX = 0
  private driftY = 0
  private pulseLevel = 0
  private scrollBoost = 0
  private lastScroll = 0
  private rect: DOMRect | null = null
  private cycleTimer = 0

  static background(input: MareInput = {}): Mare {
    return new Mare(createBackgroundSurface(), input)
  }

  constructor(target: MareTarget | Surface, input: MareInput = {}) {
    this.surface = isSurface(target) ? target : createSurface(target)
    this.canvas = this.surface.canvas
    this.config = resolveOptions(defaults, input)
    this.tween = new StateTween(toVisualState(this.config))
    this.uniforms = this.createUniforms()
    this.ready = new Promise((resolve) => (this.resolveReady = resolve))
    this.quality.reset(this.config.quality)

    try {
      this.renderer = new Renderer(this.canvas)
      this.renderer.prepare(this.config.style)
    } catch (error) {
      console.warn(error)
      applyFallback(this.canvas, this.config.colors, this.config.background)
      this.resolveReady()
    }
    this.supported = this.renderer !== null
    if (!this.supported) return

    if (!this.config.autoplay) this.intro = 1
    this.listen()
    this.resize()
    if (this.config.autoplay) this.play()
    else this.renderFrame(performance.now())
  }

  get options(): Readonly<MareOptions> {
    return this.config
  }

  get playing(): boolean {
    return this.running
  }

  set(input: MareInput, transition: TransitionOptions = {}): this {
    const previous = this.config
    this.config = resolveOptions(previous, input)
    if (previous.quality !== this.config.quality) {
      this.quality.reset(this.config.quality)
    }
    if (
      previous.resolution !== this.config.resolution ||
      previous.maxPixelRatio !== this.config.maxPixelRatio
    ) {
      this.resize()
    }
    const duration = transition.duration ?? this.config.transition
    const ease = resolveEasing(transition.easing ?? this.config.easing)
    this.renderer?.prepare(this.config.style)
    this.tween.begin(toVisualState(this.config), duration, ease, performance.now())
    if (!this.running) this.renderFrame(performance.now())
    return this
  }

  preset(name: PresetName | (string & {}), transition?: TransitionOptions): this {
    return this.set({ preset: name }, transition)
  }

  cycle(items: readonly CycleItem[], options: CycleOptions = {}): () => void {
    this.stopCycle()
    if (!items.length) return () => undefined
    let index = 0
    const apply = () => {
      const item = items[index % items.length] as CycleItem
      this.set(typeof item === 'string' ? { preset: item } : item, options)
      index++
    }
    apply()
    this.cycleTimer = window.setInterval(apply, Math.max(500, options.interval ?? 8000))
    return () => this.stopCycle()
  }

  stopCycle(): this {
    window.clearInterval(this.cycleTimer)
    this.cycleTimer = 0
    return this
  }

  pulse(strength = 1): this {
    this.pulseLevel = clamp(this.pulseLevel + strength, 0, 2.5)
    return this
  }

  splash(x = 0.5, y = 0.5, strength = this.config.ripples || 0.6): this {
    const r = this.measure()
    const point = this.toPlane(r.left + x * r.width, r.top + y * r.height, r)
    this.pointer.splash(point[0], point[1], strength)
    return this
  }

  play(): this {
    if (this.running || !this.renderer) return this
    this.running = true
    this.last = performance.now()
    const loop = (now: number) => {
      if (!this.running) return
      this.raf = requestAnimationFrame(loop)
      this.tick(now)
    }
    this.raf = requestAnimationFrame(loop)
    return this
  }

  pause(): this {
    this.running = false
    cancelAnimationFrame(this.raf)
    return this
  }

  snapshot(type = 'image/png', quality?: number): Promise<Blob | null> {
    this.renderFrame(performance.now())
    return new Promise((resolve) => this.canvas.toBlob(resolve, type, quality))
  }

  toJSON(): MareInput {
    const {
      quality,
      fps,
      resolution,
      maxPixelRatio,
      transition,
      easing,
      reducedMotion,
      autoplay,
      ...rest
    } = this.config
    return { ...rest, colors: [...rest.colors] }
  }

  resize(): void {
    if (!this.renderer) return
    const rect = this.measure()
    const ratio =
      Math.min(window.devicePixelRatio || 1, this.config.maxPixelRatio) * this.config.resolution
    const area = Math.max(1, rect.width * rect.height * ratio * ratio)
    const budget = Math.min(1, Math.sqrt(MAX_PIXELS / area))
    const scale = ratio * budget
    const width = Math.max(1, Math.round(rect.width * scale))
    const height = Math.max(1, Math.round(rect.height * scale))
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
      this.renderer.viewport(width, height, scale)
      this.renderFrame(performance.now())
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.pause()
    this.stopCycle()
    for (const cleanup of this.cleanups.splice(0)) cleanup()
    this.renderer?.dispose()
    this.renderer = null
    this.surface.release()
  }

  private tick(now: number): void {
    if (!this.visible || !this.onScreen) {
      this.last = now
      return
    }
    const { fps } = this.config
    if (fps > 0 && now - this.lastDraw < 1000 / fps - 2) return
    const dt = Math.min((now - this.last) / 1000, MAX_STEP)
    this.last = now
    this.lastDraw = now
    this.bestDt = Math.min(this.bestDt * 1.002, Math.max(dt, 1 / 240))
    this.advance(dt)
    const budget = Math.max(fps > 0 ? 1 / fps : 0, this.bestDt)
    this.quality.observe(dt, this.config.quality, budget)
    this.renderFrame(now)
  }

  private advance(dt: number): void {
    const state = this.tween.current
    const motion = this.reduced && this.config.reducedMotion === 'respect' ? 0.15 : 1
    const base = dt * state.speed * motion
    this.flow += base * state.flowSpeed + this.scrollBoost
    this.wave += base * state.waveSpeed + this.scrollBoost
    this.colorT += base * state.colorSpeed * 0.05
    this.driftX += Math.cos(state.direction * DEG) * base * state.drift * 0.08
    this.driftY += Math.sin(state.direction * DEG) * base * state.drift * 0.08
    this.scrollBoost = 0
    this.pulseLevel = damp(this.pulseLevel, 0, 2.8, dt)
    this.pointer.step(dt, state.pointerSmoothing)
  }

  private renderFrame(now: number): void {
    const renderer = this.renderer
    if (!renderer) return
    this.tween.step(now, renderer.prepare(this.tween.pendingStyle))
    if (this.introStart > 0)
      this.intro = Math.min(1, (now - this.introStart) / (INTRO_SECONDS * 1000))
    this.writeUniforms()
    if (renderer.draw(this.tween.blend, this.uniforms, this.quality.scale) && !this.drawn) {
      this.drawn = true
      if (this.intro < 1) this.introStart = now
      this.resolveReady()
    }
    this.frame++
  }

  private createUniforms(): UniformValues {
    return {
      uRes: [1, 1],
      uFlow: 0,
      uWave: 0,
      uColorT: 0,
      uScale: 1,
      uAmp: 1,
      uWarp: 1,
      uSheen: 0,
      uTilt: 0,
      uGrain: 0,
      uVig: 0,
      uSat: 1,
      uBright: 1,
      uSeed: 0,
      uScroll: 0,
      uFrame: 0,
      uIntro: 0,
      uPulse: 0,
      uMode: 0,
      uDrift: [0, 0],
      uLight: [0, 0],
      uPointer: [0, 0, 0, 0],
      'uRipples[0]': this.pointer.ripples,
      'uC[0]': this.colorBuffer,
      uBg: [0, 0, 0],
      uFrustum: [-1, 1, -1, 1],
      uView: [1, 1],
      'uRaw[0]': this.rawBuffer,
      uRawCount: 1,
    }
  }

  private writeUniforms(): void {
    const s = this.tween.current
    const u = this.uniforms
    const p = this.pointer
    s.colors.forEach((c, i) => this.colorBuffer.set(c, i * 3))
    s.raw.forEach((c, i) => this.rawBuffer.set(c, i * 3))
    u.uRawCount = s.rawCount
    const tilt = clamp(s.tilt, 0, 0.75)
    const depth = 1 / Math.max(1 - tilt * (p.y + 0.15) * 1.25, 0.25)
    const modeIndex = POINTER_MODES.indexOf(this.config.pointer)
    const scroll = s.parallax
      ? (window.scrollY / Math.max(1, window.innerHeight)) * s.parallax * 0.5
      : 0

    u.uRes = [this.canvas.width, this.canvas.height]
    u.uFlow = this.flow
    u.uWave = this.wave
    u.uColorT = this.colorT
    u.uScale = Math.max(0.1, s.scale)
    u.uAmp = s.amplitude
    u.uWarp = s.warp
    u.uSheen = s.sheen
    u.uTilt = tilt
    u.uGrain = s.grain
    u.uVig = s.vignette
    u.uSat = s.saturation
    u.uBright = s.brightness
    u.uSeed = s.seed * 13.37
    u.uScroll = scroll
    u.uFrame = this.frame % 1000
    u.uIntro = this.intro * this.intro * (3 - 2 * this.intro)
    u.uPulse = this.pulseLevel
    u.uMode = modeIndex
    u.uDrift = [this.driftX, this.driftY]
    u.uLight = [Math.cos(s.lightAngle * DEG), Math.sin(s.lightAngle * DEG)]
    u.uPointer = [
      p.x * depth,
      p.y * depth * (1 + tilt * 0.8),
      p.energy * s.pointerStrength,
      s.pointerRadius,
    ]
    u.uBg = s.background
  }

  private measure(): DOMRect {
    this.rect ??= this.canvas.getBoundingClientRect()
    return this.rect
  }

  private toPlane(clientX: number, clientY: number, r: DOMRect): [number, number] {
    return [
      (clientX - r.left - r.width / 2) / r.height,
      -(clientY - r.top - r.height / 2) / r.height,
    ]
  }

  private listen(): void {
    const on = (
      target: EventTarget,
      type: string,
      handler: (event: Event) => void,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, handler, options)
      this.cleanups.push(() => target.removeEventListener(type, handler, options))
    }
    const inside = (e: PointerEvent, r: DOMRect) =>
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom

    const resizeObserver = new ResizeObserver(() => {
      this.rect = null
      this.resize()
    })
    resizeObserver.observe(this.canvas)
    this.cleanups.push(() => resizeObserver.disconnect())

    const intersection = new IntersectionObserver(([entry]) => {
      this.onScreen = entry?.isIntersecting ?? true
    })
    intersection.observe(this.canvas)
    this.cleanups.push(() => intersection.disconnect())

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.reduced = motionQuery.matches
    on(motionQuery, 'change', () => (this.reduced = motionQuery.matches))

    on(document, 'visibilitychange', () => (this.visible = !document.hidden))
    on(
      window,
      'pointermove',
      (event) => {
        const e = event as PointerEvent
        const r = this.measure()
        if (this.config.pointer === 'none' || !inside(e, r)) return this.pointer.leave()
        const [x, y] = this.toPlane(e.clientX, e.clientY, r)
        this.pointer.aim(x, y)
      },
      { passive: true },
    )
    on(
      window,
      'pointerdown',
      (event) => {
        const e = event as PointerEvent
        const r = this.measure()
        if (this.config.ripples <= 0 || !inside(e, r)) return
        const [x, y] = this.toPlane(e.clientX, e.clientY, r)
        this.pointer.splash(x, y, this.config.ripples)
      },
      { passive: true },
    )
    on(document, 'pointerleave', () => this.pointer.leave())
    this.lastScroll = window.scrollY
    on(
      window,
      'scroll',
      () => {
        this.rect = null
        const delta = window.scrollY - this.lastScroll
        this.lastScroll = window.scrollY
        this.scrollBoost += (delta / Math.max(1, window.innerHeight)) * this.config.scrollSpeed * 3
      },
      { passive: true },
    )
    on(window, 'resize', () => (this.rect = null), { passive: true })
    on(this.canvas, 'webglcontextlost', (event) => {
      event.preventDefault()
      this.pause()
      this.renderer = null
    })
    on(this.canvas, 'webglcontextrestored', () => {
      this.renderer = new Renderer(this.canvas)
      this.renderer.prepare(this.config.style)
      this.canvas.width = 0
      this.resize()
      if (this.config.autoplay) this.play()
    })
  }
}

function isSurface(target: unknown): target is Surface {
  return typeof target === 'object' && target !== null && 'canvas' in target && 'release' in target
}
