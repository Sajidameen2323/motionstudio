/**
 * A valley closed by a glacier. Metres: x to the right, y ahead, z up. The ice front stands around y = 0, the viewer in front of it.
 * uBreak below 0: a lake in front of whole ice. From 0 on: seen from below the dam, seconds since it gave way.
 */
const SHARED = /* glsl */ `
uniform float uBreak;
#ifdef BROKEN
uniform float uCrack;
#endif
const vec3 SUN = vec3(-0.80, -0.34, 0.40);
float ridge(vec2 p) { return abs(2.0 * noise(p) - 1.0); }
float gapAt(float z) { return uBreak < 0.0 ? 0.0 : (6.0 + 74.0 * smoothstep(0.0, 1.0, uBreak)) * step(0.001, uBreak) * (0.62 + 0.38 * smoothstep(0.0, 130.0, z)); }
float seam(float z) { return 6.0 + 9.0 * sin(z * 0.045 + 1.0) + 7.0 * (noise(vec2(z * 0.09, 3.0)) - 0.5); }
float topAt(vec2 p) {
  float towers = 1.0 - abs(2.0 * noise(vec2(p.x / 19.0, p.y / 34.0) + 5.0) - 1.0);
  return uHigh * (0.80 + 0.13 * noise(vec2(p.x / 95.0, 2.0)) + 0.17 * towers * noise(vec2(p.x / 47.0, p.y / 60.0)) + 0.05 * noise(p / 6.0)) + 0.10 * max(p.y, 0.0);
}
float wallAt(vec2 q) {  // how far the front leans out, from x and z
  float bays = noise(vec2(q.x / 62.0, q.y / 190.0) + 2.0), slabs = noise(vec2(q.x / 17.0 + 0.35 * noise(q / 30.0), q.y / 210.0) + 9.0);
  float cut = 1.0 - abs(2.0 * noise(vec2(q.x / 12.0 + 1.3 * noise(q / 24.0), q.y / 420.0) + 21.0) - 1.0);
  return 30.0 * bays + 15.0 * floor(slabs * 4.0) / 4.0 + 5.0 * slabs - 11.0 * pow(cut, 6.0) * smoothstep(0.30, 0.62, noise(q / vec2(23.0, 60.0) + 40.0)) + 7.0 * ridge(vec2(q.x / 9.0 + q.y / 31.0, q.y / 24.0)) + 3.4 * ridge(vec2(q.x / 4.2 - q.y / 17.0, q.y / 9.0) + 5.0) + 1.5 * ridge(q / vec2(2.0, 3.1)) + 0.5 * noise(q / 0.8);
}
float mountain(vec2 p) {
  float side = p.x < 0.0 ? 1.0 : 0.0; float reach = abs(p.x + 24.0 * noise(vec2(p.y / 160.0, side))) - uWide;
  float rock = 0.95 * reach + 95.0 * (fbm(p / 175.0 + side * 9.0) - 0.5) * smoothstep(-20.0, 130.0, reach);
  return reach < -45.0 ? -40.0 : rock + 13.0 * abs(2.0 * noise(p / 30.0) - 1.0) * smoothstep(-10.0, 50.0, reach);
}
/** Distance to the nearest thing, roughly, and what it is: 1 ice, 2 rock. */
vec2 world(vec3 p) {
  float ice = max(-wallAt(p.xz) - p.y + (uBreak < 0.0 ? 0.10 : 0.05) * p.z, (p.z - topAt(p.xy)) * 0.62) * 0.62;
#ifdef BROKEN
  ice = max(ice, gapAt(p.z) - abs(p.x - seam(p.z)) - 3.0 * noise(vec2(p.z / 7.0, p.y / 9.0)));
#endif
  float rock = (p.z - mountain(p.xy)) * 0.60;
#ifdef BROKEN
  rock = min(rock, (p.z + 3.0 - 7.0 * noise(p.xy / 14.0)) * 0.7);
#endif
  return ice < rock ? vec2(ice, 1.0) : vec2(rock, 2.0);
}
vec3 skyAt(vec3 ray) {
  float up = max(ray.z, 0.0);
  vec3 c = mix(vec3(0.36, 0.44, 0.49), vec3(0.050, 0.105, 0.170), pow(min(up * 1.5, 1.0), 0.6));
  vec2 q = ray.xy / (up + 0.18);
  c = mix(c, vec3(0.44, 0.50, 0.53), smoothstep(0.42, 0.74, fbm(q * vec2(0.9, 2.2) + 3.0)) * 0.6 * smoothstep(0.02, 0.25, up));
  return c + vec3(0.40, 0.36, 0.28) * pow(max(dot(ray, normalize(SUN)), 0.0), 12.0);
}
vec3 mist(vec3 c, float t) { return mix(c, vec3(0.27, 0.35, 0.40), (1.0 - exp(-t / uMist))); }
vec3 paint(vec3 p, vec3 ray, float t, float kind, float pixel) {
  float e = max(0.12, pixel * t);
  vec3 n = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec3 k = vec3(i == 0 || i == 3 ? 1.0 : -1.0, i == 1 || i == 3 ? 1.0 : -1.0, i == 2 || i == 3 ? 1.0 : -1.0); n += k * world(p + k * e * 0.6).x; }
  n = normalize(n);
  vec3 sun = normalize(SUN); float light = max(dot(n, sun), 0.0);
  // Shadow, a few steps towards the sun.
  float open = 1.0; float s = 2.0; for (int i = 0; i < 14; i++) { float d = world(p + n * e * 2.0 + sun * s).x; open = min(open, 0.5 + 5.0 * d / s); if (open < 0.02) break; s += clamp(d, 1.6, 26.0); } open = clamp(open, 0.0, 1.0);
  vec3 c;
  if (kind < 1.5) {
    float near = 0.0; for (int i = 0; i < 4; i++) near += (i == 0 ? -3.0 : 1.0) * wallAt(p.xz + (i == 1 ? vec2(6.0, 0.0) : i == 2 ? vec2(-6.0, 0.0) : i == 3 ? vec2(0.0, 7.0) : vec2(0.0)));
    float hollow = smoothstep(-2.0, 17.0, near), edge = smoothstep(0.0, -11.0, near);
    float old = fbm(vec2(p.x / 90.0, p.z / 7.0 + 0.7 * noise(p.xz / 40.0)));
    vec3 deep = vec3(0.008, 0.085, 0.140), pale = vec3(0.27, 0.45, 0.53), white = vec3(0.74, 0.81, 0.84);
    c = mix(pale, white, smoothstep(0.25, 0.8, n.z) * 0.9 + 0.55 * edge);
    c = mix(c, deep, clamp(hollow * 0.92 + 0.35 * smoothstep(0.52, 0.66, old), 0.0, 0.96));
    c *= 1.0 - 0.45 * smoothstep(0.60, 0.72, noise(vec2(p.x / 120.0 + p.z / 60.0, p.z / 5.0)));
    if (uBreak >= 0.0) c = mix(c, vec3(0.03, 0.20, 0.30), smoothstep(6.0, 0.0, abs(abs(p.x - seam(p.z)) - gapAt(p.z)) - 2.0) * 0.7);
#ifdef BROKEN
    // The cracks run first: out from the seam, dark, with the light of the lake behind the widest ones.
    { vec2 q = p.xz; vec2 bend = 9.0 * vec2(noise(q / 13.0), noise(q / 13.0 + 5.0)); float away = length((q - vec2(seam(q.y), 52.0)) * vec2(1.0, 0.75));
      float ran = smoothstep(0.0, 14.0, 230.0 * uCrack - away + 40.0 * (noise(q / 17.0) - 0.5)), l0 = abs(q.x - seam(q.y) - 2.5 * (noise(vec2(q.y / 4.0, 1.0)) - 0.5));
      // Straight edges that meet at corners, as in broken glass.
      vec2 g = (q + 0.35 * bend) / vec2(24.0, 33.0), at = floor(g); float d1 = 9.0, d2 = 9.0;
      for (int j = 0; j < 9; j++) { vec2 cell = at + vec2(float(j % 3) - 1.0, float(j / 3) - 1.0); vec2 to = cell + vec2(hash(cell + 200.0), hash(cell + 310.0)) - g; float d = length(to); if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d); }
      float wide = 0.35 + 2.0 * uCrack * pow(noise(at / 1.7 + 0.37 * g), 1.5) * (0.35 + 1.1 * smoothstep(150.0, 10.0, away)); wide *= step(0.24, noise(g * 0.62 + 40.0)); float line = (d2 - d1) * 26.0 / max(wide, 0.01);
      c = mix(c, vec3(0.92, 1.05, 1.10), ran * smoothstep(3.6, 1.4, line) * 0.6); c = mix(c, vec3(0.002, 0.018, 0.032), ran * smoothstep(1.7, 0.7, line));
      float main_ = smoothstep(5.0 * uCrack + 0.6, 0.3, l0) * smoothstep(0.0, 10.0, 260.0 * uCrack - q.y); c = mix(c, vec3(0.002, 0.012, 0.022), main_);
    }
#endif
    // Light goes into ice and comes out blue.
    return c * (vec3(1.0, 0.93, 0.82) * 1.25 * light * open + vec3(0.17, 0.26, 0.33) * (0.42 + 0.58 * n.z) * (1.0 - 0.55 * hollow) + vec3(0.0, 0.040, 0.062) * (1.0 - light));
  }
  float snow = smoothstep(0.58, 0.72, n.z + 0.22 * (noise(p.xy / 14.0) - 0.5)) * smoothstep(20.0, 70.0, p.z);
  c = mix(vec3(0.026, 0.030, 0.033) * (0.6 + 1.1 * fbm(p.xz / 9.0 + p.y / 11.0)), vec3(0.66, 0.74, 0.80), snow * 0.9);
  if (uBreak >= 0.0) c *= 0.8;
  return c * (vec3(1.0, 0.90, 0.78) * 1.5 * light * open + vec3(0.30, 0.40, 0.48) * (0.5 + 0.5 * n.z));
}
vec3 landAt(vec3 from, vec3 ray, float reach, int steps, float pixel, out float t) {
  t = 0.5; float last = 0.0; vec2 m = vec2(1.0, 0.0);
  for (int i = 0; i < steps; i++) { m = world(from + ray * t); if (m.x < 0.0008 * t + 0.02 || t > reach) break; last = t; t += max(m.x, 0.05 + 0.0015 * t); }
  if (t > reach || m.x > 1.5 + 0.01 * t) { t = 1e5; return skyAt(ray); }
  return mist(paint(from + ray * t, ray, t, m.y, pixel), t);
}
`;

