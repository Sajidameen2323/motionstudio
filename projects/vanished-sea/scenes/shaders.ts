/** The same for every surface: where a place is, how high the rock is, and the colour of the air. */
const COMMON = /* glsl */ `
precision highp float;
uniform sampler2D uMed, uGap, uMedLight, uGapLight, uFlow;
uniform vec4 uMedBox, uGapBox;   // west, north, east, south
uniform vec2 uMedSize, uGapSize;
uniform vec3 uEye, uSun;
uniform float uTime, uExag, uWest, uEast, uDoor, uFront, uFlood, uDusk, uStream;
const float COS = 0.7986;
const vec2 STRAIT = vec2(-5.6, 35.96);

vec2 placeOf(vec2 xz) { return vec2(STRAIT.x + xz.x / COS, STRAIT.y - xz.y); }
vec2 uvIn(vec4 box, vec2 p) { return vec2((p.x - box.x) / (box.z - box.x), (box.y - p.y) / (box.y - box.w)); }
float inside(vec4 box, vec2 p, float edge) {
  vec2 a = vec2(p.x - box.x, p.y - box.w), b = vec2(box.z - p.x, box.y - p.y);
  return smoothstep(0.0, edge, min(min(a.x, a.y), min(b.x, b.y)));
}
/** Whole numbers only: with fractions, neighbouring cells may round differently and leave a seam. */
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) / 4294967295.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return v;
}
/** Smooth between samples, so that close views show hills and not a grid. */
float smoothly(sampler2D map, vec2 uv, vec2 size) {
  vec2 p = uv * size - 0.5, f = fract(p); p -= f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (p - 0.5 + w1 / g0) / size, b = (p + 1.5 + w3 / g1) / size;
  return mix(mix(textureLod(map, vec2(b.x, b.y), 0.0).r, textureLod(map, vec2(a.x, b.y), 0.0).r, g0.x),
             mix(textureLod(map, vec2(b.x, a.y), 0.0).r, textureLod(map, vec2(a.x, a.y), 0.0).r, g0.x), g0.y);
}
/** The land bridge that closes the strait. It rises out of the sea and breaks in the middle. */
float bridge(vec2 p) {
  float bend = 0.035 * sin(p.y * 31.0) + 0.05 * (fbm(p * 22.0) - 0.5);
  float across = (p.x + 5.53 + bend) * COS / 0.062;
  float shape = exp(-across * across) * smoothstep(0.34, 0.12, abs(p.y - STRAIT.y));
  float crest = 180.0 + 330.0 * fbm(p * vec2(34.0, 48.0)) + 120.0 * noise(p * 190.0);
  return -1000.0 + shape * (1000.0 + crest);
}
float breach(vec2 p) { return smoothstep(0.16, 0.03, abs(p.y - 35.955 + 0.02 * sin(p.x * 60.0)) / max(uFlood, 0.001) ); }
float rock(vec2 p) {
  float far = smoothly(uMed, uvIn(uMedBox, p), uMedSize);
  float near = inside(uGapBox, p, 0.25);
  float h = near > 0.0 ? mix(far, smoothly(uGap, uvIn(uGapBox, p), uGapSize), near) : far;
  if (uDoor > 0.0 && abs(p.x - STRAIT.x) < 0.5 && abs(p.y - STRAIT.y) < 0.5) {
    float wall = mix(-1000.0, bridge(p), uDoor);
    wall = mix(wall, min(wall, -330.0), uFlood > 0.0 ? breach(p) : 0.0);
    float k = 60.0; h = max(h, wall) + k * exp(-abs(h - wall) / k) * 0.4;
  }
  return h;
}
vec3 light(vec2 p) {
  vec3 far = texture(uMedLight, uvIn(uMedBox, p)).rgb;
  float near = inside(uGapBox, p, 0.25);
  return near > 0.0 ? mix(far, texture(uGapLight, uvIn(uGapBox, p)).rgb, near) : far;
}
int basinOf(vec2 p) {
  ivec2 size = textureSize(uMedLight, 0);
  return int(texelFetch(uMedLight, clamp(ivec2(uvIn(uMedBox, p) * vec2(size)), ivec2(0), size - 1), 0).b * 5.1 + 0.5);
}
/** Height of the water, in metres. Very low where there is none. */
float waterAt(vec2 p) {
  int b = basinOf(p);
  if (b == 0) return -9000.0;
  if (b == 1 || b == 4) return p.x > -5.53 && b == 1 ? uWest : 0.0;
  return p.x < -5.53 ? 0.0 : b == 2 ? uWest : uEast;
}
/** How much white water there is, 0 to 1. flow is the distance along the way down, and to the side of it. */
float rushAt(vec2 p, vec2 flow) {
  float s = flow.x, side = flow.y;
  float width = (0.045 + 0.10 * smoothstep(0.35, 1.5, s) + 0.22 * smoothstep(1.2, 4.0, s)) * (0.75 + 0.6 * noise(vec2(s * 5.0, 2.0)));
  float body = smoothstep(1.05, 0.25, abs(side) / width + (fbm(vec2(s * 8.0 - uTime * 1.7, side * 24.0)) - 0.5) * 1.1);
  float reach = smoothstep(uFront, uFront - 0.35, s + (noise(vec2(side * 30.0, 3.0)) - 0.5) * 0.3) * smoothstep(0.26, 0.36, s);
  // In the standing water below it calms down again.
  return body * reach * uStream * (1.0 - smoothstep(1.9, 3.6, s));
}
/** The surface of the water: the level of the sea, or the flood running over the rock. */
float surfaceAt(vec2 p) {
  float level = waterAt(p);
  if (uStream < 0.8 || uFront < 0.31) return level;
  vec2 flow = texture(uFlow, uvIn(uMedBox, p)).rg;
  if (abs(flow.y) > 0.5 || flow.x > 4.0) return level;
  // In the breach the ocean bends down into the flood, without a step.
  if (p.x > -5.53 && p.x < -5.36) level = max(level, mix(0.0, rock(p) - 25.0, max(smoothstep(-5.53, -5.38, p.x), smoothstep(0.05, 0.10, abs(flow.y)))));
  if (flow.x < 0.2) return level;
  return max(level, rock(p) - 25.0 + 120.0 * smoothstep(0.0, 0.6, rushAt(p, flow)));
}
/** The planet falls away with distance. */
float drop(vec2 xz) { vec2 d = xz - uEye.xz; return -dot(d, d) / 150.0; }
vec3 skyAt(vec3 ray) {
  float up = max(ray.y, 0.0), toSun = max(dot(ray, uSun), 0.0);
  vec3 day = mix(vec3(0.42, 0.62, 0.78), vec3(0.015, 0.09, 0.26), pow(min(up * 2.2, 1.0), 0.5));
  vec3 dusk = mix(vec3(0.80, 0.42, 0.21), vec3(0.06, 0.07, 0.17), pow(min(up * 2.4, 1.0), 0.5));
  return mix(day, dusk, uDusk) + vec3(1.0, 0.75, 0.45) * (0.22 * pow(toSun, 12.0) + 0.5 * pow(toSun, 220.0));
}
vec3 airy(vec3 color, vec3 at) {
  vec3 to = at - uEye; float far = length(to);
  vec3 haze = skyAt(normalize(vec3(to.x, 0.02, to.z)));
  return mix(color, haze, (1.0 - exp(-pow(far / (19.0 + 3.4 * uEye.y), 2.2))) * 0.9);
}
vec3 film(vec3 c) {
  c *= 0.98; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
`;

