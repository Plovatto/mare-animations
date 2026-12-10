const FILL_STYLE: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  inset: '0',
  width: '100%',
  height: '100%',
  display: 'block',
  pointerEvents: 'none',
}

export interface Surface {
  canvas: HTMLCanvasElement
  host: HTMLElement
  release(): void
}

export type MareTarget = HTMLCanvasElement | HTMLElement | string

function resolveElement(target: MareTarget): HTMLElement {
  const element = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
  if (!element) throw new Error(`[mare] no element matches "${String(target)}"`)
  return element
}

export function createSurface(target: MareTarget): Surface {
  const element = resolveElement(target)
  if (element instanceof HTMLCanvasElement) {
    return { canvas: element, host: element, release: () => undefined }
  }
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, FILL_STYLE)
  const restorePosition = element.style.position
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative'
  element.prepend(canvas)
  return {
    canvas,
    host: element,
    release: () => {
      canvas.remove()
      element.style.position = restorePosition
    },
  }
}

export function createBackgroundSurface(): Surface {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { ...FILL_STYLE, position: 'fixed', zIndex: '-1' })
  document.body.prepend(canvas)
  return { canvas, host: canvas, release: () => canvas.remove() }
}

export function applyFallback(
  canvas: HTMLCanvasElement,
  colors: readonly string[],
  background: string,
): void {
  const stops = colors.join(', ')
  canvas.style.background = `radial-gradient(120% 90% at 20% 10%, ${colors[colors.length - 1] ?? background} 0%, transparent 60%), linear-gradient(135deg, ${stops}), ${background}`
}