export const LAKE = `${SHARED}${/* glsl */ `
void main() {
  vec2 clip = vClip; float pixel = 2.0 * uTan.y / uFrame.y;
  vec3 ray = rayAt(clip); vec3 color; float t;
// The lens comes up out of the lake: the line of the water sinks past it.
  float x = clip.x, line = uLens + 0.020 * sin(x * 2.3 + uTime * 2.1) + 0.012 * sin(x * 5.1 - uTime * 3.4) + 0.006 * sin(x * 11.0 + uTime * 5.0), edge = clip.y - line;
  float sea = ray.z < 0.0 ? -uEye.z / ray.z : 1e6;
  if (edge > 0.0) {
    float film = uDrops * 0.05; ray = rayAt(clip - vec2(0.0, uLens > -1.4 ? 0.10 * exp(-edge * 30.0) : 0.0) + film * (vec2(noise(vec2(clip.x * 9.0, clip.y * 1.6 + uTime * 2.4)), noise(vec2(clip.x * 7.0 + 5.0, clip.y * 2.2 + uTime * 2.4))) - 0.5));
    vec3 from = uEye, way = ray, tint = vec3(1.0), add = vec3(0.0); float reach = min(sea, 2600.0), blur = pixel; bool mirror = false;
    for (int pass = 0; pass < 2; pass++) {
      color = landAt(from, way, reach, mirror ? 44 : 130, blur, t);
      if (mirror || sea >= 2600.0 || t < 9e4) break;
      vec3 at = uEye + ray * sea; vec2 g = vec2(0.0); float a = 1.0, f = 0.10; vec2 q = at.xy;
      for (int i = 0; i < 5; i++) {
        float k = 1.0 - smoothstep(0.15, 0.6, pixel * sea * f * 2.0 / max(-ray.z, 0.05)); vec2 o = vec2(uTime * 0.9, -uTime * 0.7) * (1.0 + 0.5 * float(i));
        float n0 = noise(q * f + o); g += k * a * vec2(noise(q * f + o + vec2(0.1, 0)) - n0, noise(q * f + o + vec2(0, 0.1)) - n0); f *= 2.3; a *= 0.8; q = q.yx * vec2(1, -1);
      }
      vec3 n = normalize(vec3(-g * 0.42, 1.0)); way = reflect(ray, n); way.z = abs(way.z) + 0.01; way = normalize(way);
      float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(-ray, n), 0.0), 4.0);
      tint = vec3(0.72, 0.90, 0.88) * fresnel; add = (vec3(0.004, 0.052, 0.050) + vec3(0.0, 0.05, 0.042) * smoothstep(60.0, 0.0, sea)) * (1.0 - fresnel);
      from = at + vec3(0, 0, 0.3); reach = 900.0; blur = pixel * 3.0; mirror = true;
    }
    if (mirror) color = mist(color * tint + add, sea * 0.8);
  } else {
    vec3 murk = mix(vec3(0.001, 0.009, 0.009), vec3(0.014, 0.085, 0.068), smoothstep(-0.35, 0.8, ray.z));
    float slant = clip.x * 0.4 + 0.35 * ray.z, rays = noise(vec2(slant * 9.0 + uTime * 0.10, uTime * 0.25)) * 0.65 + noise(vec2(slant * 23.0 - uTime * 0.13, 3.0 + uTime * 0.3)) * 0.35;
    color = murk + vec3(0.03, 0.12, 0.092) * smoothstep(0.35, 0.95, rays) * smoothstep(-0.15, 0.55, ray.z) + vec3(0.02, 0.08, 0.06) * smoothstep(-0.5, 0.0, edge);
  }
  if (abs(edge) < 0.2 && uLens > -1.3) {
    color = mix(color, vec3(0.004, 0.03, 0.03), exp(-abs(edge + 0.014) * 90.0) * 0.75); color += vec3(0.42, 0.55, 0.52) * exp(-abs(edge - 0.004) * 260.0);
  }
      // The last water runs off the glass.
    if (uDrops > 0.0 && edge > 0.0) color *= 1.0 - 0.25 * uDrops * smoothstep(0.45, 0.7, noise(vec2(clip.x * 7.0, clip.y * 1.2 + uTime * 2.2)));
