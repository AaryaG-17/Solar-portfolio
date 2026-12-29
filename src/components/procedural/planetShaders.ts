import { NOISE_GLSL } from '../sun/shaders';

// Procedural planet maps, baked once on the GPU into equirectangular textures.
// uMode 0: colour (linear), 1: data (R = height, G = roughness), 2: cloud alpha.

export const BAKE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const COMMON = /* glsl */ `
uniform int uMode;
varying vec2 vUv;
${NOISE_GLSL}
const float PI = 3.14159265359;

// Matches the UV layout of THREE.SphereGeometry, so there are no seams or stretching.
vec3 dirFromUv(vec2 uv) {
  float theta = (1.0 - uv.y) * PI;
  float phi = uv.x * 2.0 * PI;
  return vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));
}
vec3 fromLatLon(float lat, float lon) {
  return vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
}
vec3 rgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }

vec3 warp3(vec3 p) {
  return vec3(fbm(p), fbm(p + 17.3), fbm(p + 41.9));
}
vec3 hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
// x = height (bowl and raised lip), y = lip brightness
vec2 craters(vec3 d, float freq, float density) {
  vec3 p = d * freq;
  vec3 i = floor(p);
  float h = 0.0;
  float lipSum = 0.0;
  for (int z = -1; z <= 1; z++)
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec3 c = i + vec3(float(x), float(y), float(z));
    if (hash3(c + 19.1).x > density) continue;
    vec3 centre = c + 0.15 + 0.7 * hash3(c);
    float radius = 0.15 + 0.45 * pow(hash3(c + 7.7).y, 2.0);
    float q = length(p - centre) / radius;
    if (q > 1.6) continue;
    float bowl = q < 1.0 ? q * q - 1.0 : 0.0;
    float lip = exp(-pow((q - 1.0) * 5.0, 2.0));
    h += bowl * 0.6 + lip * 0.3;
    lipSum += lip;
  }
  return vec2(h, lipSum);
}
// Elliptical coordinates around a point on the sphere (for storms and volcanoes)
vec2 localCoords(vec3 d, vec3 c) {
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), c));
  vec3 north = cross(c, east);
  if (dot(d, c) < 0.0) return vec2(10.0);
  return vec2(dot(d, east), dot(d, north));
}
`;

const wrap = (body: string) => /* glsl */ `
${COMMON}
void main() {
  vec3 d = dirFromUv(vUv);
  vec3 col = vec3(0.0);
  float height = 0.5;
  float rough = 1.0;
  float cloud = 0.0;
  ${body}
  if (uMode == 0) gl_FragColor = vec4(col, 1.0);
  else if (uMode == 1) gl_FragColor = vec4(height, rough, 0.0, 1.0);
  else gl_FragColor = vec4(vec3(cloud), 1.0);
}
`;

const mercury = wrap(/* glsl */ `
  vec3 q = d + 0.04 * warp3(d * 6.0);
  vec2 c1 = craters(q, 3.0, 0.55);
  vec2 c2 = craters(q, 7.0, 0.7);
  vec2 c3 = craters(q, 17.0, 0.8);
  vec2 c4 = craters(q, 40.0, 0.8);
  float terrain = fbm(d * 3.0);
  float scarp = smoothstep(0.0, 0.015, snoise(d * 2.3 + warp3(d * 2.0))) - 0.5;
  height = 0.5 + 0.20 * c1.x + 0.11 * c2.x + 0.05 * c3.x + 0.025 * c4.x + 0.08 * terrain + 0.025 * scarp;
  col = mix(rgb(70.0, 68.0, 66.0), rgb(152.0, 146.0, 138.0), clamp(0.5 + terrain + 0.3 * fbm(d * 14.0), 0.0, 1.0));
  col *= 1.0 + 0.30 * c1.x + 0.18 * c2.x;
  col += rgb(150.0, 146.0, 140.0) * (0.28 * c2.y + 0.18 * c3.y + 0.08 * c4.y);
  // bright ejecta rays around a few young craters
  for (int i = 0; i < 4; i++) {
    vec3 c = normalize(hash3(vec3(float(i) * 3.7 + 1.0)) - 0.5);
    float ang = acos(clamp(dot(d, c), -1.0, 1.0));
    vec2 lc = localCoords(d, c);
    vec2 az = normalize(lc + 1e-5);
    float ray = smoothstep(0.15, 0.75, snoise(vec3(az * 7.0, float(i) * 5.0)));
    float fade = exp(-ang * 3.2) * smoothstep(0.04, 0.09, ang);
    col += rgb(200.0, 198.0, 192.0) * (ray * fade * 0.55 + exp(-pow(ang / 0.05, 2.0)) * 0.6);
  }
`);

