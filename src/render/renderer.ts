import type { StyleName } from '../options/types'
import { ShaderProgram, type ProgramContext, type UniformValues } from './program'
import { NOISE_SHIFT, NOISE_SIZE, type Dialect } from './shaders/common'
import { terrainFrustum, terrainGeometry, terrainSegments } from './shaders/terrain'

interface Terrain {
  vertices: WebGLBuffer | null
  indices: WebGLBuffer | null
  count: number
  segments: number
}

type GL = WebGLRenderingContext | WebGL2RenderingContext

function detectDialect(gl: GL): Dialect {
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext)
    return 'webgl2'
  return gl.getExtension('EXT_shader_texture_lod') ? 'webgl1-lod' : 'webgl1'
}

export interface StyleBlend {
  from: StyleName
  to: StyleName
  mix: number
}

function styleWeight(blend: StyleBlend, style: StyleName): number {
  if (blend.from === style && blend.to === style) return 1
  return (blend.from === style ? 1 - blend.mix : 0) + (blend.to === style ? blend.mix : 0)
}

const SCENE_SCALE: Record<StyleName, number> = {
  silk: 0.5,
  mesh: 0.45,
  aurora: 0.6,
  liquid: 0.6,
  lines: 0.85,
  blobs: 0.6,
  waves: 0.7,
  dunes: 1,
  flow: 0.5,
  ribbons: 0.65,
}

const CONTEXT_ATTRIBUTES: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: false,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
}

function configureTexture(gl: GL, filter: number): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_S,
    filter === gl.NEAREST ? gl.REPEAT : gl.CLAMP_TO_EDGE,
  )
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_T,
    filter === gl.NEAREST ? gl.REPEAT : gl.CLAMP_TO_EDGE,
  )
}

function createNoiseTexture(gl: GL): WebGLTexture | null {
  const size = NOISE_SIZE
  const values = new Uint8Array(size * size)
  let state = 0x9e3779b9
  for (let i = 0; i < values.length; i++) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    values[i] = (state >>> 0) & 255
  }
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shifted = ((y + NOISE_SHIFT[1]) % size) * size + ((x + NOISE_SHIFT[0]) % size)
      const o = (y * size + x) * 4
      pixels[o] = values[y * size + x] ?? 0
      pixels[o + 1] = values[shifted] ?? 0
      pixels[o + 3] = 255
    }
  }
  const texture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  configureTexture(gl, gl.NEAREST)
  return texture
}

export class Renderer {
  readonly gl: GL
  private readonly buffer: WebGLBuffer | null
  private readonly programs = new Map<StyleName, ShaderProgram>()
  private readonly context: ProgramContext
  private readonly noise: WebGLTexture | null
  private readonly scene: WebGLTexture | null
  private readonly framebuffer: WebGLFramebuffer | null
  private readonly present: ShaderProgram
  private terrain: Terrain | null = null
  private width = 1
  private height = 1
  private cssWidth = 1
  private cssHeight = 1
  private sceneWidth = 0
  private sceneHeight = 0

