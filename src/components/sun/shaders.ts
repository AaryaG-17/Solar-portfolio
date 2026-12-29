// GLSL for the procedural Sun. Kept in plain strings so they can be validated offline.

export const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v){
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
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
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm(vec3 p){
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * snoise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return s;
}
`;

// ---------- Sun surface: granulation, sunspots, limb darkening ----------
export const SURFACE_VERT = /* glsl */ `
varying vec3 vObjPos;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vObjPos = position;
  vNormalV = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const BURST_COUNT = 8;

export const SURFACE_FRAG = /* glsl */ `
uniform float uTime;
uniform vec4 uBursts[${BURST_COUNT}]; // xyz = direction on the Sun, w = intensity
varying vec3 vObjPos;
varying vec3 vNormalV;
varying vec3 vViewPos;
${NOISE_GLSL}
float soft(vec3 p) {
  return 0.62 * snoise(p) + 0.28 * snoise(p * 2.03) + 0.12 * snoise(p * 4.1);
}
void main() {
  vec3 n = normalize(vObjPos);
  float t = uTime * 0.06;

  // Smooth (low-octave) domain warping gives broad swirls instead of grain
  vec3 q = vec3(soft(n * 1.8 + vec3(0.0, t, 0.0)), soft(n * 1.8 + vec3(5.2, -t, 1.3)), soft(n * 1.8 + vec3(t, 2.8, 4.1)));
  vec3 r = vec3(soft(n * 2.6 + q * 1.6 + t * 0.7), soft(n * 2.6 + q * 1.6 + 9.1), soft(n * 2.6 + q * 1.6 - t * 0.5));
  float swirl = soft(n * 3.4 + r * 2.1);
  float cells = 1.0 - abs(snoise(n * 7.5 + r * 2.0 + vec3(0.0, t * 3.0, 0.0)));
  float fine = snoise(n * 19.0 + r * 1.5 + vec3(t * 4.0, 0.0, 0.0));

  float heat = clamp(0.40 + 0.95 * swirl + 0.55 * (cells * cells - 0.45) + 0.08 * fine, 0.0, 1.0);

  vec3 c0 = vec3(0.30, 0.025, 0.00);   // deep red
  vec3 c1 = vec3(0.82, 0.16, 0.005);   // dark orange
  vec3 c2 = vec3(1.00, 0.46, 0.025);   // orange
  vec3 c3 = vec3(1.00, 0.80, 0.14);    // bright yellow
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.35, heat));
  col = mix(col, c2, smoothstep(0.35, 0.60, heat));
  col = mix(col, c3, smoothstep(0.62, 0.92, heat));

  // White-gold eruptions where the loops leave the surface
  float flash = 0.0;
  for (int i = 0; i < ${BURST_COUNT}; i++) {
    float c = dot(n, uBursts[i].xyz);
    flash += uBursts[i].w * (exp((c - 1.0) * 520.0) + 0.22 * exp((c - 1.0) * 110.0));
  }
  flash *= 0.75 + 0.5 * cells;

  vec3 viewDir = normalize(-vViewPos);
  float mu = clamp(dot(normalize(vNormalV), viewDir), 0.0, 1.0);
  float limb = 0.55 + 0.45 * pow(mu, 0.6);
  col *= limb * 1.15;
  // Fresnel rim: incandescent #fff5cc at the limb so the edge melts into the glow
  float rim = pow(1.0 - mu, 2.2);
  col = mix(col, vec3(1.0, 0.913, 0.603) * 1.35, clamp(rim * 1.15, 0.0, 1.0));
  col += vec3(1.0, 0.85, 0.45) * flash * 1.8;

  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------- Halo: one wide camera-facing glow ----------
export const GLOW_VERT = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GLOW_FRAG = /* glsl */ `
uniform float uTime;
uniform float uR;       // Sun radius
uniform float uExtent;  // glow half-width in Sun radii
uniform vec3 uHot;
uniform vec3 uMid;
uniform vec3 uDeep;
varying vec2 vPos;
${NOISE_GLSL}
void main() {
  float r = length(vPos) / uR;
  float d = max(r - 1.0, 0.0);
  vec2 dir = vPos / max(length(vPos), 0.0001);
  float wisps = snoise(vec3(dir * 3.0, d * 0.7 - uTime * 0.07)) + 0.5 * snoise(vec3(dir * 8.0, d * 1.6 - uTime * 0.1));
  float fall = 0.75 * exp(-d * 2.4) + 0.3 * exp(-d * 0.65);
  float edge = 1.0 - smoothstep(0.45, 0.88, r / uExtent); // zero well inside the quad
  float a = fall * edge * (1.0 + 0.28 * wisps * smoothstep(0.0, 0.8, d));
  vec3 col = mix(uHot, uMid, smoothstep(0.0, 0.9, d));
  col = mix(col, uDeep, smoothstep(0.9, 3.5, d));
  gl_FragColor = vec4(col * 1.25, clamp(a, 0.0, 1.0));
}
`;

// ---------- Prominence loops (tube arcs that rise from the surface) ----------
export const FLARE_VERT = /* glsl */ `
uniform float uR;
uniform float uRise;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  float r = length(position);
  vec3 d = position / r;
  float base = uR * 0.985;
  float h = max(r - base, 0.0);
  vec3 p = d * (base + h * uRise);
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalMatrix * normal;
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const FLARE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFade;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.2);
  float flow = 0.65 + 0.35 * sin(vUv.x * 28.0 - uTime * 3.0 + sin(vUv.y * 12.566));
  vec3 col = mix(vec3(1.0, 0.58, 0.14), vec3(1.0, 0.94, 0.70), rim * flow);
  float a = rim * flow * uFade;
  gl_FragColor = vec4(col * 2.6, a);
}
`;

// ---------- Ejected plasma: GPU-animated particles ----------
export const EJECTA_VERT = /* glsl */ `
attribute vec4 aRand;
uniform float uTime;
uniform float uR;
uniform float uScale;
varying float vLife;
void main() {
  vec3 dir = normalize(position);
  float life = fract(uTime * (0.06 + 0.10 * aRand.y) + aRand.x);
  float up = life * (2.0 - life);
  vec3 tangent = normalize(cross(dir, vec3(0.0, 1.0, 0.0001)));
  float r = uR * 0.99 + uR * aRand.z * up;
  vec3 pos = dir * r + tangent * sin(life * 6.2831 + aRand.x * 20.0) * uR * 0.03 * up;
  vLife = life;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = aRand.w * uScale * (1.0 - 0.6 * life) / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}
`;

export const EJECTA_FRAG = /* glsl */ `
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.1, d);
  vec3 col = mix(vec3(1.0, 0.95, 0.72), vec3(1.0, 0.45, 0.06), vLife);
  float fade = smoothstep(0.0, 0.08, vLife) * (1.0 - vLife);
  gl_FragColor = vec4(col * 1.4, a * fade * 0.7);
}
`;

// ---------- Atmosphere shell for planets (lit side only) ----------
export const ATMO_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec3 vWorldPos;
varying vec3 vWorldN;
void main() {
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * mv;
}
`;

export const ATMO_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uPower;
uniform float uIntensity;
varying vec3 vN;
varying vec3 vV;
varying vec3 vWorldPos;
varying vec3 vWorldN;
void main() {
  float d = abs(dot(normalize(vN), normalize(vV)));
  float rim = pow(d, uPower);
  vec3 sunDir = normalize(-vWorldPos);
  float lit = smoothstep(-0.25, 0.55, dot(normalize(vWorldN), sunDir));
  float a = rim * lit * uIntensity;
  gl_FragColor = vec4(uColor * a, a);
}
`;