const SURFACE = /* glsl */ `
uniform float uIsWater, uIsGap;
out vec2 vPlace; out vec3 vAt;
void main() {
  vec3 at = (modelMatrix * vec4(position, 1.0)).xyz;
  vPlace = placeOf(at.xz);
  at.y = (uIsWater > 0.5 ? surfaceAt(vPlace) : rock(vPlace)) * uExag / 111000.0 + drop(at.xz);
  vAt = at;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

const LAND = /* glsl */ `
uniform float uIsGap;
in vec2 vPlace; in vec3 vAt; out vec4 result;
void main() {
  vec2 p = vPlace;
  bool near = p.x > uGapBox.x + 0.02 && p.x < uGapBox.z - 0.02 && p.y < uGapBox.y - 0.02 && p.y > uGapBox.w + 0.02;
  if (uIsGap < 0.5 && near || uIsGap > 0.5 && !near) discard;
  float h = rock(p), far = distance(vAt, uEye);
  float e = max(near ? 0.0024 : 0.011, far * 0.0011);
  float k = uExag / 111000.0;
  vec3 n = normalize(vec3(-(rock(p + vec2(e / COS, 0)) - rock(p - vec2(e / COS, 0))) * k, 2.0 * e, (rock(p + vec2(0, e)) - rock(p - vec2(0, e))) * k));
  vec3 lit = light(p);
  float detail = 1.0 - smoothstep(0.6, 5.0, far);
  vec2 rough = vec2(fbm(p * 330.0) - fbm(p * 330.0 + 1.7), fbm(p * 330.0 + 9.1) - fbm(p * 330.0 + 12.3));
  n = normalize(n + vec3(rough.x, 0.0, rough.y) * 0.55 * detail);
  float steep = 1.0 - n.y, grain = fbm(p * 46.0), fine = fbm(p * 210.0);

  // Land: dry south, green north, bare rock and snow higher up.
  float dry = smoothstep(35.9, 33.0, p.y + (grain - 0.5) * 2.2 + (p.x < 0.0 ? h / 1500.0 : 0.0));
  vec3 green = mix(vec3(0.10, 0.135, 0.055), vec3(0.25, 0.22, 0.11), smoothstep(0.35, 0.7, grain + smoothstep(44.0, 36.0, p.y) * 0.25));
  vec3 sand = mix(vec3(0.52, 0.36, 0.20), vec3(0.64, 0.47, 0.28), grain);
  vec3 stone = mix(vec3(0.27, 0.225, 0.18), vec3(0.40, 0.35, 0.29), fine);
  vec3 c = mix(green, sand, dry);
  c = mix(c, stone, clamp(smoothstep(0.10, 0.42, steep) * 0.75 + smoothstep(900.0, 2200.0, h) * 0.7, 0.0, 1.0));
  c = mix(c, vec3(0.86, 0.89, 0.93), smoothstep(2150.0, 2700.0, h + (fine - 0.5) * 700.0 + (p.y - 43.0) * 130.0) * smoothstep(0.6, 0.25, steep));

  // Sea floor: pale mud, darker on the slopes, and salt where it is deep and flat.
  vec3 mud = mix(vec3(0.33, 0.255, 0.18), vec3(0.47, 0.38, 0.27), grain);
  mud = mix(mud, vec3(0.23, 0.17, 0.125), smoothstep(0.06, 0.34, steep));
  float salt = smoothstep(-900.0, -2300.0, h + (grain - 0.5) * 700.0) * smoothstep(0.3, 0.05, steep);
  mud = mix(mud, vec3(0.86, 0.80, 0.72) * (0.86 + 0.22 * fine), salt);
  c = mix(mud, c, smoothstep(-25.0, 15.0, h));
  float door = uDoor * smoothstep(0.3, 0.1, abs(p.y - STRAIT.y)) * smoothstep(0.13, 0.05, abs(p.x + 5.53));
  c = mix(c, mix(vec3(0.20, 0.155, 0.12), vec3(0.42, 0.34, 0.25), fine), door * 0.85);
  c *= 0.8 + 0.4 * fine;

  // Wet just above the water that is leaving.
  float level = waterAt(p);
  c *= 1.0 - 0.42 * smoothstep(140.0, 0.0, h - level) * step(level, h) * step(h, 5.0);

  float sun = max(dot(n, uSun), 0.0) * mix(lit.r, 1.0, door);
  vec3 warm = mix(vec3(3.1, 2.75, 2.25), vec3(3.5, 2.15, 1.2), uDusk), cool = mix(vec3(0.42, 0.55, 0.74), vec3(0.34, 0.36, 0.55), uDusk);
  vec3 color = c * (warm * sun + cool * (0.45 + 0.55 * n.y) * lit.g * lit.g + vec3(0.11, 0.08, 0.05));
  result = vec4(film(airy(color, vAt)), 1.0);
}`;

const WATER = /* glsl */ `
uniform float uIsGap;
in vec2 vPlace; in vec3 vAt; out vec4 result;
float swell(vec2 q, float far) {
  float t = uTime, v = 0.0, a = 1.0; vec2 d = vec2(0.8, 0.6);
  for (int i = 0; i < 5; i++) { v += a * (noise(q + d * t * 0.55) - 0.5); q = mat2(1.5, 1.1, -1.1, 1.5) * q + 3.1; d = vec2(-d.y, d.x) * 1.15; a *= 0.56; }
  return v;
}
void main() {
  vec2 p = vPlace; if (uIsGap < 0.5 && inside(vec4(-6.4, 37.4, -0.4, 34.9), p, 0.001) > 0.5) discard;
  float h = rock(p), level = surfaceAt(p), deep = level - h;
  vec4 flow = texture(uFlow, uvIn(uMedBox, p));
  float s = flow.r, side = flow.g;
  // White water: streaks stretched along the way down, carried by the current.
  float rush = uStream > 0.0 ? rushAt(p, flow.rg) : 0.0;
  if (deep < 0.0) discard;

  float far = distance(vAt, uEye);
  vec3 eye = normalize(uEye - vAt);
  float size = 60.0 / (0.6 + far * 0.35), e = 0.02;
  vec2 q = p * vec2(COS, 1.0) * size;
  float blurred = length(fwidth(q)), calm = 1.0 / (1.0 + blurred * blurred * 14.0);
  float a = swell(q, far); vec3 n = normalize(vec3(-(swell(q + vec2(e, 0), far) - a) / e * 0.035 * calm, 1.0, (swell(q + vec2(0, e), far) - a) / e * 0.035 * calm));
  float d = max(deep, 0.0);
  vec3 floorLight = mix(vec3(0.42, 0.38, 0.27), vec3(0.2), 0.2) * (0.35 + 0.8 * light(p).r);
  vec3 through = floorLight * exp(-d * vec3(0.030, 0.0085, 0.0060)) * 1.5;
  vec3 body3 = mix(vec3(0.010, 0.098, 0.130), vec3(0.006, 0.036, 0.085), smoothstep(40.0, 2200.0, d));
  vec3 color = through + body3 * (1.0 - exp(-d * 0.02)) * 1.5;
  float fresnel = 0.02 + 0.6 * pow(1.0 - max(dot(n, eye), 0.0), 5.0);
  vec3 mirror = reflect(-eye, n);
  color = mix(color, skyAt(normalize(vec3(mirror.x, abs(mirror.y) + 0.05, mirror.z))), fresnel);
  color += vec3(1.0, 0.82, 0.55) * pow(max(dot(mirror, uSun), 0.0), 260.0) * 1.6;
  // Surf along every shore.
  float surf = smoothstep(26.0 + far * 9.0, 0.0, deep) * (0.35 + 0.65 * noise(p * 260.0 + uTime * 0.4));
  color = mix(color, vec3(0.80, 0.86, 0.86), surf * 0.42);
  float everyday = 1.0 - smoothstep(0.6, 0.8, uStream);
  float strand = fbm(vec2(s * 26.0 - uTime * 5.5, side * 190.0)), clump = fbm(vec2(s * 7.0 - uTime * 2.6, side * 50.0));
  float white = rush * smoothstep(0.42, 0.74, strand * 0.62 + clump * 0.6);
  vec3 foam = mix(vec3(0.33, 0.50, 0.52), vec3(1.25, 1.22, 1.15), smoothstep(0.15, 0.8, white));
  float thread = smoothstep(0.50, 0.66, fbm(vec2(s * 5.0 - uTime * 1.5, side * 85.0)));
  color = mix(mix(color, foam, clamp(rush * 0.35 + white * 0.95, 0.0, 1.0)), color + vec3(0.30, 0.48, 0.48) * thread * rush * 1.7 + vec3(0.01, 0.07, 0.08) * rush, everyday);
  result = vec4(film(airy(color, vAt)), 1.0);
}`;

const SKY = /* glsl */ `
in vec3 vAt; out vec4 result;
void main() {
  vec3 ray = normalize(vAt - uEye);
  vec3 c = skyAt(ray);
  float cloud = smoothstep(0.52, 0.85, fbm(vec2(ray.z * 5.0 + ray.x * 3.0 + uTime * 0.01, ray.y * 34.0))) * smoothstep(0.0, 0.05, ray.y) * smoothstep(0.3, 0.06, ray.y);
  result = vec4(film(mix(c, vec3(1.0, 0.9, 0.8), cloud * 0.35)), 1.0);
}`;

const SKY_PLACE = /* glsl */ `
out vec3 vAt;
void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;

