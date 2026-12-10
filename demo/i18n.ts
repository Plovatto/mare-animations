export type Lang = 'en' | 'pt'

const en = {
  github: 'GitHub',
  title: 'Motion that feels like silk.',
  lede: 'Six living surfaces, a dozen presets and every motion under your control. One import, one line.',
  pulse: 'Pulse',
  cycle: 'Tour presets',
  stopCycle: 'Stop tour',
  pause: 'Pause',
  play: 'Play',
  hint: 'Move the cursor and click anywhere to make ripples.',
  studio: 'Studio',
  presets: 'Presets',
  effect: 'Effect',
  colors: 'Colors',
  random: 'Random palette',
  pointer: 'Pointer',
  code: 'Code',
  copy: 'Copy',
  copied: 'Copied',
  snapshot: 'PNG',
  motion: 'Motion',
  shape: 'Shape',
  light: 'Light & finish',
  interaction: 'Interaction',
  speed: 'Overall speed',
  flowSpeed: 'Morph speed',
  waveSpeed: 'Wave speed',
  colorSpeed: 'Color cycling',
  drift: 'Drift',
  direction: 'Drift direction',
  scale: 'Scale',
  amplitude: 'Depth',
  warp: 'Fluidity',
  tilt: 'Perspective',
  sheen: 'Sheen',
  lightAngle: 'Light angle',
  saturation: 'Saturation',
  brightness: 'Brightness',
  grain: 'Grain',
  vignette: 'Vignette',
  pointerStrength: 'Pointer strength',
  pointerRadius: 'Pointer radius',
  pointerSmoothing: 'Pointer smoothing',
  ripples: 'Click ripples',
  analogous: 'Analogous',
  complementary: 'Complementary',
  triadic: 'Triadic',
  monochrome: 'Monochrome',
}

export type MessageKey = keyof typeof en

const pt: Record<MessageKey, string> = {
  github: 'GitHub',
  title: 'Movimento com toque de seda.',
  lede: 'Seis superfícies vivas, uma dúzia de presets e todo o movimento sob o seu controle. Um import, uma linha.',
  pulse: 'Pulsar',
  cycle: 'Passear pelos presets',
  stopCycle: 'Parar passeio',
  pause: 'Pausar',
  play: 'Tocar',
  hint: 'Mova o cursor e clique em qualquer lugar para criar ondas.',
  studio: 'Estúdio',
  presets: 'Presets',
  effect: 'Efeito',
  colors: 'Cores',
  random: 'Paleta aleatória',
  pointer: 'Cursor',
  code: 'Código',
  copy: 'Copiar',
  copied: 'Copiado',
  snapshot: 'PNG',
  motion: 'Movimento',
  shape: 'Forma',
  light: 'Luz e acabamento',
  interaction: 'Interação',
  speed: 'Velocidade geral',
  flowSpeed: 'Velocidade da forma',
  waveSpeed: 'Velocidade das ondas',
  colorSpeed: 'Ciclo de cores',
  drift: 'Deriva',
  direction: 'Direção da deriva',
  scale: 'Escala',
  amplitude: 'Profundidade',
  warp: 'Fluidez',
  tilt: 'Perspectiva',
  sheen: 'Brilho',
  lightAngle: 'Ângulo da luz',
  saturation: 'Saturação',
  brightness: 'Luminosidade',
  grain: 'Granulado',
  vignette: 'Vinheta',
  pointerStrength: 'Força do cursor',
  pointerRadius: 'Raio do cursor',
  pointerSmoothing: 'Suavidade do cursor',
  ripples: 'Ondas ao clicar',
  analogous: 'Análoga',
  complementary: 'Complementar',
  triadic: 'Triádica',
  monochrome: 'Monocromática',
}

const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, pt }

export const initialLang = (): Lang =>
  navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en'

export const translate = (lang: Lang, key: MessageKey): string => dictionaries[lang][key]

export function applyTranslations(lang: Lang): void {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    node.textContent = translate(lang, node.dataset.i18n as MessageKey)
  })
}
