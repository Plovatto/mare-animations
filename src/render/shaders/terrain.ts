const TERRAIN_MAX_SEGMENTS = 240
const TERRAIN_MIN_SEGMENTS = 24
const CSS_PIXELS_PER_SEGMENT = 6

const TAYLOR_INV_SQRT = `
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }`

const PERMUTE_SIN = `
vec4 permute(vec4 x){ return floor(fract(sin(x) * 43758.5453123) * 289.0); }`

const PERMUTE_POLY = `
vec4 permuteFast(vec4 x){ return mod(((x * 34.0) + 1.0) * x, 289.0); }`

function simplex(name: string, permute: string, wrap: string): string {
  return `
float ${name}(vec3 v){
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  ${wrap}
  vec4 p = ${permute}(${permute}(${permute}(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`
}

const PERLIN = `
float cnoise(vec3 P){
  vec3 Pi0 = floor(P);
  vec3 Pi1 = Pi0 + vec3(1.0);
  vec3 Pf0 = fract(P);
  vec3 Pf1 = Pf0 - vec3(1.0);
  vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
  vec4 iy = vec4(Pi0.yy, Pi1.yy);
  vec4 iz0 = Pi0.zzzz;
  vec4 iz1 = Pi1.zzzz;
  vec4 ixy = permute(permute(ix) + iy);
  vec4 ixy0 = permute(ixy + iz0);
  vec4 ixy1 = permute(ixy + iz1);
  vec4 gx0 = ixy0 * (1.0 / 7.0);
  vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5;
  gx0 = fract(gx0);
  vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
  vec4 sz0 = step(gz0, vec4(0.0));
  gx0 -= sz0 * (step(0.0, gx0) - 0.5);
  gy0 -= sz0 * (step(0.0, gy0) - 0.5);
  vec4 gx1 = ixy1 * (1.0 / 7.0);
  vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5;
  gx1 = fract(gx1);
  vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
  vec4 sz1 = step(gz1, vec4(0.0));
  gx1 -= sz1 * (step(0.0, gx1) - 0.5);
  gy1 -= sz1 * (step(0.0, gy1) - 0.5);
  vec3 g000 = vec3(gx0.x, gy0.x, gz0.x);
  vec3 g100 = vec3(gx0.y, gy0.y, gz0.y);
  vec3 g010 = vec3(gx0.z, gy0.z, gz0.z);
  vec3 g110 = vec3(gx0.w, gy0.w, gz0.w);
  vec3 g001 = vec3(gx1.x, gy1.x, gz1.x);
  vec3 g101 = vec3(gx1.y, gy1.y, gz1.y);
  vec3 g011 = vec3(gx1.z, gy1.z, gz1.z);
  vec3 g111 = vec3(gx1.w, gy1.w, gz1.w);
  vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
  g000 *= norm0.x;
  g010 *= norm0.y;
  g100 *= norm0.z;
  g110 *= norm0.w;
  vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
  g001 *= norm1.x;
  g011 *= norm1.y;
  g101 *= norm1.z;
  g111 *= norm1.w;
  float n000 = dot(g000, Pf0);
  float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
  float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
  float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
  float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
  float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
  float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
  float n111 = dot(g111, Pf1);
  vec3 f = Pf0 * Pf0 * Pf0 * (Pf0 * (Pf0 * 6.0 - 15.0) + 10.0);
  vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), f.z);
  vec2 n_yz = mix(n_z.xy, n_z.zw, f.y);
  return 2.2 * mix(n_yz.x, n_yz.y, f.x);
}`