/** A band of light that lies on the rock: the rivers. */
const RIBBON_PLACE = /* glsl */ `
in vec2 band; out vec2 vBand; out vec3 vAt;
void main() {
  vec3 at = position; at.y = max(rock(placeOf(at.xz)), 0.0) * uExag / 111000.0 + drop(at.xz) + 0.035;
  vBand = band; vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const RIBBON = /* glsl */ `
uniform float uGrown;
in vec2 vBand; in vec3 vAt; out vec4 result;
void main() {
  float core = exp(-vBand.y * vBand.y * 7.0), pulse = 0.65 + 0.35 * sin(vBand.x * 26.0 - uTime * 9.0);
  result = vec4(mix(vec3(0.25, 0.75, 1.0), vec3(0.92, 1.0, 1.0), core * pulse), core * smoothstep(uGrown, uGrown - 0.12, vBand.x) * 0.95);
}`;

/** Water that the sun lifts off the sea. */
const VAPOUR_PLACE = /* glsl */ `
uniform float uAmount; in float seed; out float vFade;
void main() {
  float life = fract(uTime * 0.23 + seed); vec2 p = placeOf(position.xz);
  vec3 at = position; at.x += 0.12 * sin(life * 5.0 + seed * 40.0); at.y = drop(at.xz) + life * (0.7 + 0.5 * fract(seed * 7.0));
  vFade = sin(life * 3.1416) * uAmount * (rock(p) < -60.0 && basinOf(p) > 1 && basinOf(p) < 4 ? 1.0 : 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_PointSize = 2600.0 / gl_Position.w * (0.6 + life);
}`;
const VAPOUR = /* glsl */ `
in float vFade; out vec4 result;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; result = vec4(vec3(1.0, 0.97, 0.9), vFade * 0.085 * pow(max(1.0 - d, 0.0), 1.5)); }`;

/** A cliff of salt, three kilometres high. One unit is a kilometre. */
const SALT_PLACE = /* glsl */ `
out vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;
const SALT = /* glsl */ `
uniform float uGround;
in vec3 vAt; out vec4 result;
float face(vec2 p) {
  float y = p.y + 0.10 * (fbm(p * vec2(0.5, 1.2)) - 0.5);
  float steps = fbm(vec2(y * 9.0, 3.0)) * 0.6 + noise(vec2(y * 46.0, 1.0)) * 0.25;
  float cut = pow(abs(fbm(vec2(p.x * 2.1, y * 0.35)) - 0.5) * 2.0, 0.7);
  return steps * 0.07 + cut * 0.05 + fbm(p * vec2(26.0, 9.0)) * 0.022 + fbm(p * 70.0) * 0.006 + fbm(p * vec2(5.0, 2.0)) * 0.05;
}
void main() {
  vec3 c, n;
  if (uGround > 0.5) {
    vec2 q = vAt.xz; float cracks = smoothstep(0.02, 0.0, abs(noise(q * 14.0) - 0.5)) * 0.5 + smoothstep(0.03, 0.0, abs(noise(q * 37.0 + 4.0) - 0.5)) * 0.35;
    float near = 1.0 - smoothstep(1.0, 5.0, distance(vAt, uEye));
    n = normalize(vec3(fbm(q * 9.0) - 0.48, 2.6, fbm(q * 9.0 + 5.0) - 0.48));
    c = vec3(0.80, 0.74, 0.66) * (0.82 + 0.3 * fbm(q * 5.0)) * (1.0 - cracks * near * 0.55);
    c *= mix(0.45, 1.0, smoothstep(0.0, 0.55, vAt.z));
  } else {
    vec2 p = vAt.xy; float e = 0.006, h = face(p);
    n = normalize(vec3(-(face(p + vec2(e, 0)) - h) / e, -(face(p + vec2(0, e)) - h) / e * 0.6, 1.1));
    float y = p.y + 0.10 * (fbm(p * vec2(0.5, 1.2)) - 0.5), layer = noise(vec2(y * 23.0, 8.0));
    c = mix(vec3(0.90, 0.85, 0.79), vec3(0.70, 0.53, 0.42), smoothstep(0.62, 0.8, layer));
    c = mix(c, vec3(0.45, 0.37, 0.33), smoothstep(0.80, 0.95, noise(vec2(y * 61.0, 2.0))) * 0.7);
    c *= 0.72 + 0.5 * smoothstep(0.03, 0.13, h);
    c *= 0.72 + 0.5 * fbm(p * vec2(30.0, 75.0));
  }
  vec3 sun = normalize(vec3(0.75, 0.42, 0.5));
  vec3 color = c * (vec3(1.55, 1.08, 0.70) * max(dot(n, sun), 0.0) + vec3(0.30, 0.25, 0.26));
  color = mix(color, vec3(0.78, 0.47, 0.27), 1.0 - exp(-pow(distance(vAt, uEye) / 17.0, 2.0)));
  result = vec4(film(color), 1.0);
}`;

