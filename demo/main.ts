import {
  defaults,
  Mare,
  paletteFrom,
  presets,
  type Harmony,
  type MareInput,
  type MareOptions,
  type PointerMode,
  type PresetName,
  type StyleName,
} from '../src/index'
import { applyTranslations, initialLang, translate, type Lang, type MessageKey } from './i18n'

type NumericKey = {
  [K in keyof MareOptions]: MareOptions[K] extends number ? K : never
}[keyof MareOptions]

interface SliderSpec {
  key: NumericKey
  min: number
  max: number
  step: number
}

const SLIDER_GROUPS: { title: MessageKey; sliders: SliderSpec[] }[] = [
  {
    title: 'motion',
    sliders: [
      { key: 'speed', min: 0, max: 3, step: 0.05 },
      { key: 'flowSpeed', min: 0, max: 3, step: 0.05 },
      { key: 'waveSpeed', min: 0, max: 3, step: 0.05 },
      { key: 'colorSpeed', min: 0, max: 3, step: 0.05 },
      { key: 'drift', min: 0, max: 3, step: 0.05 },
      { key: 'direction', min: 0, max: 360, step: 1 },
    ],
  },
  {
    title: 'shape',
    sliders: [
      { key: 'scale', min: 0.3, max: 2.5, step: 0.01 },
      { key: 'amplitude', min: 0, max: 2, step: 0.01 },
      { key: 'warp', min: 0, max: 2.5, step: 0.01 },
      { key: 'tilt', min: 0, max: 0.75, step: 0.01 },
    ],
  },
  {
    title: 'light',
    sliders: [
      { key: 'sheen', min: 0, max: 1.5, step: 0.01 },
      { key: 'lightAngle', min: 0, max: 360, step: 1 },
      { key: 'saturation', min: 0, max: 2, step: 0.01 },
      { key: 'brightness', min: 0.3, max: 1.8, step: 0.01 },
      { key: 'grain', min: 0, max: 1, step: 0.01 },
      { key: 'vignette', min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    title: 'interaction',
    sliders: [
      { key: 'pointerStrength', min: 0, max: 2, step: 0.01 },
      { key: 'pointerRadius', min: 0.1, max: 1, step: 0.01 },
      { key: 'pointerSmoothing', min: 0, max: 1, step: 0.01 },
      { key: 'ripples', min: 0, max: 2, step: 0.01 },
    ],
  },
]

const STYLES: StyleName[] = [
  'silk',
  'mesh',
  'aurora',
  'liquid',
  'lines',
  'blobs',
  'waves',
  'dunes',
  'flow',
  'ribbons',
]
const POINTER_MODES: PointerMode[] = ['lens', 'swirl', 'ripple', 'none']
const HARMONIES: Harmony[] = ['analogous', 'complementary', 'triadic', 'monochrome']

const $ = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector) as T

const mare = new Mare('#stage', { preset: 'silk' })
let lang: Lang = initialLang()
let activePreset: PresetName | null = 'silk'
let stopTour: (() => void) | null = null

const COPIED_FEEDBACK_MS = 1400

function copyOnClick(source: string, trigger: string): void {
  const control = $(trigger)
  control.addEventListener('click', async () => {
    await navigator.clipboard.writeText($(source).textContent ?? '')
    control.textContent = translate(lang, 'copied')
    window.setTimeout(() => (control.textContent = translate(lang, 'copy')), COPIED_FEEDBACK_MS)
  })
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button')
  node.type = 'button'
  node.className = className
  node.textContent = label
  node.addEventListener('click', onClick)
  return node
}

function setPressed(container: HTMLElement, value: string | null): void {
  container.querySelectorAll<HTMLElement>('[data-value]').forEach((node) => {
    node.setAttribute('aria-pressed', String(node.dataset.value === value))
  })
}

function apply(input: MareInput, fromPreset: PresetName | null = null): void {
  mare.set(input)
  activePreset = fromPreset
  sync()
}

function buildPresets(): void {
  const container = $('#presets')
  for (const name of Object.keys(presets) as PresetName[]) {
    const colors = presets[name].colors as string[]
    const chip = button('', 'chip', () => apply({ preset: name }, name))
    chip.dataset.value = name
    const dot = document.createElement('span')
    dot.className = 'chip-dot'
    dot.style.background = `linear-gradient(135deg, ${colors.join(', ')})`
    chip.append(dot, name)
    container.append(chip)
  }
}

function buildSegments(
  container: HTMLElement,
  values: readonly string[],
  onPick: (value: string) => void,
): void {
  for (const value of values) {
    const segment = button(value, 'segment', () => onPick(value))
    segment.dataset.value = value
    container.append(segment)
  }
}

function buildSliders(): void {
  const root = $('#sliders')
  for (const group of SLIDER_GROUPS) {
    const section = document.createElement('section')
    section.className = 'group'
    const title = document.createElement('h2')
    title.className = 'group-title'
    title.dataset.i18n = group.title
    section.append(title)
    for (const spec of group.sliders) {
      const label = document.createElement('label')
      label.className = 'slider'
      const name = document.createElement('span')
      name.dataset.i18n = spec.key
      const output = document.createElement('output')
      const input = document.createElement('input')
      Object.assign(input, { type: 'range', min: spec.min, max: spec.max, step: spec.step })
      input.dataset.key = spec.key
      input.addEventListener('input', () => {
        mare.set({ [spec.key]: Number(input.value) }, { duration: 260, easing: 'easeOut' })
        activePreset = null
        sync()
      })
      label.append(name, output, input)
      section.append(label)
    }
    root.append(section)
  }
}

const SWATCHES = 5

const swatchIndex = (swatch: number, count: number): number =>
  Math.round((swatch / (SWATCHES - 1)) * (count - 1))

function buildSwatches(): void {
  const container = $('#swatches')
  for (let i = 0; i < SWATCHES; i++) {
    const swatch = document.createElement('label')
    swatch.className = 'swatch'
    const input = document.createElement('input')
    input.type = 'color'
    input.addEventListener('input', () => {
      const colors = [...mare.options.colors]
      colors[swatchIndex(i, colors.length)] = input.value
      apply({ colors }, null)
    })
    swatch.append(input)
    container.append(swatch)
  }
}

function buildHarmonies(): void {
  const select = $<HTMLSelectElement>('#harmony')
  for (const harmony of HARMONIES) select.append(new Option(harmony, harmony))
}

function randomPalette(): void {
  const hue = Math.floor(Math.random() * 360)
  const seed = `hsl(${hue} 70% 55%)`
  const probe = document.createElement('canvas').getContext('2d')
  if (!probe) return
  probe.fillStyle = seed
  const hex = probe.fillStyle
  const harmony = $<HTMLSelectElement>('#harmony').value as Harmony
  apply({ colors: paletteFrom(hex, harmony) })
}

function codeFor(config: MareInput): string {
  const changed = Object.fromEntries(
    Object.entries(config).filter(([key, value]) => {
      const base = (defaults as unknown as Record<string, unknown>)[key]
      return JSON.stringify(base) !== JSON.stringify(value)
    }),
  )
  const body = JSON.stringify(changed, null, 2).replace(/"([a-zA-Z]+)":/g, '$1:')
  return `import { Mare } from "@plovatto/mare-animations";\n\nconst mare = new Mare("#hero", ${body});`
}

function sync(): void {
  const options = mare.options
  setPressed($('#presets'), activePreset)
  setPressed($('#styles'), options.style)
  setPressed($('#pointer-modes'), options.pointer)
  document.querySelectorAll<HTMLInputElement>('#sliders input').forEach((input) => {
    const key = input.dataset.key as NumericKey
    const value = options[key]
    if (document.activeElement !== input) input.value = String(value)
    const fill = ((value - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100
    input.style.setProperty('--fill', `${Math.min(100, Math.max(0, fill))}%`)
    const output = input.parentElement?.querySelector('output')
    const degrees = key === 'direction' || key === 'lightAngle'
    if (output) output.textContent = degrees ? `${Math.round(value)}°` : value.toFixed(2)
  })
  document.querySelectorAll<HTMLInputElement>('#swatches input').forEach((input, i) => {
    const color = options.colors[swatchIndex(i, options.colors.length)] ?? '#000000'
    input.value = color.length === 7 ? color : '#000000'
    if (input.parentElement) input.parentElement.style.background = color
  })
  document.body.style.background = options.background
  $('#code').textContent = codeFor(mare.toJSON())
}

function setLang(next: Lang): void {
  lang = next
  applyTranslations(lang)
  $('#lang').textContent = lang === 'pt' ? 'EN' : 'PT'
  $('#play').textContent = translate(lang, mare.playing ? 'pause' : 'play')
  $('#cycle').textContent = translate(lang, stopTour ? 'stopCycle' : 'cycle')
  $<HTMLSelectElement>('#harmony')
    .querySelectorAll('option')
    .forEach((option) => (option.textContent = translate(lang, option.value as MessageKey)))
}

function wire(): void {
  $('#pulse').addEventListener('click', () => {
    mare.pulse(1)
    mare.splash(0.5, 0.5, 1)
  })
  $('#play').addEventListener('click', () => {
    if (mare.playing) mare.pause()
    else mare.play()
    setLang(lang)
  })
  $('#cycle').addEventListener('click', () => {
    if (stopTour) {
      stopTour()
      stopTour = null
    } else {
      const names = Object.keys(presets) as PresetName[]
      const start = Math.max(0, names.indexOf(activePreset ?? 'silk')) + 1
      const order = [...names.slice(start), ...names.slice(0, start)]
      const stopCycle = mare.cycle(order, { interval: 6000, duration: 2400 })
      const syncTimer = window.setInterval(() => {
        activePreset = null
        sync()
      }, 500)
      stopTour = () => {
        stopCycle()
        window.clearInterval(syncTimer)
      }
    }
    setLang(lang)
  })
  $('#lang').addEventListener('click', () => setLang(lang === 'pt' ? 'en' : 'pt'))
  $('#random').addEventListener('click', randomPalette)
  copyOnClick('#code', '#copy')
  copyOnClick('#install-command', '#copy-install')
  $('#snapshot').addEventListener('click', async () => {
    const blob = await mare.snapshot()
    if (!blob) return
    const link = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: 'mare.png',
    })
    link.click()
    URL.revokeObjectURL(link.href)
  })
  $('#collapse').addEventListener('click', () => {
    const panel = $('#panel')
    const collapsed = panel.classList.toggle('collapsed')
    $('#collapse').setAttribute('aria-expanded', String(!collapsed))
    $('#collapse').innerHTML = `<span aria-hidden="true">${collapsed ? '+' : '–'}</span>`
  })
}

buildPresets()
buildSegments($('#styles'), STYLES, (style) => apply({ style: style as StyleName }))
buildSwatches()
buildHarmonies()
buildSliders()
buildSegments($('#pointer-modes'), POINTER_MODES, (pointer) =>
  apply({ pointer: pointer as PointerMode }, activePreset),
)
wire()
setLang(lang)
sync()
