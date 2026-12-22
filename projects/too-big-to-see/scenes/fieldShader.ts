/**
 * The ripple field, drawn ray by ray. Metres; x is east, y is north, z is up, and 0, 0, 0 is the trough where the camera lands.
 * Everything finer than a pixel is left out, so that nothing flickers on the way down.
 */
export const VERTEX = /* glsl */ `
out vec2 vClip;
void main() { vClip = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = /* glsl */ `
precision highp float;
uniform sampler2D uHeights, uLight;
uniform vec3 uEye, uRight, uUp, uAhead, uSun;
uniform vec2 uFrame, uFoot, uTan, uShellAt;     // size in pixels; the foot in the map; tangent of half the view
uniform float uCell, uSize, uHigher, uGround, uTime, uWet, uGrass, uLamps, uLevel, uLens, uDust, uGrain, uFlood, uSheet, uReached, uShell;
uniform vec4 uTruck;                  // place, and direction
uniform vec2 uPath[33];

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) / 4294967295.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 uvAt(vec2 p) { return (vec2(uFoot.x + p.x / uCell, uFoot.y - p.y / uCell) + 0.5) / uSize; }
float coarse(vec2 p) { return (texture(uHeights, uvAt(p)).r * 0.01 - uGround) * uHigher; }
/** Smooth between samples: hills, not a grid. */
float land(vec2 p) {
  vec2 s = uvAt(p) * uSize - 0.5, f = fract(s); s -= f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (s - 0.5 + w1 / g0) / uSize, b = (s + 1.5 + w3 / g1) / uSize;
  float v = mix(mix(texture(uHeights, b).r, texture(uHeights, vec2(a.x, b.y)).r, g0.x), mix(texture(uHeights, vec2(b.x, a.y)).r, texture(uHeights, a).r, g0.x), g0.y);
  return (v * 0.01 - uGround) * uHigher;
}
/** How much of a detail of this size is left when a pixel covers foot metres. */
float seen(float size, float foot) { return 1.0 - smoothstep(0.22, 0.6, foot / size); }
/** Tussocks and stones. */
float rough(vec2 p, float foot) {
  float v = 0.0;
  float k = seen(7.0, foot); if (k > 0.0) v += k * 0.34 * (noise(p / 7.0) - 0.5);
  k = seen(2.1, foot); if (k > 0.0) v += k * 0.17 * (noise(p / 2.1 + 7.0) - 0.5);
  k = seen(0.7, foot); if (k > 0.0) v += k * 0.09 * (noise(p / 0.7 + 3.0) - 0.5);
  k = seen(0.22, foot); if (k > 0.0) v += k * 0.03 * (noise(p / 0.22 + 5.0) - 0.5);
  return v;
}
/** The murk of the deep lake, seen along a ray. */
vec3 murkAt(vec3 ray) {
  vec3 murk = mix(vec3(0.001, 0.009, 0.009), vec3(0.014, 0.085, 0.068), smoothstep(-0.35, 0.8, ray.z));
  float slant = atan(ray.x, -ray.y) + 0.35 * ray.z;
  float rays = noise(vec2(slant * 9.0 + uTime * 0.10, uTime * 0.25)) * 0.65 + noise(vec2(slant * 23.0 - uTime * 0.13, 3.0 + uTime * 0.3)) * 0.35;
  murk += vec3(0.03, 0.12, 0.092) * smoothstep(0.35, 0.95, rays) * smoothstep(-0.15, 0.75, ray.z);
  return murk + vec3(0.05, 0.12, 0.09) * pow(max(dot(ray, normalize(vec3(uSun.xy, 0.9))), 0.0), 5.0);
}
/** Where the waterline runs over the lens. */
float lineAt(float x) { return uLens + 0.020 * sin(x * 2.3 + uTime * 2.1) + 0.012 * sin(x * 5.1 - uTime * 3.4) + 0.006 * sin(x * 11.0 + uTime * 5.0); }
float depthAt(float w) { return log2(1.0 + max(w, 0.0)) / 13.0; }
#ifdef PICTURE
/** The print: darker edges, the curve of film, and grain. */
vec4 print(vec3 color, vec2 clip) {
  color *= 1.0 - 0.30 * smoothstep(0.55, 1.45, length(clip * vec2(0.85, 0.95)));
  color = max(color, 0.0) * 1.05; color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  return vec4(color + (hash(gl_FragCoord.xy + floor(uTime * 30.0) * vec2(131.0, 71.0)) - 0.5) * uGrain, 1.0);
}
#endif
`;

export const FRAGMENT = `#define PICTURE\n${COMMON}${/* glsl */ `
in vec2 vClip; out vec4 result;
vec3 skyAt(vec3 ray) {
  float up = max(ray.z, 0.0), near = max(dot(ray, uSun), 0.0);
  float v = mix(0.60, 0.10, pow(min(up * 1.35, 1.0), 0.62));
  vec2 q = ray.xy / (up + 0.16);
  float veil = noise(q * vec2(1.1, 3.4) + uTime * 0.006) * 0.55 + noise(q * vec2(2.6, 8.0) + 4.0) * 0.3 + noise(q * vec2(6.0, 19.0)) * 0.15;
  v += smoothstep(0.40, 0.85, veil) * 0.26 * smoothstep(0.0, 0.2, up);
  v += 0.28 * pow(near, 7.0) + 0.5 * pow(near, 90.0);
  return vec3(v);
}
/** Distance along the ray to the land, or -1. */
float hit(vec3 from, vec3 ray, float start, int steps, float reach) {
  float t = start;
  float top = 95.0;
  if (from.z > top && ray.z < 0.0) t = max(t, (top - from.z) / ray.z);
  float last = t;
  for (int i = 0; i < steps; i++) {
    vec3 p = from + ray * t;
    float gap = p.z - coarse(p.xy);
    if (gap < 0.0008 * t + 0.004) {
      float a = last, b = t;
      for (int j = 0; j < 7; j++) { float m = (a + b) * 0.5; vec3 q = from + ray * m; if (q.z < land(q.xy)) b = m; else a = m; }
      return b;
    }
    last = t; t += max(gap * 0.62, 0.012 + t * 0.0012 + max(t - 160.0, 0.0) * 0.011);
    if (t > reach || p.z > top && ray.z > 0.0) return -1.0;
  }
  return ray.z < -0.02 ? t : -1.0;
}
/** How freely a mirrored ray gets past the hills: 1 the sky, 0 the hill, soft in between. */
float freeSky(vec3 from, vec3 ray) {
  float t = 0.6, open = 1.0;
  for (int i = 0; i < 40; i++) {
    vec3 p = from + ray * t; float gap = p.z - coarse(p.xy);
    open = min(open, 0.5 + gap / (0.055 * t)); if (open <= 0.0) return 0.0;
    t += clamp(gap * 0.6, 0.25 + t * 0.03, 14.0); if (t > 420.0) break;
  }
  return smoothstep(0.0, 1.0, open);
}
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
/** A pickup. x is forward, y to its left, z up. The second value says what it is made of: 0 paint, 1 glass, 2 tyre, 3 dark trim, 4 lamp, 5 tail lamp. */
vec2 truck(vec3 p) {
  float side = abs(p.y);
  float lower = box(p - vec3(0.0, 0.0, 0.90), vec3(2.78, 0.96, 0.37), 0.10);
  lower = max(lower, p.z - 1.18 - 0.03 * (2.8 - p.x) * step(0.9, p.x));
  float slope = 0.42 * (p.z - 1.1);
  float cab = box(p - vec3(0.02, 0.0, 1.46), vec3(1.12, 0.86 - 0.14 * (p.z - 1.1), 0.44), 0.13);
  cab = max(cab, dot(p - vec3(1.12, 0.0, 1.14), normalize(vec3(1.0, 0.0, 0.85))));
  float bed = box(p - vec3(-1.95, 0.0, 1.22), vec3(0.78, 0.82, 0.30), 0.03);
  lower = max(lower, -bed);
  vec3 w = vec3(abs(p.x + 0.02) - 1.72, side - 0.82, p.z - 0.41);
  float arch = max(length(w.xz) - 0.50, -w.y - 0.32);
  lower = max(lower, -arch);
  float tyre = max(length(w.xz) - 0.405, abs(w.y) - 0.13);
  float under = box(p - vec3(0.0, 0.0, 0.56), vec3(2.5, 0.72, 0.12), 0.02);
  float body = min(lower, cab);
  vec2 r = vec2(body, 0.0);
  if (cab < lower && p.z > 1.24 && p.z < 1.72) {
    float pillar = min(abs(p.x - 0.12), min(abs(p.x + 1.0), 9.0));
    if (side > 0.70 ? pillar > 0.055 && p.x < 1.0 : true) r.y = 1.0;
  }
  if (p.x > 2.62 && p.z > 0.80 && p.z < 1.0) r.y = side > 0.60 ? 4.0 : 3.0;
  if (p.x < -2.68 && side > 0.78 && p.z > 0.8) r.y = 5.0;
  if (p.z < 0.66) r.y = max(r.y, 3.0);
  if (tyre < r.x) r = vec2(tyre, length(w.xz) < 0.25 && length(w.xz) > 0.07 ? 6.0 : 2.0);
  if (under < r.x) r = vec2(under, 3.0);
  return r;
}
vec3 toTruck(vec3 p, float ground) { vec2 d = p.xy - uTruck.xy; return vec3(dot(d, uTruck.zw), dot(d, vec2(-uTruck.w, uTruck.z)), p.z - ground); }
/** The way the truck takes: how far to the side of it, and how far along. */
vec2 way(vec2 p) {
  float best = 1e6, along = 0.0, run = 0.0;
  for (int i = 0; i < 32; i++) {
    vec2 a = uPath[i], v = uPath[i + 1] - a; float L = length(v), k = clamp(dot(p - a, v) / (L * L), 0.0, 1.0), d = distance(p, a + v * k);
    if (d < best) { best = d; along = run + k * L; } run += L;
  }
  return vec2(best, along);
}
/** Light from the headlamps on the ground. */
float beam(vec3 p, float ground) {
  if (uLamps <= 0.0) return 0.0;
  vec3 q = toTruck(p, ground); q.x -= 2.7; if (q.x < 0.0) return 0.0;
  float wide = q.y / (0.9 + q.x * 0.30);
  return uLamps * exp(-wide * wide * 1.6) * smoothstep(0.0, 5.0, q.x) * exp(-q.x / 17.0);
}
/** The land, lit. Everything is grey: an old photograph. */
float shade(vec2 p, vec3 at, vec3 ray, float t, float foot) {
  float e = max(0.5 * foot, 0.05);
  float wide = max(e, 1.2);
  float dx = (land(p + vec2(wide, 0)) - land(p - vec2(wide, 0))) / (2.0 * wide), dy = (land(p + vec2(0, wide)) - land(p - vec2(0, wide))) / (2.0 * wide);
  float r0 = rough(p, foot), rx = (rough(p + vec2(e, 0), foot) - r0) / e, ry = (rough(p + vec2(0, e), foot) - r0) / e;
  float bump = mix(mix(0.55, 0.9, uGrass), 0.6, uWet);
  vec3 smoothN = normalize(vec3(-dx, -dy, 1.0));
  vec3 n = normalize(vec3(-dx - rx * bump, -dy - ry * bump, 1.0));
  vec2 baked = texture(uLight, uvAt(p)).rg;
  float trough = 1.0 - smoothstep(0.80, 0.985, baked.g);
  // Grass and gravel seen from high up are the grains of the sand.
  float fine = 0.0;
  float k = seen(3.4, foot * 0.55); fine += k * (noise(p / 3.4) - 0.5) * 0.9;
  k = seen(1.5, foot * 0.55); fine += k * (noise(p / 1.5 + 11.0) - 0.5) * 0.8;
  k = seen(26.0, foot); fine += k * (noise(p / 26.0) - 0.5) * 0.7;
  k = seen(0.3, foot); fine += k * (noise(p / 0.3) - 0.5) * 0.5;
  float albedo = 0.36 * (1.0 + mix(mix(0.30, 0.50, uGrass), 0.26, uWet) * fine);
  float tuft = seen(0.9, foot) * (1.0 - uWet) * mix(0.55, 1.0, uGrass); albedo *= 1.0 + tuft * (1.5 * noise(p * vec2(1.3, 0.9)) * noise(p * vec2(4.1, 2.3) + 5.0) - 0.42);
  float stone = seen(1.4, foot * 0.35) * smoothstep(0.955, 0.985, hash(floor(p / 2.6))) * smoothstep(0.42, 0.2, length(fract(p / 2.6) - 0.5));
  albedo *= mix(1.0, mix(0.55, 1.5, hash(floor(p / 2.6) + 9.0)), stone * uWet);
  albedo *= 1.0 - uWet * (0.42 + 0.30 * trough);
  albedo *= 1.0 - 0.45 * uGrass;
  vec2 w = way(p);
  float track = smoothstep(0.42, 0.18, abs(w.x - 0.82)) * seen(0.8, foot);
  albedo *= 1.0 + 0.45 * track;
  float direct = max(dot(n, uSun), 0.0) * baked.r;
  // Shadow of the truck: from the open sky, soft and right below it.
  vec3 q = toTruck(at, at.z);
  float under = 1.25 * smoothstep(1.5, 0.6, length(max(abs(q.xy) - vec2(2.2, 0.45), 0.0)));
  float lit = albedo * (direct * 2.05 + 0.30 * baked.g * baked.g * (0.45 + 0.55 * n.z) * (1.0 - 0.8 * under));
  // The wet shine: the bright sky near the sun, mirrored in slopes that face it.
  vec3 mirror = reflect(ray, normalize(mix(smoothN, n, 0.55)));
  float gloss = pow(max(dot(normalize(vec3(mirror.xy, max(mirror.z, 0.0))), normalize(uSun + vec3(0, 0, 0.35))), 0.0), 9.0);
  float glint = seen(1.1, foot * 0.4) * smoothstep(0.90, 1.0, hash(floor(p / 1.1) + 3.0));
  lit += uWet * gloss * (0.62 + 0.8 * glint * smoothstep(0.93, 1.0, uWet)) * (0.10 + 0.90 * baked.r);
  lit += albedo * beam(at, at.z) * 2.6 * (0.6 + 0.8 * noise(p / 0.8));
  // Dust behind the truck, on the way down.
  if (uDust > 0.0) {
    float tail = -q.x - 2.0; float d = w.x / (1.3 + tail * 0.05);
    if (tail > 0.0 && tail < 120.0) lit += uDust * 0.22 * exp(-d * d) * exp(-tail / 34.0) * (0.45 + noise(vec2(w.y * 0.22, w.x * 0.4) ));
  }
  return lit;
}
/** The same ripples as wet sand on a beach, a hand wide. Only what the sheet of water has touched. */
float front(float x, float level) { return level + 0.10 * (noise(vec2(x * 1.6 + 4.0, 1.0)) - 0.5) + 0.05 * (noise(vec2(x * 5.0, 7.0 + uTime * 0.5)) - 0.5) + 0.05 * x; }
vec3 beach(vec3 color, vec2 clip) {
  float x = clip.x * uFrame.x / uFrame.y;
  float touched = smoothstep(0.0, 0.03, front(x, uReached) - clip.y), under = front(x, uSheet) - clip.y;
  float v = dot(color, vec3(0.333));
  vec2 g = gl_FragCoord.xy; float grain = noise(g / 2.2) * 0.5 + noise(g / 4.7 + 9.0) * 0.5;
  // Evening light: warm where the sun reaches, violet in the hollows.
  vec3 sand = mix(vec3(0.075, 0.050, 0.062), vec3(0.95, 0.56, 0.27), smoothstep(0.01, 0.62, v)) * (0.80 + 0.40 * grain);
  sand += vec3(0.9, 0.62, 0.36) * smoothstep(0.93, 1.0, hash(floor(g / 3.0))) * smoothstep(0.18, 0.5, v) * 0.35;
  // A shell, where the truck was.
  vec2 s = (vec2(x, clip.y) - uShellAt) / 0.040; s = mat2(0.80, 0.60, -0.60, 0.80) * s;
  float r = length(s * vec2(1.0, 1.08)), turn = atan(s.x, s.y + 0.75), reach = length(s + vec2(0.0, 0.75)) / ((1.62 + 0.045 * cos(turn * 26.0)) * (1.0 - 0.36 * pow(abs(turn) / 1.25, 3.0)));
  float shell = smoothstep(1.0, 0.94, reach) * smoothstep(0.98, 0.92, abs(turn) / 1.25);
  float shadow = smoothstep(1.7, 0.5, length((s - vec2(0.35, -0.42)) * vec2(0.9, 1.2)));
  sand *= 1.0 - 0.62 * shadow * uShell;
  float rib = 0.5 + 0.5 * cos(turn * 26.0), ring = 0.5 + 0.5 * sin(reach * 17.0);
  vec3 pearl = mix(vec3(0.55, 0.30, 0.20), vec3(1.0, 0.82, 0.64), 0.35 + 0.5 * rib) * (0.62 + 0.45 * smoothstep(1.0, -0.6, s.x + s.y * -0.6)) * (0.88 + 0.16 * ring);
  sand = mix(sand, pearl, shell * uShell);
  vec3 c = mix(color, sand, touched);
  if (under > 0.0) {
    // Clear water a finger deep: threads of light, a mirror of the evening sky, and lace at its edge.
    vec2 q = vec2(x, clip.y) * 5.0 + vec2(0.0, -uSheet * 1.5);
    vec2 bent = q + 0.8 * vec2(noise(q * 1.3 + uTime * 0.5), noise(q * 1.3 + 9.0 - uTime * 0.4));
    float n1 = noise(bent * vec2(3.6, 5.2) + uTime * 0.6), n2 = noise(bent * vec2(6.1, 8.3) - uTime * 0.8);
    float thread = pow(1.0 - abs(n1 - 0.5) * 1.6, 7.0) * pow(1.0 - abs(n2 - 0.5) * 1.3, 4.0), thick = smoothstep(0.0, 0.5, under);
    float sheen = smoothstep(0.55, 0.9, noise(bent * vec2(0.9, 3.4) + vec2(0.0, uTime * 0.3)));
    c = c * mix(vec3(0.88, 0.92, 0.92), vec3(0.70, 0.72, 0.82), thick) * (1.0 + 0.55 * (thread - 0.25) * thick) + vec3(0.16, 0.115, 0.095) * sheen * thick * 0.55;
    float lace = noise(q * vec2(7.0, 9.0)) * 0.6 + noise(q * 19.0 + 3.0) * 0.4;
    float foam = smoothstep(0.055, 0.0, under - 0.010) + smoothstep(0.42, 0.60, lace) * smoothstep(0.24, 0.02, under) * 0.8;
    c = mix(c, vec3(0.93, 0.90, 0.85), clamp(foam, 0.0, 1.0) * 0.86);
  } else c *= 1.0 - 0.30 * smoothstep(-0.03, 0.0, under) * touched;
  return c;
}
vec3 look(vec3 from, vec3 ray, float pixel, float level, bool deep, out float away) {
  float t = hit(from, ray, 0.05, 230, 5200.0);
  float reach = t < 0.0 ? 1e5 : t;
  float v;
  if (t < 0.0) v = skyAt(ray).r;
  else {
    vec3 at = from + ray * t; float foot = pixel * t / max(0.3, sqrt(max(-ray.z, 0.0)));
    v = shade(at.xy, at, ray, t, foot);
    v = mix(v, 0.62, (1.0 - exp(-t / 5200.0)) * (1.0 - uWet));
  }
  // The truck, seen as an open shutter sees it.
  float ground = coarse(uTruck.xy), travel = 0.16;
  vec3 middle = vec3(uTruck.xy, ground + 1.0), to = from - middle; float b = dot(to, ray), c = dot(to, to) - 11.8, disc = b * b - c;
  if (disc > 0.0) {
    float s0 = max(-b - sqrt(disc), 0.0), end = -b + sqrt(disc), slack = max(0.004, pixel * s0 * 0.5);
    int shots = pixel * s0 < 0.03 ? 7 : 1; float cover = 0.0, total = 0.0, found = reach;
    for (int k = 0; k < shots; k++) {
      vec3 shift = vec3(uTruck.zw * travel * (shots == 1 ? 0.0 : (float(k) + hash(gl_FragCoord.xy + float(k) * 17.0)) / float(shots) - 0.5), 0.0);
      float s = s0; vec2 m = vec2(1.0);
      for (int i = 0; i < 44 && s < end; i++) { m = truck(toTruck(from + ray * s - shift, ground)); if (m.x < slack) break; s += m.x * 0.92; }
      if (m.x > slack * 1.6 || s > reach + 1.5) continue;
      vec3 p = from + ray * s, q = toTruck(p - shift, ground); vec2 h = vec2(max(0.006, slack * 0.5), 0.0);
      vec3 n = normalize(vec3(truck(q + h.xyy).x - truck(q - h.xyy).x, truck(q + h.yxy).x - truck(q - h.yxy).x, truck(q + h.yyx).x - truck(q - h.yyx).x));
      vec3 world = vec3(n.x * uTruck.zw + n.y * vec2(-uTruck.w, uTruck.z), n.z);
      vec3 mirror = reflect(ray, world); float shine = pow(1.0 - max(dot(-ray, world), 0.0), 4.0);
      float sheen = mirror.z > 0.0 ? skyAt(mirror).r : 0.05;
      // Its side is turned away from the sun: soft light from the sky, darker towards the ground.
      float low = smoothstep(0.35, 1.5, q.z);
      float paint = 0.40 * (0.035 + 0.75 * mix(1.0, 2.3, smoothstep(0.02, 0.4, uWet)) * pow(max(world.z, 0.0), 1.5) + 0.24 * low * low) + (0.03 + 0.45 * shine) * sheen;
      float seam = min(abs(q.x - 0.12), min(abs(q.x + 0.98), abs(q.x - 1.02)));
      if (abs(q.y) > 0.8 && q.z > 0.62) paint *= mix(0.45, 1.0, smoothstep(0.008, 0.02, seam)) * mix(0.72, 1.0, smoothstep(0.0, 0.03, abs(q.z - 0.93)));
      if (m.y > 0.5) paint = 0.008 + (0.06 + 0.6 * shine) * sheen + 0.05 * smoothstep(1.35, 1.7, q.z);
      if (m.y > 1.5) paint = 0.012 + 0.02 * low;
      if (m.y > 2.5) paint = 0.022;
      if (m.y > 3.5) paint = mix(0.4, 2.6, uLamps);
      if (m.y > 4.5) paint = 0.22;
      if (m.y > 5.5) paint = 0.055;
      total += mix(paint, 0.95, 0.45 * smoothstep(0.8, 1.0, uWet) * step(m.y, 0.5)); cover += 1.0; found = min(found, s);
    }
    if (cover > 0.0) { v = (total + v * (float(shots) - cover)) / float(shots); if (cover > float(shots) * 0.5) reach = found; }
  }
  vec3 color = vec3(v);
  // Muddy water running over the ripples, seen from above. It thins, clears, and is gone.
  if (uFlood > -90.0 && t > 0.0) {
    vec2 at = (from + ray * t).xy; float bed = coarse(at);
    vec2 swirl = vec2(noise(at / 95.0 + vec2(0.0, uTime * 1.6)), noise(at / 70.0 + 20.0 + vec2(0.0, uTime * 2.0))) - 0.5;
    vec2 flow = vec2(at.x + 46.0 * swirl.x + 1.6 * bed, at.y + 70.0 * swirl.y + uTime * 330.0);
    float a = noise(flow / vec2(40.0, 170.0)), b = noise(flow / vec2(14.0, 74.0) + 9.0), c = noise(flow / vec2(5.0, 26.0) + 31.0);
    float boil = noise((at + vec2(0.0, uTime * 130.0)) / 46.0 + 3.0 * a);
    float deep_ = uFlood - bed + (a - 0.5) * 9.0 + (b - 0.5) * 3.0;
    float over = clamp((coarse(at + vec2(0.0, 16.0)) - coarse(at - vec2(0.0, 16.0))) * 0.16, -0.6, 1.0);   // the water breaks where it falls off a ripple
    float mud = 1.0 - exp(-max(deep_, 0.0) * 0.16), any = smoothstep(0.0, 0.8, deep_);
    float froth = smoothstep(0.72, 1.10, 0.42 * a + 0.36 * b + 0.16 * c + 0.28 * boil + 0.30 * over + 0.10 * exp(-abs(deep_ - 1.0) * 0.7));
    vec3 brown = (1.0 - 0.45 * over) * mix(vec3(0.030, 0.025, 0.019), vec3(0.165, 0.135, 0.098), 0.45 * a + 0.30 * b + 0.25 * boil) * (0.72 + 0.45 * b * c + 0.18 * c);
    color = mix(color, color * vec3(0.45, 0.66, 0.60) + vec3(0.0, 0.012, 0.012), any);
    color = mix(color, brown, mud); color = mix(color, vec3(0.50, 0.49, 0.45), froth * any * 0.62 * (0.35 + 0.9 * noise((at + vec2(0.0, uTime * 190.0)) / 5.5 + 4.0 * a)));
    // Ice on its way past, for scale.
    vec2 cell = vec2(at.x / 105.0, (at.y + uTime * 330.0) / 190.0) + 0.5, id = floor(cell); vec2 o = (fract(cell) - 0.5 - vec2(hash(id + 1.0) - 0.5, hash(id + 2.0) - 0.5) * 0.5) * vec2(105.0, 190.0);
    float r = hash(id + 60.0), big = 4.0 + 13.0 * r * r, d = 0.0, wake = step(0.35, r) * smoothstep(big * 1.2, 0.0, abs(o.x)) * pow(smoothstep(big * 7.0, 0.0, o.y), 2.0) * step(0.0, o.y);
    for (int j = 0; j < 5; j++) { float k = 1.2566 * float(j) + 0.9 * hash(id + float(j) * 3.0); d = max(d, dot(o, vec2(cos(k), sin(k))) * (1.0 + 0.6 * hash(id + float(j) * 5.0 + 9.0))); }
    float there = step(0.35, r) * smoothstep(3.0, 9.0, deep_);
    color = mix(color, vec3(0.60, 0.59, 0.55), wake * there * (0.35 + 0.5 * b)); color *= 1.0 - 0.6 * there * smoothstep(big * 1.7, big * 0.8, d);
    color = mix(color, vec3(0.62, 0.73, 0.79) * (o.x + 0.5 * o.y > 0.0 ? 0.42 : 1.0) * (0.85 + 0.3 * c), there * smoothstep(big, big - 0.9, d));
  }
  // Water on its way up. It brings the colour.
  if (!deep && level > -5.0 && ray.z < 0.0) {
    float s = (level - from.z) / ray.z; vec3 at = from + ray * s;
    float lap = 0.025 * (noise(at.xy * 1.3 + uTime * 0.5) - 0.5);
    float depth = level + lap - coarse(at.xy) - rough(at.xy, pixel * s) * 0.8;
    if (s > 0.0 && s < reach && depth > 0.0) {
      vec2 g = vec2(0.0); float a = 1.0, f = 3.4; vec2 q = at.xy;
      for (int i = 0; i < 4; i++) {
        float k = seen(1.0 / f, pixel * s * 2.0 / max(-ray.z, 0.08)); vec2 o = vec2(uTime * 0.9, -uTime * 0.6) * (1.0 + float(i) * 0.4);
        float n0 = noise(q * f + o); g += k * a * vec2(noise(q * f + o + vec2(0.1, 0)) - n0, noise(q * f + o + vec2(0, 0.1)) - n0); f *= 2.1; a *= 0.75; q = q.yx * vec2(1, -1);
      }
      vec3 n = normalize(vec3(-g * 0.20, 1.0)); vec3 mirror = reflect(ray, n); mirror.z = abs(mirror.z) + 0.004;
      mirror = normalize(mirror);
      vec3 seenUp = mix(vec3(0.052, 0.066, 0.061), skyAt(mirror) * vec3(0.62, 0.78, 0.76), freeSky(at + vec3(0, 0, 0.05), mirror));
      float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(-ray, n), 0.0), 4.0);
      float path = depth / max(-ray.z, 0.12);
      vec3 body = color * 0.55 * exp(-path * vec3(2.4, 1.15, 1.4)) + vec3(0.004, 0.040, 0.033) * (1.0 - exp(-path * 1.2));
      vec3 w = mix(body, seenUp, fresnel);
      w = mix(w, vec3(0.62, 0.72, 0.70), smoothstep(0.035, 0.0, depth) * 0.5);
      color = w; reach = s;
    }
  }
  if (deep) {
    float far = min(reach, 60.0);
    vec3 murk = murkAt(ray);
    color = mix(color * vec3(0.26, 0.74, 0.62), murk, 1.0 - exp(-far * 0.17));
  }
  away = reach;
  return color;
}
void main() {
  vec2 clip = vClip; float pixel = 2.0 * uTan.y / uFrame.y;
  bool deep = false; float edge = 1e3;
  if (uLens > -1.5) {
    edge = clip.y - lineAt(clip.x); deep = edge < 0.0;
    if (deep) clip += 0.010 * vec2(sin(clip.y * 9.0 + uTime * 2.6), cos(clip.x * 8.0 + uTime * 2.2)) * smoothstep(0.0, -0.3, edge) - vec2(clip.x, clip.y) * 0.06;
    // The bulge of water along the glass bends what is behind it.
    else clip.y -= 0.10 * exp(-edge * 34.0);
  }
  vec3 color = vec3(0.0); float nearest = 1e6;
  for (int i = 0; i < SAMPLES; i++) {
    vec2 o = SAMPLES == 1 ? vec2(0.0) : (vec2(float(i) + 0.5, fract(float(i) * 0.618 + 0.3)) / vec2(float(SAMPLES), 1.0) - 0.5) * 2.0 / uFrame;
    vec2 at = (clip + o) * uTan;
    vec3 ray = normalize(uAhead + uRight * at.x + uUp * at.y);
    float away; color += look(uEye, ray, pixel, uLevel, deep, away); nearest = min(nearest, away * dot(ray, uAhead));
  }
  color /= float(SAMPLES);
  if (abs(edge) < 0.2) {
    float rim = exp(-abs(edge - 0.004) * 260.0), dark = exp(-abs(edge + 0.014) * 90.0);
    color = mix(color, vec3(0.004, 0.03, 0.03), dark * 0.75); color += vec3(0.42, 0.55, 0.52) * rim;
  }
  // Glow of the lamps.
  float ground = coarse(uTruck.xy);
  vec3 lamp = vec3(uTruck.xy + uTruck.zw * 2.8, ground + 0.9) - uEye; float far = dot(lamp, uAhead);
  if (uLamps > 0.0 && far > 0.5) {
    vec2 s = (vClip - vec2(dot(lamp, uRight), dot(lamp, uUp)) / far / uTan) * vec2(uFrame.x / uFrame.y, 1.0);
    float away = length(s) * 960.0, near = smoothstep(60.0, 400.0, far);
    color += uLamps * near * (1.6 * exp(-away * away / 26.0) + 0.34 * exp(-away / 13.0));
  }
  if (uReached > -2.0) color = beach(color, vClip);
  result = print(color, vClip); gl_FragDepth = depthAt(nearest);
}`}`;

