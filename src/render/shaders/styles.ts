import type { StyleName } from '../../options/types'

const reliefNormal = (field: string, strength: string) => `
  float h = ${field}(p);
  float hx = ${field}(p + vec2(0.01, 0.0));
  float hy = ${field}(p + vec2(0.0, 0.01));
  vec2 g = vec2(hx - h, hy - h) / 0.01;
  vec3 N = normalize(vec3(-g * ${strength} * ampP(), 1.0));
  vec3 L = lightDir();
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));`

const silk = `
const float HAZE = 1.0;
float silkTone(vec2 q){
  return 0.5 + 0.62 * (gnoise(vec3(q * 0.65, uFlow * 0.13 + uSeed))
    - 0.5 * gnoise(vec3(q * 0.65 + 7.31, uFlow * 0.11 + 3.1 + uSeed))) + 0.1 * q.x;
}
float silkField(vec2 q){
  float n1 = gnoise(vec3(q * 0.65, uFlow * 0.13 + uSeed));
  float n2 = gnoise(vec3(q * 0.65 + 7.31, uFlow * 0.11 + 3.1 + uSeed));
  q += warpP() * 0.9 * vec2(n1, n2);
  return sin(q.x * 1.9 + q.y * 0.7 + uWave * 0.33 + 1.8 * n2) * 0.55
       + sin(q.y * 2.3 - q.x * 0.8 - uWave * 0.25 + 1.5 * n1) * 0.32
       + gnoise(vec3(q * 1.8, uFlow * 0.18 + 11.0)) * 0.2;
}
vec3 shade(vec2 p, vec2 uv){
  p *= 1.6 * uScale;
  ${reliefNormal('silkField', '0.3')}
  float tone = silkTone(p);
  float diff = 0.46 + 0.58 * max((dot(N, L) + 0.35) / 1.35, 0.0);
  float nh = max(dot(N, H), 0.0);
  float spec = (pow(nh, 36.0) * 0.6 + pow(nh, 6.0) * 0.14) * uSheen;
  float fres = pow(1.0 - max(N.z, 0.0), 3.0) * 0.5 * uSheen;
  vec3 col = palette(tone + h * 0.26);
  float occ = mix(0.64, 1.05, smoothstep(-0.9, 0.9, h));
  col *= diff * mix(1.0, occ, clamp(ampP(), 0.0, 1.5) / 1.5);
  col += (spec + fres) * mix(vec3(1.0), palette(tone + 0.35), 0.45) * 0.85;
  return col;
}`

const mesh = `
const float HAZE = 1.0;
vec3 shade(vec2 p, vec2 uv){
  vec2 q = p * 0.75;
  q += warpP() * 0.6 * vec2(gnoise(vec3(q * 0.9, uFlow * 0.12 + uSeed)), gnoise(vec3(q * 0.9 + 4.7, uFlow * 0.12 + uSeed)));
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    vec2 c = vec2(sin(uWave * (0.21 + fi * 0.037) + fi * 2.1 + uSeed),
                  cos(uWave * (0.17 + fi * 0.029) + fi * 1.3 + uSeed * 1.7)) * vec2(1.0, 0.62);
    float d = length(q - c);
    float w = exp(-d * d * 3.4 * max(uScale, 0.2));
    acc += paletteLab(fi / 5.0) * w;
    wsum += w;
  }
  vec3 col = labToLin(acc / max(wsum, 1e-4));
  float h = gnoise(vec3(q * 1.6, uFlow * 0.2 + 9.0));
  col *= 1.0 + h * 0.08 * ampP();
  col += pow(max(h, 0.0), 3.0) * uSheen * 0.2;
  return col;
}`

const aurora = `
const float HAZE = 0.0;
vec3 shade(vec2 p, vec2 uv){
  p *= 1.4;
  vec3 col = uBg;
  for (int layer = 0; layer < 2; layer++){
    float fl = float(layer);
    float x = p.x * (0.9 + fl * 0.35) * uScale + fl * 3.7;
    x += warpP() * 0.55 * gnoise(vec3(p * 0.7, uFlow * 0.08 + fl * 5.0 + uSeed));
    float y0 = -0.08 + fl * 0.12 + 0.12 * sin(x * 1.1 + uWave * 0.25 + fl) + 0.14 * gnoise(vec3(x * 0.6, uFlow * 0.09, 4.0 + fl));
    float rays = 0.5 + 0.5 * sin(x * 9.0 + 3.0 * gnoise(vec3(x * 1.3, uWave * 0.22, 1.0 + fl)));
    rays = 0.25 + 0.75 * pow(rays, 3.0);
    float d = uv.y - y0;
    float prof = d > 0.0 ? exp(-d * 4.2 / max(ampP(), 0.2)) : exp(-d * d * 140.0);
    float curtain = 0.55 + 0.45 * gnoise(vec3(x * 0.5, uFlow * 0.05, 7.0 + fl));
    float shimmer = 0.85 + 0.15 * gnoise(vec3(x * 4.0, uv.y * 3.0, uWave * 0.6));
    vec3 c = palette(clamp(max(d, 0.0) * 2.4 + 0.08 * sin(x * 0.7 + uWave * 0.1) + fl * 0.15, 0.0, 1.0));
    col += c * prof * rays * shimmer * curtain * (1.15 - fl * 0.4);
  }
  col += uBg * smoothstep(-0.5, 0.5, uv.y) * 0.6;
  vec2 g = floor(uv * 320.0);
  float st = step(0.997, hash12(g + uSeed));
  col += st * 0.4 * smoothstep(0.0, 0.45, uv.y) * (0.55 + 0.45 * sin(uWave * 2.0 + g.x));
  return col;
}`

