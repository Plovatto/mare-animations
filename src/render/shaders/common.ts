export const VERTEX_SOURCE = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`

export const UNIFORM_NAMES = [
  'uRes',
  'uFlow',
  'uWave',
  'uColorT',
  'uScale',
  'uAmp',
  'uWarp',
  'uSheen',
  'uTilt',
  'uGrain',
  'uVig',
  'uSat',
  'uBright',
  'uSeed',
  'uScroll',
  'uFrame',
  'uIntro',
  'uPulse',
  'uMode',
  'uDrift',
  'uLight',
  'uPointer',
  'uRipples[0]',
  'uC[0]',
  'uBg',
  'uFrustum',
  'uView',
  'uRaw[0]',
  'uRawCount',
] as const

export type UniformName = (typeof UNIFORM_NAMES)[number]

export const RIPPLE_SLOTS = 4

export const NOISE_SIZE = 256

export type Dialect = 'webgl2' | 'webgl1-lod' | 'webgl1'

const PRELUDE: Record<Dialect, string> = {
  webgl2: '#define NOISE_FETCH(uv) textureLod(uNoise, uv, 0.0)\n',
  'webgl1-lod':
    '#extension GL_EXT_shader_texture_lod : enable\n#define NOISE_FETCH(uv) texture2DLodEXT(uNoise, uv, 0.0)\n',
  webgl1: '#define NOISE_FETCH(uv) texture2D(uNoise, uv)\n',
}

export function translate(source: string, dialect: Dialect, stage: 'vertex' | 'fragment'): string {
  if (dialect !== 'webgl2') return PRELUDE[dialect] + source
  const body = source
    .replace(/\battribute\b/g, 'in')
    .replace(/\bvarying\b/g, stage === 'vertex' ? 'out' : 'in')
    .replace(/\btexture2D\(/g, 'texture(')
    .replace(/\bgl_FragColor\b/g, 'fragColor')
  const output = stage === 'fragment' ? 'out highp vec4 fragColor;\n' : ''
  return `#version 300 es\n${PRELUDE.webgl2}${output}${body}`
}

export const NOISE_SHIFT = [37, 17] as const

const HASH = `
float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}`

export const HEADER = `
precision highp float;
uniform vec2 uRes, uDrift, uLight;
uniform float uFlow, uWave, uColorT, uScale, uAmp, uWarp, uSheen, uTilt, uGrain, uVig;
uniform float uSat, uBright, uSeed, uScroll, uFrame, uIntro, uPulse, uMode;
uniform vec4 uPointer;
uniform vec4 uRipples[${RIPPLE_SLOTS}];
uniform vec3 uC[6];
uniform vec3 uBg;

uniform sampler2D uNoise;
${HASH}

float gnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 b = (i.xy + vec2(${NOISE_SHIFT[0]}.0, ${NOISE_SHIFT[1]}.0) * i.z + 0.5) / ${NOISE_SIZE}.0;
  float t = 1.0 / ${NOISE_SIZE}.0;
  vec2 a = NOISE_FETCH(b).xy;
  vec2 c = NOISE_FETCH(b + vec2(t, 0.0)).xy;
  vec2 d = NOISE_FETCH(b + vec2(0.0, t)).xy;
  vec2 e = NOISE_FETCH(b + vec2(t, t)).xy;
  vec2 v = mix(mix(a, c, u.x), mix(d, e, u.x), u.y);
  return mix(v.x, v.y, u.z) * 2.2 - 1.1;
}

vec3 oklabToLin(vec3 c){
  float l = c.x + 0.3963377774*c.y + 0.2158037573*c.z;
  float m = c.x - 0.1055613458*c.y - 0.0638541728*c.z;
  float s = c.x - 0.0894841775*c.y - 1.2914855480*c.z;
  l = l*l*l; m = m*m*m; s = s*s*s;
  return vec3( 4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
              -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
              -0.0041960863*l - 0.7034186147*m + 1.7076147010*s);
}

vec3 labToLin(vec3 lab){
  lab.yz *= uSat;
  return max(oklabToLin(lab), 0.0);
}

vec3 paletteLab(float s){
  s = 1.0 - abs(fract((s + uColorT) * 0.5) * 2.0 - 1.0);
  s *= 5.0;
  float i = floor(s), f = s - i;
  f = mix(f, f*f*(3.0-2.0*f), 0.6);
  vec3 a = uC[0], b = uC[0];
  for (int k = 0; k < 6; k++){
    if (float(k) == i) a = uC[k];
    if (float(k) == i + 1.0) b = uC[k];
  }
  if (i >= 5.0) b = a;
  return mix(a, b, f);
}

vec3 palette(float s){ return labToLin(paletteLab(s)); }

float ampP(){ return uAmp * (1.0 + uPulse * 0.6); }
float warpP(){ return uWarp * (1.0 + uPulse * 0.45); }

vec3 lightDir(){ return normalize(vec3(uLight * 0.75, 0.7)); }

vec2 interact(vec2 p){
  vec2 dm = p - uPointer.xy;
  float r = max(uPointer.w, 0.05);
  float fall = exp(-dot(dm, dm) / (r * r));
  float e = uPointer.z;
  if (uMode < 0.5) {
    p -= dm * fall * e * 0.55;
  } else if (uMode < 1.5) {
    float a = fall * e * 2.2;
    float c = cos(a), s = sin(a);
    p = uPointer.xy + mat2(c, -s, s, c) * dm;
  } else if (uMode < 2.5) {
    float d = length(dm);
    p += dm / (d + 1e-3) * sin(d * 38.0 - uWave * 5.0) * fall * e * 0.035;
  }
  for (int i = 0; i < ${RIPPLE_SLOTS}; i++){
    vec4 rp = uRipples[i];
    if (rp.w <= 0.0) continue;
    vec2 q = p - rp.xy;
    float d = length(q);
    float front = rp.z * 0.55;
    float ring = exp(-(d - front) * (d - front) * 49.0);
    p += q / (d + 1e-3) * sin((d - front) * 30.0) * ring * rp.w * exp(-rp.z * 1.4) * 0.05;
  }
  return p;
}
`

export const MAIN = `
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - 0.5 * uRes) / uRes.y;
  uv.y += uScroll;
  float depth = 1.0 / max(1.0 - uTilt * (uv.y + 0.15) * 1.25, 0.25);
  vec2 p = vec2(uv.x * depth, uv.y * depth * (1.0 + uTilt * 0.8));
  p = interact(p) + uDrift;

  vec3 col = shade(p, uv);
  col = mix(col, uBg, smoothstep(0.1, 0.6, uv.y) * uTilt * 0.45 * HAZE);
  vec2 vq = frag / uRes - 0.5;
  col = mix(col, uBg, smoothstep(0.35, 0.95, length(vq * vec2(1.1, 1.3))) * uVig);
  col = mix(uBg, col, uIntro);
  col *= uBright * (1.0 + uPulse * 0.06);
  col = col / (1.0 + max(col - 1.0, 0.0));
  col = clamp(col, 0.0, 1.0);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  gl_FragColor = vec4(col, 1.0);
}`

export const PRESENT_SOURCE = `
precision highp float;
uniform sampler2D uScene;
uniform vec2 uRes;
uniform float uGrain, uFrame;
${HASH}
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec3 col = texture2D(uScene, frag / uRes).rgb;
  float n = hash12(frag + fract(uFrame * 0.6180339) * 113.0) + hash12(frag.yx * 1.37 + uFrame) - 1.0;
  col += n * (uGrain * 0.07 + 1.5 / 255.0);
  gl_FragColor = vec4(col, 1.0);
}`
