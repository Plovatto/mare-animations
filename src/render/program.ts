import type { StyleName } from '../options/types'
import {
  HEADER,
  MAIN,
  PRESENT_SOURCE,
  translate,
  UNIFORM_NAMES,
  VERTEX_SOURCE,
  type Dialect,
  type UniformName,
} from './shaders/common'
import { STYLE_SOURCES } from './shaders/styles'
import { TERRAIN_FRAGMENT, TERRAIN_VERTEX } from './shaders/terrain'

type GL = WebGLRenderingContext | WebGL2RenderingContext

export interface ProgramContext {
  gl: GL
  parallel: boolean
  dialect: Dialect
}

export type UniformValue = number | readonly number[] | Float32Array

export type UniformValues = Record<UniformName, UniformValue>

const COMPLETION_STATUS_KHR = 0x91b1

export class ShaderProgram {
  private readonly program: WebGLProgram
  private readonly shaders: WebGLShader[]
  private readonly locations = new Map<UniformName, WebGLUniformLocation | null>()
  private readonly scalars = new Map<UniformName, number>()
  private linked = false

  static forStyle(context: ProgramContext, style: StyleName): ShaderProgram {
    if (style === 'dunes') return new ShaderProgram(context, TERRAIN_FRAGMENT, {}, TERRAIN_VERTEX)
    return new ShaderProgram(context, HEADER + STYLE_SOURCES[style] + MAIN, { uNoise: 0 })
  }

  static forPresent(context: ProgramContext): ShaderProgram {
    return new ShaderProgram({ ...context, parallel: false }, PRESENT_SOURCE, { uScene: 1 })
  }

  private readonly gl: GL
  private readonly parallel: boolean

  constructor(
    context: ProgramContext,
    fragment: string,
    private readonly samplers: Record<string, number>,
    vertex: string = VERTEX_SOURCE,
  ) {
    const gl = context.gl
    this.gl = gl
    this.parallel = context.parallel
    const program = gl.createProgram()
    if (!program) throw new Error('[mare] could not create a WebGL program')
    this.program = program
    this.shaders = [
      this.compile(gl.VERTEX_SHADER, translate(vertex, context.dialect, 'vertex')),
      this.compile(gl.FRAGMENT_SHADER, translate(fragment, context.dialect, 'fragment')),
    ]
    for (const shader of this.shaders) gl.attachShader(program, shader)
    gl.bindAttribLocation(program, 0, 'aPos')
    gl.linkProgram(program)
  }

  isReady(): boolean {
    if (this.linked) return true
    const { gl, program } = this
    if (this.parallel && !gl.getProgramParameter(program, COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = this.shaders.map((s) => gl.getShaderInfoLog(s)).join('\n')
      throw new Error(
        `[mare] shader failed to link: ${gl.getProgramInfoLog(program) ?? ''}\n${log}`,
      )
    }
    for (const name of UNIFORM_NAMES) this.locations.set(name, gl.getUniformLocation(program, name))
    gl.useProgram(program)
    for (const [name, unit] of Object.entries(this.samplers)) {
      gl.uniform1i(gl.getUniformLocation(program, name), unit)
    }
    for (const shader of this.shaders) gl.deleteShader(shader)
    this.linked = true
    return true
  }

  use(values: UniformValues): void {
    const { gl } = this
    gl.useProgram(this.program)
    for (const name of UNIFORM_NAMES) this.set(name, values[name])
  }

  dispose(): void {
    this.gl.deleteProgram(this.program)
  }

  private compile(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type)
    if (!shader) throw new Error('[mare] could not create a shader')
    this.gl.shaderSource(shader, source)
    this.gl.compileShader(shader)
    return shader
  }

  private set(name: UniformName, value: UniformValue): void {
    const gl = this.gl
    const location = this.locations.get(name)
    if (!location) return
    if (typeof value === 'number') {
      if (this.scalars.get(name) === value) return
      this.scalars.set(name, value)
      gl.uniform1f(location, value)
      return
    }
    if (name === 'uRipples[0]') gl.uniform4fv(location, value as Float32Array)
    else if (name === 'uC[0]' || name === 'uRaw[0]') gl.uniform3fv(location, value as Float32Array)
    else if (value.length === 2) gl.uniform2f(location, value[0] ?? 0, value[1] ?? 0)
    else if (value.length === 3) gl.uniform3f(location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0)
    else gl.uniform4f(location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0, value[3] ?? 0)
  }
}