/** Grass, blade by blade: a thin strip that bends. The place, the lean and the size of each one come from the scene. */
export const GRASS_VERTEX = `${COMMON}${/* glsl */ `
in vec4 root;   // place, height, lean in the direction of turn
in vec3 nature; // turn, tone, width
out vec3 vPlace; out vec2 vClip; out float vUp, vTone, vWay;
void main() {
  float s = position.y, high = root.z * uGrass;
  vec2 lean = vec2(cos(nature.x), sin(nature.x)) * root.w;
  float gust = noise(root.xy * 0.18 + vec2(uTime * 0.9, uTime * 0.25)) - 0.35, shiver = sin(uTime * (3.0 + 2.0 * nature.y) + root.x * 5.0 + root.y * 3.0) * 0.03;
  lean += vec2(-0.55, 0.12) * gust * 0.55 + shiver;
  float base = land(root.xy);
  vec3 at = vec3(root.xy + lean * high * s * s, base - 0.03 + high * s * (1.0 - 0.28 * dot(lean, lean) * s));
  vec3 to = at - uEye; float w = dot(to, uAhead);
  // Never thinner than about a pixel, or it would flicker.
  float half_ = max(nature.z * 0.5, w * uTan.y / uFrame.y * 0.62) * (1.0 - 0.92 * pow(s, 1.8));
  if (nature.y > 0.90 && s > 0.7) half_ = max(nature.z * 1.1, half_) * sin((s - 0.66) * 9.2);
  at += uRight * position.x * half_; to = at - uEye; w = dot(to, uAhead);
  vPlace = at; vUp = s; vTone = nature.y; vWay = w;
  vClip = vec2(dot(to, uRight) / uTan.x, dot(to, uUp) / uTan.y) / max(w, 0.001);
  gl_Position = vec4(dot(to, uRight) / uTan.x, dot(to, uUp) / uTan.y, 0.0, w);
  if (dot(vec3(root.xy, base) - uEye, uAhead) < 1.5) gl_Position = vec4(3.0, 3.0, 0.0, 1.0);
}`}`;
export const GRASS_FRAGMENT = `#define PICTURE\n${COMMON}${/* glsl */ `
in vec3 vPlace; in vec2 vClip; in float vUp, vTone, vWay; out vec4 result;
void main() {
  bool deep = uLens > -1.5 && vClip.y < lineAt(vClip.x);
  if (!deep && vPlace.z < uLevel) discard;
  vec2 baked = texture(uLight, uvAt(vPlace.xy)).rg;
  // The light comes from behind: the feet are dark, the tips glow.
  float tone = mix(0.007, 0.17, pow(vUp, 1.7)) * (0.35 + 1.25 * vTone) * (0.55 + 0.45 * baked.g) + 0.34 * baked.r * pow(vUp, 1.7) * (0.15 + 1.2 * vTone);
  vec2 q = vec2(dot(vPlace.xy - uTruck.xy, uTruck.zw), dot(vPlace.xy - uTruck.xy, vec2(-uTruck.w, uTruck.z)));
  if (q.x > 2.7) { float wide = q.y / (0.9 + (q.x - 2.7) * 0.30); tone += uLamps * 0.75 * vUp * exp(-wide * wide * 1.6) * exp(-(q.x - 2.7) / 17.0); }
  vec3 color = vec3(tone);
  if (deep) { vec3 ray = normalize(vPlace - uEye); color = mix(color * vec3(0.26, 0.74, 0.62), murkAt(ray), 1.0 - exp(-vWay * 0.17)); }
  result = print(color, vClip); gl_FragDepth = depthAt(vWay);
}`}`;