export const TERRAIN_VERTEX = `
precision highp float;
attribute vec2 aPos;
uniform float uFlow, uWave, uAmp, uScale, uWarp, uSeed, uPulse, uRawCount;
uniform vec4 uFrustum;
uniform vec2 uDrift;
uniform vec3 uRaw[6];
varying vec3 vColor;
varying float vDisp;
${TAYLOR_INV_SQRT}
${PERMUTE_SIN}
${simplex('snoise', 'permute', '')}
${PERLIN}

void main(){
  float x = aPos.x * 50.0 - 25.0;
  float y = aPos.y * 80.0 - 40.0;
  float t = uFlow * 0.1 + uSeed;
  vec2 f = vec2(0.04, 0.12) * uScale;
  float disp = cnoise(vec3(f.x * (x + uDrift.x * 20.0) + t, f.y * (y + uDrift.y * 20.0) + t, t));
  float z = disp * 6.0 * uAmp * (1.0 + uPulse * 0.5);
  float yr = y * 0.6234898 + z * 0.7818315;

  float tc = uWave * 0.1 + uSeed;
  vec2 pressure = vec2(0.75, 1.25) * uWarp;
  pressure *= pressure;
  vec3 color = uRaw[0];
  for (int i = 1; i < 6; i++){
    float fi = float(i);
    if (fi >= uRawCount) break;
    vec3 s = vec3(aPos.x * pressure.x + tc * (1.0 + fi) / 15.0, aPos.y * pressure.y, tc * (1.0 + fi) * 0.11) + 13.0 + 7.0 * fi;
    float n = clamp(snoise(s) - 0.1 * fi + 0.35, 0.0, 0.9 + 0.02 * fi);
    color = mix(color, uRaw[i], smoothstep(0.0, 0.7, n));
  }
  vColor = color;
  vDisp = disp;

  vec4 F = uFrustum;
  gl_Position = vec4((2.0 * x - (F.y + F.x)) / (F.y - F.x), (2.0 * yr - (F.w + F.z)) / (F.w - F.z), 0.0, 1.0);
}`

export const TERRAIN_FRAGMENT = `
precision highp float;
uniform float uSheen, uSat, uBright, uIntro, uVig, uGrain, uFlow, uSeed;
uniform vec3 uBg;
uniform vec2 uRes, uView;
varying vec3 vColor;
varying float vDisp;
${TAYLOR_INV_SQRT}
${PERMUTE_POLY}
${simplex('snoiseFast', 'permuteFast', 'i = mod(i, 289.0);')}

void main(){
  vec3 c = vColor + vDisp * 0.04 * uSheen;
  c = mix(vec3(dot(c, vec3(0.2125, 0.7154, 0.0721))), c, uSat);
  c *= uBright;
  if (uGrain > 0.0) {
    vec3 g = vec3(gl_FragCoord.xy / uRes * uView * 0.5, uFlow * 0.1 + uSeed);
    float grain = (0.5 * snoiseFast(g) + 0.25 * snoiseFast(g * 2.0)) * 0.5;
    c += max(grain, 0.0) * uGrain;
  }
  vec3 bg = pow(uBg, vec3(1.0 / 2.2));
  vec2 vq = gl_FragCoord.xy / uRes - 0.5;
  c = mix(c, bg, smoothstep(0.35, 0.95, length(vq * vec2(1.1, 1.3))) * uVig);
  gl_FragColor = vec4(mix(bg, c, uIntro), 1.0);
}`

export function terrainSegments(width: number, height: number): number {
  const target = Math.round(Math.max(width, height) / CSS_PIXELS_PER_SEGMENT)
  return Math.min(TERRAIN_MAX_SEGMENTS, Math.max(TERRAIN_MIN_SEGMENTS, target))
}

export function terrainFrustum(width: number, height: number): [number, number, number, number] {
  const area = (width * height) / 375
  const ratio = width / Math.max(1, height)
  const spanX = Math.sqrt(area * ratio)
  const spanY = area / Math.max(1e-6, spanX)
  let left = -25
  let right = Math.min((left + spanX) / 1.5, 25)
  let top = 20
  let bottom = Math.max((top - spanY) / 2, -20)
  if (ratio < 1) {
    left *= ratio * 1.05
    right *= ratio * 1.05
    top *= 1.05
    bottom *= 1.05
  }
  return [left, right, bottom, top]
}

export function terrainGeometry(segments: number): {
  vertices: Float32Array
  indices: Uint16Array
} {
  const side = segments + 1
  const vertices = new Float32Array(side * side * 2)
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const o = (row * side + col) * 2
      vertices[o] = col / segments
      vertices[o + 1] = 1 - row / segments
    }
  }
  const indices = new Uint16Array(segments * segments * 6)
  let k = 0
  for (let row = 0; row < segments; row++) {
    for (let col = 0; col < segments; col++) {
      const a = row * side + col
      const b = a + 1
      const c = a + side
      const d = c + 1
      indices.set([a, c, b, b, c, d], k)
      k += 6
    }
  }
  return { vertices, indices }
}