result = print(color, vClip);
}
`}`;

export const BREAK = `#define BROKEN
${SHARED}${/* glsl */ `
/** The flood that comes through the gap: a wall of white water, brown below. */
float surge(vec2 p) {
  float run = 345.0 * pow(max(uBreak - 0.03, 0.0), 1.25);            // how far it has come towards us
  float out_ = -p.y, wide = 26.0 + 66.0 * smoothstep(0.0, 1.1, uBreak) + 0.55 * max(out_, 0.0);
  float across = abs(p.x - 8.0) / wide;
  float high = (82.0 * smoothstep(0.0, 0.5, uBreak) * exp(-max(out_, 0.0) / 420.0) + 16.0) * (1.0 - smoothstep(0.45, 1.12, across));
  float nose = smoothstep(run, run - 90.0 - 20.0 * noise(vec2(p.x / 20.0, 4.0)), out_ + 26.0 * noise(vec2(p.x / 15.0, uBreak * 3.0)));
  return high * nose - 6.0 * (1.0 - nose);
}
/** Water and ice, ground to powder: how thick it is at p. */
float spray(vec3 p, bool fine) {
  float flood = surge(p.xy); if (p.z > flood * 1.25 + 62.0 || flood < 0.5) return 0.0;
  vec3 q = p + vec3(0.0, uBreak * 190.0, -uBreak * 55.0);
  float big = fbm3(q / vec3(40.0, 46.0, 36.0)), rough = fine ? fbm3(q / vec3(8.0, 9.0, 11.0) + 2.0 * big) : 0.5;
  return clamp((flood * 1.15 + 120.0 * (big - 0.47) + 56.0 * (rough - 0.5) - p.z) / 20.0, 0.0, 1.0) * smoothstep(0.5, 14.0, flood);
}
/** Splinters of ice, from the size of a hand to the size of a house. Returns distance, and leaves the normal. */
float shards(vec3 from, vec3 ray, inout vec3 normal, out float tone) {
  float best = 1e5; tone = 1.0;
  for (int i = 0; i < 44; i++) {
    float k = float(i), a = hash(vec2(k, 1.0)), b = hash(vec2(k, 2.0)), c = hash(vec2(k, 3.0)), d = hash(vec2(k, 4.0));
    float t = max(uBreak - 0.02 - 0.45 * d * d, 0.0); if (t <= 0.0) continue;
    vec3 v = vec3((a - 0.5) * 190.0, -60.0 - 190.0 * b, 14.0 + 74.0 * c);
    vec3 at = vec3(seam(90.0 * c) + (a - 0.5) * 60.0, -8.0, 14.0 + 112.0 * c) + v * t - vec3(0.0, 0.0, 46.0 * t * t);
    float size = 0.9 + 13.0 * pow(d, 5.0) + 2.6 * a * a;
    vec3 to = at - from; float along = dot(to, ray); if (along < 0.0 || dot(to, to) - along * along > size * size * 4.0) continue;
    float w = (2.0 + 5.0 * b) * t + a * 6.0, w2 = (1.5 + 4.0 * c) * t + d * 6.0;
    mat3 turn = mat3(cos(w), sin(w), 0.0, -sin(w), cos(w), 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cos(w2), sin(w2), 0.0, -sin(w2), cos(w2));
    vec3 o = -to * turn, r = ray * turn, long_ = vec3(1.9, 0.42 + 0.5 * c, 0.62 + 0.4 * a);
    // Nine cuts at random angles: a splinter, never a box.
    float tn = -1e5, tf = 1e5; vec3 hitN = vec3(0.0);
    for (int j = 0; j < 9; j++) {
      vec2 id = vec2(k, float(j) * 3.0 + 40.0); float up = 1.0 - 2.0 * (float(j) + 0.5) / 9.0, round_ = 2.4 * float(j) + 1.1 * hash(id);
      vec3 m = normalize(vec3(sqrt(1.0 - up * up) * vec2(cos(round_), sin(round_)), up) / long_); float reach = size * (0.40 + 0.35 * hash(id + vec2(0.0, 1.0))) * length(m * long_);
      float dn = dot(r, m), dist = (reach - dot(o, m)) / dn;
      if (dn < 0.0) { if (dist > tn) { tn = dist; hitN = m; } } else tf = min(tf, dist);
    }
    if (tn > tf || tn < 0.0 || tn > best) continue;
    best = tn; normal = turn * hitN; vec3 q = o + r * tn; tone = 0.55 + 0.9 * fbm(q.xy * 1.1 / (0.4 + 0.12 * size) + q.z + k * 7.0);
  }
  return best;
}
void main() {
  vec2 clip = vClip; float pixel = 2.0 * uTan.y / uFrame.y;
  vec3 ray = rayAt(clip); vec3 color; float t;
  color = landAt(uEye, ray, 1600.0, 120, pixel, t) * (t > 9e4 ? 0.50 : 0.80);
  vec3 sun = normalize(SUN), n = vec3(0.0, 0.0, 1.0); float tone, b = shards(uEye, ray, n, tone);
  if (b < t) {
    float rim = pow(1.0 - max(dot(-ray, n), 0.0), 3.0);
    color = mix(vec3(0.010, 0.060, 0.095), vec3(0.42, 0.55, 0.62), clamp(0.10 + 0.45 * n.z + 0.55 * (tone - 0.6), 0.0, 1.0)) * (1.7 * max(dot(n, sun), 0.0) + 0.16) + vec3(0.25, 0.42, 0.50) * rim * 0.5; t = b;
  }
  // Through the spray, a step at a time. Near the lens everything goes under in it.
  float clear_ = 1.0, s = 4.0 + 6.0 * hash(gl_FragCoord.xy + floor(uTime * 30.0) * 17.0); vec3 add = vec3(0.0);
  for (int i = 0; i < 58; i++) {
    if (s > min(t, 460.0) || clear_ < 0.03) break;
    vec3 p = uEye + ray * s; float stepped = 5.0 + 0.010 * s, thick = p.z > 230.0 ? 0.0 : spray(p, true);
    if (thick > 0.01) {
      float over = spray(p + sun * 17.0, false) + 0.7 * spray(p + vec3(-6.0, -8.0, 34.0), false), light = exp(-2.5 * over);
      float take = 1.0 - exp(-thick * stepped * 0.085);
      vec3 c = mix(vec3(0.026, 0.050, 0.066), vec3(0.80, 0.84, 0.84), light * (0.35 + 0.65 * thick)); c = mix(c, vec3(0.115, 0.088, 0.060) * (0.35 + light), smoothstep(46.0, 4.0, p.z) * 0.85);
      add += clear_ * take * c; clear_ *= 1.0 - take;
    }
    s += thick > 0.01 ? stepped : stepped * 1.5;
  }
  color = color * clear_ + add;
  color = mix(color, vec3(0.90, 0.95, 0.97), uFlash);
  result = print(color, vClip);
}
`}`;
