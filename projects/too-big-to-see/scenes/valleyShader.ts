/** The real land around the ripple field, 14 by 16 km, while the lake runs out over its passes. Metres: x east, y north, 0, 0 is the south-west corner. */
export const VALLEY = /* glsl */ `
const vec2 SIZE = vec2(14000.0, 16000.0);
const vec3 SUN = vec3(-0.62, -0.30, 0.50);
vec2 uvAt(vec2 p) { return vec2(p.x / SIZE.x, 1.0 - p.y / SIZE.y); }
float land(vec2 p) { return texture(uLand, uvAt(p)).r * 0.1; }
vec3 moment(vec2 uv, float k) { vec2 at = vec2(mod(k, 8.0), floor(k / 8.0)); return texture(uFlow, (at + clamp(uv, vec2(0.004), vec2(0.996))) / vec2(8.0, 4.0)).rgb; }
/** Depth in metres, then the speed to the east and to the north in metres a second. */
vec3 waterAt(vec2 p, float when) {
  vec2 uv = uvAt(p); float k = clamp(when, 0.0, 30.99);
  vec3 a = moment(uv, floor(k)), b = moment(uv, floor(k) + 1.0), v = mix(a, b, fract(k)); v.r = v.r * v.r * 400.0; v.yz = (v.yz - 0.502) * vec2(80.0, -80.0); return v;
}
vec3 water(vec2 p) { return waterAt(p, uWhen); }
void main() {
  vec3 ray = rayAt(vClip); float pixel = 2.0 * uTan.y / uFrame.y;
  float t = max(0.0, (860.0 - uEye.z) / ray.z), last = t; vec2 w; float ground = 0.0;
  for (int i = 0; i < 110; i++) {
    vec3 p = uEye + ray * t; ground = land(p.xy); vec3 f = water(p.xy); float top = ground + (f.r > 1.5 ? f.r : 0.0);
    float gap = p.z - top; if (gap < 1.0) break; last = t; t += max(gap * 0.55, 4.0); if (p.z < 0.0) break;
  }
  for (int i = 0; i < 6; i++) { float m = 0.5 * (last + t); vec3 p = uEye + ray * m; vec3 f = water(p.xy); if (p.z < land(p.xy) + (f.r > 1.5 ? f.r : 0.0)) t = m; else last = m; }
  vec3 at = uEye + ray * t; vec2 p = at.xy; vec3 sun = normalize(SUN);
  vec2 e = vec2(22.0, 0.0); vec3 n = normalize(vec3(land(p - e.xy) - land(p + e.xy), land(p - e.yx) - land(p + e.yx), 2.0 * e.x) * vec3(1.6, 1.6, 1.0));
  float open = 1.0; for (int i = 1; i < 16; i++) { float s = 60.0 * float(i); open = min(open, 0.6 + (land(p) + sun.z / length(sun.xy) * s - land(p + normalize(sun.xy) * s)) / 26.0); } open = clamp(open, 0.0, 1.0);
  float high = land(p), rough = fbm(p / 210.0); { vec2 k = p / 55.0; float r0 = fbm(k); n = normalize(n + vec3(r0 - fbm(k + vec2(0.35, 0.0)), r0 - fbm(k + vec2(0.0, 0.35)), 0.0) * 0.9); }
  vec3 soil = mix(vec3(0.048, 0.043, 0.035), vec3(0.092, 0.082, 0.062), rough);
  soil = mix(soil, vec3(0.040, 0.043, 0.042), smoothstep(0.93, 0.70, n.z));
  soil = mix(soil, vec3(0.70, 0.76, 0.82), smoothstep(430.0, 640.0, high + 190.0 * (rough - 0.5)) * smoothstep(0.55, 0.85, n.z));
  vec3 color = soil * (vec3(1.0, 0.92, 0.80) * 2.0 * max(dot(n, sun), 0.0) * open + vec3(0.15, 0.20, 0.26));
  vec3 f = water(p);
  float came = texture(uCame, uvAt(p)).r / 900.0 - 10.0, here_ = smoothstep(-0.02, 0.06, uWhen - came);
  float wet = smoothstep(0.6, 3.5, f.r) * max(here_, smoothstep(0.4, 1.5, waterAt(p, 0.0).r));
  if (wet > 0.0) {
    float run = length(f.yz);
    // Long streaks: noise smeared along the way the water goes, and carried with it.
    float sum = 0.0, all = 0.0, broad = 0.0; vec2 walk = p, back = p;
    for (int i = 0; i < 44; i++) {
      bool on = i < 22; float s = float(on ? i : 21 - i) * 38.0; vec2 here = on ? walk : back;
      vec2 v = waterAt(here, uWhen).yz; v /= max(length(v), 0.6);
      float w = 0.5 + 0.5 * cos(6.2832 * (s / 1672.0 + uTime * 2.2)); w *= smoothstep(836.0, 380.0, abs(s));
      sum += w * (0.62 * noise(here / 74.0) + 0.38 * noise(here / 34.0 + 7.0)); broad += w * noise(here / 260.0 + 3.0); all += w;
      if (on) walk -= v * 38.0; else back += v * 38.0;
    }
    sum /= max(all, 0.01); broad /= max(all, 0.01);
    float fast = smoothstep(3.0, 13.0, run) * here_, streak = smoothstep(0.44, 0.62, sum), dark = smoothstep(0.50, 0.38, sum);
    // The racing edge: ground that was dry a moment ago.
    float since = uWhen - came, edge = came < -4.0 ? 0.0 : smoothstep(0.0, 0.10, since) * smoothstep(1.35, 0.25, since);
    float torn = noise(p / 38.0 + vec2(0.0, uTime * 4.0)) * 0.6 + noise(p / 15.0 - vec2(0.0, uTime * 6.0)) * 0.4;
    vec3 still = mix(vec3(0.012, 0.070, 0.070), vec3(0.003, 0.024, 0.030), smoothstep(5.0, 190.0, f.r));
    vec3 mud = mix(vec3(0.058, 0.043, 0.027), vec3(0.205, 0.158, 0.100), 0.20 + 0.50 * streak + 1.7 * (broad - 0.5)); mud *= 1.0 - 0.62 * dark;
    vec3 body = mix(still, mud, fast);
    body = mix(body, vec3(0.62, 0.61, 0.56), smoothstep(0.60, 0.72, sum + 0.10 * (broad - 0.5)) * fast * 0.75);
    vec3 h; vec2 g = vec2(70.0, 0.0); float s0 = land(p) + f.r;
    h = normalize(vec3(s0 - land(p + g.xy) - water(p + g.xy).r, s0 - land(p + g.yx) - water(p + g.yx).r, g.x * 0.8));
    float lit = 0.40 + 0.95 * max(dot(h, sun), 0.0);
    vec3 glint = vec3(0.20, 0.25, 0.27) * pow(max(dot(reflect(ray, normalize(vec3((sum - 0.5) * 0.2, (broad - 0.5) * 0.16, 1.0))), sun), 0.0), 10.0) * (1.0 - fast);
    body = mix(body * lit + glint, vec3(0.86, 0.88, 0.87) * (0.62 + 0.5 * torn), smoothstep(0.42, 0.95, edge + 0.95 * (torn - 0.5) + 0.35 * (broad - 0.5)) * 0.95);
    // Icebergs, carried along. Drawn larger than any that is known, so that they can be seen.
    float bergs = 0.0, shade = 0.0, face = 1.0;
    for (int k = 0; k < 2; k++) {
      float size = k == 0 ? 330.0 : 170.0; vec2 q = p / size + vec2(0.12, 1.0) * uTime * 900.0 / size + float(k) * 7.3, id = floor(q); float r = hash(id + 60.0);
      vec2 o = (fract(q) - 0.5 - (vec2(hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.5) * size; float turn = r * 40.0; o = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * o;
      float big = size * (0.035 + 0.13 * pow(hash(id + 4.0), 2.0)), d = 0.0; for (int j = 0; j < 5; j++) { float a = 1.2566 * float(j) + 0.8 * hash(id + float(j) * 3.0); d = max(d, dot(o, vec2(cos(a), sin(a))) * (1.0 + 0.7 * hash(id + float(j) * 5.0 + 9.0))); }
      float there = step(0.80, r); float in_ = there * smoothstep(big, big - 7.0, d); if (in_ > bergs) face = o.x + o.y * 0.4 > 0.0 ? 0.55 : 1.05; bergs = max(bergs, in_);
      shade = max(shade, there * smoothstep(big * 1.9, big * 0.7, d));
    }
    bergs *= fast * step(edge, 0.5); body *= 1.0 - 0.55 * shade * fast; body = mix(body, vec3(0.70, 0.80, 0.85) * face, bergs);
    color = mix(color, body, wet);
    }
  float out_ = max(max(-p.x, p.x - SIZE.x), max(-p.y, p.y - SIZE.y));
  float air = 1.0 - exp(-max(t - 9000.0, 0.0) / 30000.0);
  // Low cloud hides the edge of the map.
  float cloud = smoothstep(-1500.0, -100.0, out_ + 1500.0 * (fbm(p / 1700.0 + uTime * 0.02) - 0.5));
  color = mix(color, vec3(0.27, 0.34, 0.39), max(air, cloud * 0.92));
  result = print(color * 1.12, vClip);
}
`;