  constructor(canvas: HTMLCanvasElement) {
    const gl =
      canvas.getContext('webgl2', CONTEXT_ATTRIBUTES) ??
      canvas.getContext('webgl', CONTEXT_ATTRIBUTES)
    if (!gl) throw new Error('[mare] WebGL is not available')
    this.gl = gl
    this.context = {
      gl,
      parallel: gl.getExtension('KHR_parallel_shader_compile') !== null,
      dialect: detectDialect(gl),
    }
    this.buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
    this.noise = createNoiseTexture(gl)

    this.scene = gl.createTexture()
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.scene)
    configureTexture(gl, gl.LINEAR)
    this.framebuffer = gl.createFramebuffer()
    this.present = ShaderProgram.forPresent(this.context)
    this.present.isReady()
  }

  prepare(style: StyleName): boolean {
    let program = this.programs.get(style)
    if (!program) {
      program = ShaderProgram.forStyle(this.context, style)
      this.programs.set(style, program)
    }
    return program.isReady()
  }

  viewport(width: number, height: number, pixelRatio: number): void {
    this.width = width
    this.height = height
    this.cssWidth = width / pixelRatio
    this.cssHeight = height / pixelRatio
  }

  draw(blend: StyleBlend, values: UniformValues, quality: number): boolean {
    const fromReady = this.prepare(blend.from)
    const toReady = blend.to === blend.from || this.prepare(blend.to)
    if (!fromReady && !toReady) return false

    const scale = Math.min(1, Math.max(SCENE_SCALE[blend.from], SCENE_SCALE[blend.to]) * quality)
    this.bindScene(
      Math.max(1, Math.round(this.width * scale)),
      Math.max(1, Math.round(this.height * scale)),
    )
    values.uRes = [this.sceneWidth, this.sceneHeight]
    values.uFrustum = terrainFrustum(this.cssWidth, this.cssHeight)
    values.uView = [this.cssWidth, this.cssHeight]
    if (blend.from === 'dunes' || blend.to === 'dunes') this.clearScene(values.uBg)
    this.drawScene(blend, values, fromReady, toReady)

    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.width, this.height)
    values.uRes = [this.width, this.height]
    const grain = values.uGrain
    if (typeof grain === 'number') values.uGrain = grain * (1 - styleWeight(blend, 'dunes'))
    this.present.use(values)
    values.uGrain = grain
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return true
  }

  dispose(): void {
    const gl = this.gl
    for (const program of this.programs.values()) program.dispose()
    this.programs.clear()
    this.present.dispose()
    gl.deleteBuffer(this.buffer)
    gl.deleteTexture(this.noise)
    gl.deleteTexture(this.scene)
    gl.deleteFramebuffer(this.framebuffer)
    this.deleteTerrain()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  private bindScene(width: number, height: number): void {
    const gl = this.gl
    if (width !== this.sceneWidth || height !== this.sceneHeight) {
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, this.scene)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.scene, 0)
      this.sceneWidth = width
      this.sceneHeight = height
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer)
    gl.viewport(0, 0, width, height)
  }

  private clearScene(background: UniformValues['uBg']): void {
    const gl = this.gl
    const [r = 0, g = 0, b = 0] = typeof background === 'number' ? [] : background
    gl.clearColor(r ** (1 / 2.2), g ** (1 / 2.2), b ** (1 / 2.2), 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  private drawScene(
    blend: StyleBlend,
    values: UniformValues,
    fromReady: boolean,
    toReady: boolean,
  ): void {
    const gl = this.gl
    const single =
      blend.from === blend.to || !toReady || !fromReady || blend.mix <= 0 || blend.mix >= 1
    if (single) {
      const style = toReady && (blend.mix >= 1 || !fromReady) ? blend.to : blend.from
      this.pass(style, values)
      return
    }
    this.pass(blend.from, values)
    gl.enable(gl.BLEND)
    gl.blendColor(0, 0, 0, blend.mix)
    this.pass(blend.to, values)
    gl.disable(gl.BLEND)
  }

  private pass(style: StyleName, values: UniformValues): void {
    const program = this.programs.get(style)
    if (!program) return
    const gl = this.gl
    program.use(values)
    if (style === 'dunes') {
      const terrain = this.currentTerrain()
      gl.bindBuffer(gl.ARRAY_BUFFER, terrain.vertices)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrain.indices)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.drawElements(gl.TRIANGLES, terrain.count, gl.UNSIGNED_SHORT, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      return
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private currentTerrain(): Terrain {
    const segments = terrainSegments(this.cssWidth, this.cssHeight)
    if (this.terrain?.segments === segments) return this.terrain
    this.deleteTerrain()
    this.terrain = this.createTerrain(segments)
    return this.terrain
  }

  private deleteTerrain(): void {
    this.gl.deleteBuffer(this.terrain?.vertices ?? null)
    this.gl.deleteBuffer(this.terrain?.indices ?? null)
    this.terrain = null
  }

  private createTerrain(segments: number): Terrain {
    const gl = this.gl
    const { vertices, indices } = terrainGeometry(segments)
    const vertexBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    const indexBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    return { vertices: vertexBuffer, indices: indexBuffer, count: indices.length, segments }
  }
}