const venus = wrap(/* glsl */ `
  float lat = asin(clamp(d.y, -1.0, 1.0));
  float lon = atan(d.z, d.x);
  vec3 w = warp3(d * 2.2);
  float s = lon + abs(lat) * 3.0 + 0.25 * w.x;                 // chevron (sideways V) flow
  vec3 flow = vec3(cos(s) * 1.6, sin(s) * 1.6, lat * 5.0 + w.y);
  float streak = fbm(flow);
  float vee = sin((lon + abs(lat) * 2.6) * 3.0 + 1.2 * w.x) * smoothstep(1.0, 0.2, abs(lat));
  float band = 0.5 + 0.5 * sin(lat * 8.0 + 2.5 * w.z + 1.5 * streak);
  col = mix(rgb(214.0, 172.0, 98.0), rgb(240.0, 218.0, 146.0), band);
  col = mix(col, rgb(250.0, 240.0, 205.0), smoothstep(-0.05, 0.55, streak));
  col *= 0.94 + 0.12 * fbm(d * 5.0 + w);
  col *= 1.0 + 0.11 * vee;
`);

const earth = wrap(/* glsl */ `
  float lat = abs(d.y);
  vec3 w = warp3(d * 1.7);
  float cont = fbm(d * 1.15 + w * 0.6) + 0.15 * fbm(d * 4.5 + w) + 0.04 * fbm(d * 18.0);
  float land = smoothstep(0.075, 0.09, cont);
  float shore = smoothstep(-0.07, 0.08, cont);
  float ridge = 1.0 - abs(snoise(d * 7.0 + w * 2.0));
  float moist = fbm(d * 3.0 + 11.0);
  vec3 sea = mix(rgb(8.0, 34.0, 92.0), rgb(14.0, 68.0, 138.0), 0.5 + fbm(d * 4.0));
  sea = mix(sea, rgb(36.0, 158.0, 170.0), pow(shore, 3.0));
  vec3 ground = mix(rgb(30.0, 98.0, 46.0), rgb(72.0, 132.0, 56.0), 0.5 + fbm(d * 12.0));
  float dry = smoothstep(-0.05, 0.22, -moist) * smoothstep(0.62, 0.42, lat);
  ground = mix(ground, rgb(204.0, 168.0, 108.0), dry);
  ground = mix(ground, rgb(112.0, 82.0, 50.0), smoothstep(0.66, 0.95, ridge) * smoothstep(0.1, 0.3, cont + 0.1));
  ground = mix(ground, rgb(112.0, 110.0, 84.0), smoothstep(0.62, 0.8, lat));
  col = mix(sea, ground, land);
  float ice = smoothstep(0.86, 0.90, lat + 0.09 * fbm(d * 9.0));
  col = mix(col, rgb(238.0, 245.0, 250.0), ice);
  height = 0.5 + land * (0.05 + 0.18 * max(cont - 0.08, 0.0) + 0.12 * pow(ridge, 3.0));
  rough = mix(mix(0.28, 0.95, land), 0.6, ice);
  // clouds: spiral storms plus broad wind bands
  vec3 p = d;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    vec3 c = fromLatLon((i < 4 ? 1.0 : -1.0) * (0.35 + 0.5 * hash3(vec3(fi + 2.0)).x), fi * 2.4);
    float ang = acos(clamp(dot(d, c), -1.0, 1.0));
    float a = (i < 4 ? 1.0 : -1.0) * 2.8 * exp(-ang * ang / 0.04);
    p = p * cos(a) + cross(c, p) * sin(a) + c * dot(c, p) * (1.0 - cos(a));
  }
  vec3 cw = warp3(p * 3.0);
  float n = fbm(p * vec3(2.4, 5.0, 2.4) + cw * 1.3);
  float fine = fbm(p * 11.0 + cw);
  float bands = 0.12 * exp(-pow(d.y / 0.12, 2.0)) + 0.14 * exp(-pow((lat - 0.75) / 0.15, 2.0)) - 0.10 * exp(-pow((lat - 0.38) / 0.14, 2.0));
  cloud = smoothstep(0.12, 0.72, n + 0.4 * fine + bands);
`);