const liquid = `
const float HAZE = 1.0;
float liquidField(vec2 q){
  vec2 w = vec2(gnoise(vec3(q * 0.8, uFlow * 0.1 + uSeed)), gnoise(vec3(q * 0.8 + 5.2, uFlow * 0.1 + uSeed + 2.0)));
  q += warpP() * 1.1 * w;
  return gnoise(vec3(q * 1.2, uWave * 0.12 + 3.0)) * 0.7 + sin(q.x * 1.4 + q.y * 0.9 + uWave * 0.2) * 0.3;
}
vec3 shade(vec2 p, vec2 uv){
  p *= 1.3 * uScale;
  ${reliefNormal('liquidField', '0.45')}
  vec3 R = reflect(vec3(0.0, 0.0, -1.0), N);
  float env = R.y * 0.5 + 0.5 + R.x * 0.2;
  vec3 col = palette(env * 0.9 + h * 0.25);
  col *= 0.55 + 0.6 * smoothstep(0.0, 1.0, env);
  float spec = pow(max(dot(N, H), 0.0), 60.0) * uSheen * 1.1;
  float fres = pow(1.0 - max(N.z, 0.0), 4.0) * uSheen * 0.6;
  col += spec * mix(vec3(1.0), palette(0.85), 0.3) + fres * palette(0.9);
  return col;
}`

const lines = `
const float HAZE = 1.0;
float linesField(vec2 q){
  q += warpP() * 0.8 * vec2(gnoise(vec3(q * 0.5, uFlow * 0.08 + uSeed)), gnoise(vec3(q * 0.5 + 3.3, uFlow * 0.08 + uSeed + 1.7)));
  return q.y * 0.9 + 0.35 * sin(q.x * 1.2 + uWave * 0.3) + gnoise(vec3(q * 0.9, uWave * 0.1 + 5.0)) * 0.5 * ampP();
}
vec3 shade(vec2 p, vec2 uv){
  p *= uScale;
  float density = 9.0;
  float f = linesField(p) * density;
  float fx = linesField(p + vec2(0.004, 0.0)) * density;
  float fy = linesField(p + vec2(0.0, 0.004)) * density;
  float aa = length(vec2(fx - f, fy - f)) / 0.004 * uScale * 1.25 / uRes.y;
  float d = abs(fract(f + 0.5) - 0.5);
  float line = 1.0 - smoothstep(aa * 0.4, aa * 1.4, d);
  float glow = exp(-d / (aa * 5.0 + 0.04)) * 0.22;
  vec3 ink = palette(f / 14.0);
  vec3 col = uBg + palette(0.1) * 0.035;
  col += ink * (line * 0.85 + glow) * (0.65 + 0.45 * uSheen);
  return col;
}`

const blobs = `
const float HAZE = 1.0;
vec3 shade(vec2 p, vec2 uv){
  vec2 q = p / max(uScale, 0.2);
  q += warpP() * 0.12 * vec2(gnoise(vec3(q * 1.2, uFlow * 0.1 + uSeed)), gnoise(vec3(q * 1.2 + 2.9, uFlow * 0.1 + uSeed)));
  float field = 0.0;
  vec2 grad = vec2(0.0);
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    vec2 c = vec2(sin(uWave * (0.13 + fi * 0.031) + fi * 1.7 + uSeed) * 0.75,
                  sin(uWave * (0.11 + fi * 0.023) + fi * 2.9 + uSeed * 1.3) * 0.42);
    float r = (0.16 + 0.05 * sin(fi * 2.3 + uSeed)) * (0.85 + 0.15 * ampP());
    vec2 dv = q - c;
    float d2 = dot(dv, dv) + 1e-3;
    float k = r * r / d2;
    field += k;
    grad += -2.0 * k / d2 * dv;
    acc += paletteLab(fi / 5.0) * k;
    wsum += k;
  }
  float m = smoothstep(0.82, 1.18, field);
  vec3 N = normalize(vec3(grad * 0.035, 1.0));
  vec3 L = lightDir();
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  vec3 inside = labToLin(acc / max(wsum, 1e-4));
  inside *= 0.62 + 0.45 * max(dot(N, L), 0.0);
  inside += pow(max(dot(N, H), 0.0), 40.0) * uSheen * 0.7;
  vec3 outside = uBg + labToLin(acc / max(wsum, 1e-4)) * min(field, 1.0) * 0.18;
  return mix(outside, inside, m);
}`