/** The Eiffel Tower as open ironwork. vAt is in kilometres from the middle of its foot. */
const TOWER_PLACE = /* glsl */ `
out vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const TOWER = /* glsl */ `
in vec3 vAt; out vec4 result;
void main() {
  float y = vAt.y, w = 0.0605 * exp(-y * 8.6) + 0.002, u = vAt.x / w, row = log(w) * 5.5;
  float leg = y < 0.115 ? abs(abs(u) - 0.72) / 0.28 : abs(u);
  float brace = min(abs(fract(row + u * 1.4) - 0.5), abs(fract(row - u * 1.4) - 0.5));
  bool deck = y > 0.054 && y < 0.067 || y > 0.113 && y < 0.123 || y > 0.272;
  if (!deck && leg < 0.74 && brace > 0.13) discard;
  result = vec4(0.075, 0.05, 0.045, 1.0);
}`;

export const shaders = {
  tower: { vertexShader: COMMON + TOWER_PLACE, fragmentShader: COMMON + TOWER },
  ribbon: { vertexShader: COMMON + RIBBON_PLACE, fragmentShader: COMMON + RIBBON },
  vapour: { vertexShader: COMMON + VAPOUR_PLACE, fragmentShader: COMMON + VAPOUR },
  salt: { vertexShader: COMMON + SALT_PLACE, fragmentShader: COMMON + SALT },
  land: { vertexShader: COMMON + SURFACE, fragmentShader: COMMON + LAND },
  water: { vertexShader: COMMON + SURFACE, fragmentShader: COMMON + WATER },
  sky: { vertexShader: COMMON + SKY_PLACE, fragmentShader: COMMON + SKY },
};