const mars = wrap(/* glsl */ `
  float lat = d.y;
  float lon = atan(d.z, d.x);
  vec3 w = warp3(d * 2.5);
  float base = fbm(d * 2.0 + w);
  col = mix(rgb(168.0, 74.0, 36.0), rgb(198.0, 104.0, 50.0), clamp(0.5 + base * 0.9, 0.0, 1.0));
  col = mix(col, rgb(190.0, 138.0, 70.0), smoothstep(0.05, 0.45, fbm(d * 3.0 + 9.0)));
  col = mix(col, rgb(92.0, 48.0, 34.0), smoothstep(0.05, 0.32, fbm(d * 1.6 + w * 1.4 + 23.0)));
  vec2 c1 = craters(d, 6.0, 0.4);
  vec2 c2 = craters(d, 18.0, 0.5);
  float valleys = pow(1.0 - abs(snoise(d * 6.0 + w * 3.0)), 8.0);
  height = 0.5 + 0.12 * base + 0.07 * c1.x + 0.03 * c2.x - 0.06 * valleys + 0.04 * fbm(d * 20.0);
  col *= 1.0 - 0.25 * valleys + 0.12 * c1.x;
  // shield volcanoes
  for (int i = 0; i < 4; i++) {
    vec3 c = i == 0 ? fromLatLon(0.32, 1.0) : i == 1 ? fromLatLon(0.02, 1.55) : i == 2 ? fromLatLon(-0.18, 1.75) : fromLatLon(0.2, 1.9);
    float size = i == 0 ? 0.27 : 0.16;
    float q = length(localCoords(d, c)) / size;
    float cone = max(1.0 - q, 0.0);
    float caldera = smoothstep(0.17, 0.10, q);
    height += 0.42 * cone - 0.18 * caldera;
    col *= 1.0 + 0.18 * snoise(vec3(normalize(localCoords(d, c) + 1e-5) * 14.0, float(i))) * cone;
    col = mix(col, rgb(82.0, 38.0, 28.0), smoothstep(1.05, 0.3, q) * 0.85);
    col = mix(col, rgb(40.0, 18.0, 14.0), caldera);
  }
  // great canyon system along the equator
  float line = -0.12 + 0.07 * fbm(d * 5.0) + 0.02 * snoise(d * 18.0);
  float span = smoothstep(-1.6, -1.2, lon) * smoothstep(0.9, 0.5, lon);
  float canyon = smoothstep(0.075, 0.012, abs(lat - line)) * span;
  float branches = smoothstep(0.16, 0.03, abs(lat - line)) * pow(1.0 - abs(snoise(d * 11.0 + w * 2.0)), 6.0) * span;
  canyon = max(canyon, branches * 0.8);
  height -= 0.22 * canyon;
  col = mix(col, rgb(62.0, 24.0, 16.0), canyon * 0.92);
  // polar caps
  float edge = 0.05 * fbm(d * 10.0);
  float cap = max(smoothstep(0.855, 0.875, lat + edge), smoothstep(0.90, 0.915, -lat + edge));
  col = mix(col, rgb(244.0, 242.0, 236.0), cap);
  height += 0.03 * cap;
`);

const jupiter = wrap(/* glsl */ `
  vec3 w = warp3(d * vec3(3.0, 8.0, 3.0));
  float y = d.y + 0.035 * w.x + 0.014 * fbm(d * vec3(10.0, 30.0, 10.0) + w * 2.0);
  float v = snoise(vec3(y * 7.5, 0.3, 0.7)) + 0.55 * snoise(vec3(y * 19.0, 4.1, 1.3)) + 0.2 * snoise(vec3(y * 47.0, 2.2, 8.0));
  col = mix(rgb(110.0, 68.0, 46.0), rgb(172.0, 94.0, 56.0), smoothstep(-0.8, -0.35, v));
  col = mix(col, rgb(208.0, 158.0, 98.0), smoothstep(-0.35, 0.05, v));
  col = mix(col, rgb(238.0, 224.0, 192.0), smoothstep(0.05, 0.55, v));
  float eddy = fbm(d * vec3(9.0, 22.0, 9.0) + w * 3.5);
  col *= 1.0 + 0.35 * eddy;
  col = mix(col, rgb(128.0, 102.0, 86.0), smoothstep(0.7, 0.95, abs(d.y)));
  // small white ovals
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    vec3 c = fromLatLon(i < 6 ? -0.58 : 0.30, fi * 1.37);
    vec2 lc = localCoords(d, c) / vec2(0.055, 0.032);
    float r = length(lc);
    col = mix(col, rgb(242.0, 236.0, 220.0), smoothstep(1.1, 0.7, r));
    col *= 1.0 - 0.25 * exp(-pow((r - 1.25) * 5.0, 2.0));
  }
  // Great Red Spot, southern hemisphere
  vec3 spot = fromLatLon(-0.38, 1.2);
  vec2 lc = localCoords(d, spot) / vec2(0.23, 0.13);
  float r = length(lc) + 0.06 * fbm(d * 12.0);
  float a = atan(lc.y, lc.x) + 5.0 * (1.0 - min(r, 1.0));
  float swirl = fbm(vec3(cos(a) * r * 2.5, sin(a) * r * 2.5, r * 6.0));
  vec3 grs = mix(rgb(150.0, 42.0, 28.0), rgb(214.0, 104.0, 56.0), clamp(0.45 + swirl * 1.8 + 0.3 * r, 0.0, 1.0));
  col = mix(col, rgb(236.0, 214.0, 180.0), exp(-pow((r - 1.22) * 5.0, 2.0)) * 0.8);
  col = mix(col, grs, smoothstep(1.12, 0.9, r));
`);