const waves = `
const float HAZE = 0.0;
vec3 duneField(vec2 q){
  float t = uWave * 0.05;
  vec3 lab = uC[0];
  for (int i = 1; i < 6; i++){
    float fi = float(i);
    vec3 s = vec3(q.x * 0.38 + t * (1.0 + fi) / 15.0, q.y * 0.85, t * (1.0 + fi) * 0.11) + 13.0 + 7.0 * fi;
    float n = gnoise(s) * 1.15 - 0.1 * fi + 0.4;
    lab = mix(lab, uC[i], smoothstep(0.0, 0.85, n));
  }
  return lab;
}
float duneRidge(float x, float k){
  float t = uFlow * 0.04 + uSeed;
  return 0.62 - k * 0.3
       + 0.2 * ampP() * gnoise(vec3(x * 0.45 + k * 3.7, k * 1.9, t))
       + 0.06 * warpP() * sin(x * 0.8 + k * 2.1 + uWave * 0.06);
}
vec3 shade(vec2 p, vec2 uv){
  vec2 q = p / max(uScale, 0.2);
  vec3 field = duneField(q);
  vec3 col = mix(uBg, labToLin(field), 0.3);
  float aa = 1.4 / uRes.y / max(uScale, 0.2);
  for (int i = 0; i < 5; i++){
    float k = float(i);
    float d = q.y - duneRidge(q.x, k);
    float blur = smoothstep(-0.25, 0.55, gnoise(vec3(q.x * 0.55 + k * 5.1, k * 2.3, uFlow * 0.05 + uSeed + 31.0)));
    float soft = aa + blur * 0.075;
    float above = smoothstep(-soft, soft, d);
    col *= 1.0 - 0.32 * ampP() * exp(-max(d, 0.0) * (7.0 - blur * 3.5)) * above;
    vec3 lab = field;
    lab.x += 0.05 * (0.5 + uSheen) - 0.15 * ampP() * smoothstep(0.0, 0.45, -d);
    col = mix(col, labToLin(lab), 1.0 - above);
  }
  return mix(col, uBg, smoothstep(0.2, 0.55, uv.y) * 0.65);
}`

const flow = `
const float HAZE = 0.3;
vec3 shade(vec2 p, vec2 uv){
  vec2 q = p * 0.7 * uScale;
  float t = uFlow * 0.05 + uSeed;
  vec2 w = vec2(gnoise(vec3(q, t)), gnoise(vec3(q + 5.2, t + 1.3)));
  q += warpP() * 0.9 * w + vec2(uWave * 0.03, 0.0);
  vec2 w2 = vec2(gnoise(vec3(q * 0.9 + 1.7, t * 1.3)), gnoise(vec3(q * 0.9 + 9.2, t * 1.3 + 2.0)));
  float tone = 0.5 + 0.5 * gnoise(vec3(q * 0.6 + w2 * 0.8 * ampP(), t * 0.7 + 3.0));
  return palette(tone) + pow(max(w2.x, 0.0), 2.0) * uSheen * 0.08;
}`

const ribbons = `
const float HAZE = 0.3;
vec3 shade(vec2 p, vec2 uv){
  p *= uScale;
  vec3 col = uBg + palette(0.05) * 0.05;
  for (int i = 0; i < 4; i++){
    float k = float(i);
    float x = p.x * (0.75 + k * 0.1);
    float y = -0.25 + k * 0.14 + 0.2 * ampP() * sin(x * 1.1 + uWave * (0.12 + k * 0.03) + k * 2.1)
            + 0.1 * warpP() * gnoise(vec3(x * 0.6, k * 2.7, uFlow * 0.06 + uSeed));
    float d = p.y + x * 0.25 - y;
    float width = 0.06 + 0.04 * sin(x * 0.7 + k + uWave * 0.05);
    float band = exp(-d * d / (width * width));
    float core = exp(-d * d / (width * width * 0.04));
    vec3 c = palette(0.25 + k * 0.22 + 0.1 * sin(x + k));
    col += c * band * 0.55 + c * core * 0.25 * uSheen;
  }
  return col;
}`

export type ScreenStyle = Exclude<StyleName, 'dunes'>

export const STYLE_SOURCES: Record<ScreenStyle, string> = {
  silk,
  mesh,
  aurora,
  liquid,
  lines,
  blobs,
  waves,
  flow,
  ribbons,
}