const saturn = wrap(/* glsl */ `
  float y = d.y + 0.006 * fbm(d * vec3(5.0, 14.0, 5.0));
  float v = snoise(vec3(y * 7.0, 1.7, 0.2)) + 0.45 * snoise(vec3(y * 18.0, 5.0, 2.0));
  col = mix(rgb(196.0, 152.0, 92.0), rgb(226.0, 196.0, 138.0), smoothstep(-0.7, 0.1, v));
  col = mix(col, rgb(238.0, 222.0, 168.0), smoothstep(0.1, 0.8, v));
  col *= 0.97 + 0.06 * fbm(d * vec3(4.0, 30.0, 4.0));
  col = mix(col, rgb(160.0, 140.0, 112.0), smoothstep(0.72, 0.98, abs(d.y)));
`);

const uranus = wrap(/* glsl */ `
  float v = snoise(vec3(d.y * 5.0, 0.5, 0.5));
  col = mix(rgb(142.0, 206.0, 212.0), rgb(172.0, 226.0, 224.0), 0.5 + 0.35 * v);
  col *= 0.99 + 0.02 * fbm(d * 3.0);
  float hood = smoothstep(0.45, 0.98, d.y);       // the pole that faces the Sun
  col = mix(col, rgb(228.0, 246.0, 250.0), hood * 0.85);
`);

const neptune = wrap(/* glsl */ `
  vec3 w = warp3(d * 2.4);
  float y = d.y + 0.04 * w.x;
  float v = snoise(vec3(y * 6.0, 2.0, 3.0));
  col = mix(rgb(24.0, 58.0, 160.0), rgb(42.0, 100.0, 214.0), 0.5 + 0.5 * v);
  col *= 0.95 + 0.12 * fbm(d * vec3(3.0, 9.0, 3.0) + w);
  float spotMask = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 c = i == 0 ? fromLatLon(-0.35, 1.3) : fromLatLon(-0.9, 3.9);
    vec2 size = i == 0 ? vec2(0.22, 0.11) : vec2(0.11, 0.07);
    float r = length(localCoords(d, c) / size) + 0.08 * fbm(d * 10.0);
    float m = smoothstep(1.15, 0.75, r);
    col = mix(col, rgb(12.0, 20.0, 82.0), m * 0.9);
    spotMask = max(spotMask, m);
  }
  float n = fbm(d * vec3(2.2, 17.0, 2.2) + w * 1.6);
  float zones = exp(-pow((d.y + 0.52) / 0.09, 2.0)) + exp(-pow((d.y - 0.42) / 0.10, 2.0)) + 0.5 * exp(-pow((d.y - 0.05) / 0.08, 2.0));
  float companion = exp(-pow(length(localCoords(d, fromLatLon(-0.48, 1.33)) / vec2(0.14, 0.028)), 2.0));
  cloud = clamp(smoothstep(0.02, 0.5, n + 0.2 * zones - 0.12) * min(zones, 1.0) + companion, 0.0, 1.0) * (1.0 - spotMask);
`);

export const PLANET_FRAGMENTS: Record<string, string> = {
  mercury, venus, earth, mars, jupiter, saturn, uranus, neptune,
};

// Deep-space backdrop: a tilted galactic band with dark dust lanes and faint nebulae.
export const SKY_FRAG = /* glsl */ `
${COMMON}
void main() {
  vec3 d = dirFromUv(vUv);
  vec3 n = normalize(vec3(0.35, 0.9, 0.25));
  vec3 w = warp3(d * 2.0);
  float h = dot(d, n) + 0.08 * w.x;
  float band = exp(-pow(h / 0.2, 2.0));
  float glow = band * (0.55 + 0.9 * fbm(d * 5.0 + w));
  float dust = smoothstep(-0.05, 0.3, fbm(d * 7.0 + w * 2.5)) * exp(-pow(h / 0.09, 2.0));
  vec3 col = rgb(2.0, 3.0, 10.0);
  col += rgb(70.0, 66.0, 92.0) * max(glow, 0.0) * 0.38;
  col *= 1.0 - 0.8 * dust;
  col += rgb(120.0, 46.0, 110.0) * pow(max(fbm(d * 2.3 + w), 0.0), 2.0) * 0.35;
  col += rgb(30.0, 86.0, 130.0) * pow(max(fbm(d * 2.8 + 31.0 + w), 0.0), 2.0) * 0.35;
  gl_FragColor = vec4(col, 1.0);
}
`;
