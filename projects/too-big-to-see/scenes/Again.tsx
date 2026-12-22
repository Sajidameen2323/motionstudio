import { motionAt, useClock, useCue, useStyle } from "@motionstudio/engine";
import { Label } from "./Label";
import { Painted } from "./Painted";
import { Spoken } from "./Spoken";
import { STRIPE, TOP } from "./page";

/** A cliff of flood layers. One flood leaves one stripe: pale sand below, dark silt on top. */
const LAYERS = /* glsl */ `
float ridge(vec2 p) { return abs(2.0 * noise(p) - 1.0); }
float wall(vec2 q) {
  float cut = 1.0 - ridge(vec2(q.x / 12.0 + 1.3 * noise(q / 24.0), q.y / 420.0) + 21.0);
  return 15.0 * noise(vec2(q.x / 17.0, q.y / 210.0) + 9.0) - 11.0 * pow(cut, 6.0) + 7.0 * ridge(vec2(q.x / 9.0 + q.y / 31.0, q.y / 24.0)) + 3.4 * ridge(vec2(q.x / 4.2 - q.y / 17.0, q.y / 9.0) + 5.0) + 1.5 * ridge(q / vec2(2.0, 3.1));
}
float stack(vec2 px) {  // how many stripes this place lies below the top; px in pixels, y down
  float bend = uWarp * (0.105 * (px.x - 540.0) + 150.0 * (fbm(vec2(px.x / 420.0, px.y / 380.0) + 3.0) - 0.5));
  return (px.y + bend - uTop) / uStripe;
}
void main() {
  vec2 px = vec2(vClip.x * 0.5 + 0.5, 0.5 - vClip.y * 0.5) * vec2(1080.0, 1920.0);
  float below = stack(px), id0 = floor(uCount - below), far = 12.0 / uStripe;
  float wave = uWarp * 0.75 * (fbm(vec2(px.x / 260.0, px.y / 210.0) + 13.0) - 0.5) + (noise(vec2(px.x / 150.0, id0)) - 0.5) * 0.10 + (noise(vec2(px.x / 41.0, id0 + 7.0)) - 0.5) * 0.045;
  float loose = smoothstep(46.0, 110.0, uStripe), z0 = uCount - below, z = z0 + wave * (0.45 + 0.55 * loose) + loose * (0.13 * sin(z0 * 2.4) + 0.10 * sin(z0 * 4.1 + 1.0)), id = floor(z), f = fract(z);
  // Behind the cliff: the lake, the ice that comes back, the air.
  float x = px.x, y = px.y, sky = uTop - y;
  vec3 air = mix(vec3(0.28, 0.36, 0.41), vec3(0.055, 0.11, 0.17), smoothstep(0.0, 1100.0, sky)) + 0.05 * smoothstep(0.4, 0.8, fbm(vec2(x / 420.0, y / 120.0)));
  float hills = 190.0 + 210.0 * fbm(vec2(x / 330.0, 4.0)); air = mix(air, vec3(0.085, 0.112, 0.130) * (0.7 + 0.6 * fbm(vec2(x / 60.0, y / 45.0))), smoothstep(2.0, -2.0, sky - hills));
  float level = 760.0 * uWater + 5.0 * sin(x * 0.02 + uTime * 5.0), deep = level - sky;
  if (deep > 0.0 && uWater > 0.004) {
    float slant = x - y * 0.35, ray = noise(vec2(slant / 70.0 + uTime * 0.3, 2.0)) * 0.6 + noise(vec2(slant / 27.0 - uTime * 0.4, 6.0)) * 0.4;
    vec3 lake = mix(vec3(0.020, 0.165, 0.150), vec3(0.002, 0.026, 0.032), 1.0 - exp(-deep / 330.0)) + vec3(0.02, 0.10, 0.085) * smoothstep(0.5, 0.95, ray) * exp(-deep / 300.0);
    air = mix(air * vec3(0.3, 0.6, 0.6), lake, 0.86); air += vec3(0.35, 0.50, 0.48) * exp(-deep / 5.0);
  }
  float edge = -260.0 + 700.0 * uIce + 60.0 * (noise(vec2(y / 120.0, 3.0)) - 0.5) + 26.0 * abs(2.0 * noise(vec2(y / 44.0, 8.0)) - 1.0) + 0.16 * (y - uTop + 900.0) , crown = 890.0 + 60.0 * abs(2.0 * noise(vec2(x / 70.0, 2.0)) - 1.0) - 0.25 * x;
  float ice = min(edge - x, crown - sky);
  if (ice > 0.0 && uIce > 0.0) {
        vec2 q = vec2(x - 700.0 * uIce, sky) / 6.5; float w0 = wall(q), gx = wall(q + vec2(0.5, 0.0)) - w0, gy = wall(q + vec2(0.0, 0.5)) - w0;
    vec3 n = normalize(vec3(-gx, -gy, 0.62)); float light = max(dot(n, normalize(vec3(-0.75, 0.42, 0.50))), 0.0);
    vec3 c = mix(vec3(0.012, 0.085, 0.140), vec3(0.50, 0.62, 0.68), smoothstep(2.0, 21.0, w0)) * (1.35 * light + vec3(0.20, 0.30, 0.37));
air = mix(air, c * (0.85 + 0.35 * exp(-ice / 60.0)), smoothstep(0.0, 3.0, ice));
  }
  // The flood runs over the top, brown, and drops its load.
  float swell = uSurge * (190.0 + 260.0 * fbm(vec2(x / 210.0 - uTime * 6.0, 3.0)) + 90.0 * noise(vec2(x / 60.0 - uTime * 13.0, 9.0)));
  if (sky < swell && uSurge > 0.0) {
    float foam = fbm(vec2(x / 190.0 - uTime * 7.0, y / 30.0 + 1.2 * fbm(vec2(x / 60.0 - uTime * 9.0, y / 60.0)))), crest = smoothstep(90.0, 0.0, swell - sky);
    vec3 c = mix(mix(vec3(0.018, 0.012, 0.007), vec3(0.150, 0.105, 0.060), smoothstep(0.15, 0.85, foam)), vec3(0.62, 0.64, 0.62), smoothstep(0.50, 0.78, foam * 0.62 + 0.30 * crest + 0.30 * noise(vec2(x / 17.0 - uTime * 40.0, y / 11.0)) * (0.4 + crest)));
    air = mix(air, c, smoothstep(0.0, 9.0, swell - sky - 22.0 * noise(vec2(x / 13.0 - uTime * 30.0, y / 9.0))));
  }
  vec3 color = air;
  if (below > 0.0) {
    float r = hash(vec2(id, 5.0)), grit = noise(px / 2.3) * 0.5 + noise(px / vec2(9.0, 4.0)) * 0.3 + noise(px / 1.1) * 0.2;
    float turn = 0.50 + loose * 0.22 * (r - 0.4), silt = smoothstep(turn, turn + 0.10, f + 0.05 * (noise(vec2(x / 30.0, id)) - 0.5)), lamina = 0.5 + 0.5 * sin((f + 0.03 * noise(vec2(x / 70.0, id * 3.0))) * 62.0 + r * 9.0);
    vec3 sand = mix(vec3(0.190, 0.158, 0.115), vec3(0.330, 0.282, 0.210), r) * (0.72 + 0.50 * grit), mudd = mix(vec3(0.050, 0.043, 0.036), vec3(0.082, 0.068, 0.053), r) * (0.65 + 0.7 * grit);
    sand *= 0.86 + 0.18 * lamina * smoothstep(0.1, 0.35, f) + 0.16 * smoothstep(0.75, 0.95, noise(px / vec2(14.0, 9.0) + id)) * smoothstep(0.25, 0.0, f);
    color = mix(sand, mudd, silt) * (0.88 + 0.12 * lamina);
    // The cliff is weathered: the pale sand stands back, light comes from the upper left.
    float relief = fbm(vec2(x / 90.0, y / 130.0) + id * 0.3); { vec2 k = px / vec2(46.0, 150.0) + vec2(id * 0.13, 0.0); float r0 = fbm(k), g = r0 - fbm(k + vec2(0.16, 0.05)); color *= clamp(0.50 + 0.75 * relief + 3.2 * g * (0.35 + 0.65 * loose), 0.25, 1.7); } color *= 1.0 - 0.55 * exp(-(1.0 - f) * uStripe / 5.0) + 0.5 * exp(-f * uStripe / 4.0);
    color *= 1.0 - 0.35 * exp(-below * uStripe / 14.0) * uSurge; color += vec3(0.20, 0.16, 0.11) * exp(-below * uStripe / 3.0) * (1.0 - uSurge);
  }
  // At first the stripes still have the soft light of the ripples they come from.
  if (uWarp > 0.0 && below > 0.0) { float s = 0.5 + 0.5 * cos(6.2832 * (f - 0.22)); vec3 soft = vec3(mix(0.030, 0.235, pow(s, 1.25))) * (0.72 + 0.56 * fbm(px / vec2(210.0, 90.0)) + 0.16 * (noise(px / 3.0) - 0.5)); color = mix(color, soft, smoothstep(0.0, 0.75, uWarp)); }
  float grey = dot(color, vec3(0.30, 0.52, 0.18)); color = mix(vec3(grey), color, uColour);
  result = print(color * 1.35, vClip);
}
`;

export const Again = () => {
  const { time } = useClock();
  const { type } = useStyle();
  const cues = { ice: useCue("ice"), lake: useCue("lake"), broke: useCue("broke"), again: useCue("again"), dozens: useCue("Dozens"), times: useCue("times") };
  const hits = layerHits(cues);
  const [first = 0, stop = 0] = [hits[0], hits.at(-1)];
  const done = hits.filter((at) => at <= time).length;
  const [last = 0, next = 99] = [hits[done - 1], hits[done]];
  // Each layer settles in the time until the next one, or in a third of a second.
  const count = done === 0 ? 0 : done - 1 + motionAt(time, { from: 0, to: 1, at: last, duration: Math.min(0.34, (next - last) * 0.9), ease: "enter" });
  const up = motionAt(time, { from: 0, to: 1, at: 0.28, duration: 0.95, ease: "move" });
  const away = motionAt(time, { from: 0, to: 1, at: cues.dozens + 0.2, duration: stop - cues.dozens - 0.2, ease: "move" });
  const stripe = 137 * (STRIPE / 137) ** away;
  const water = motionAt(time, { from: 0, to: 1, at: cues.lake, duration: cues.broke - cues.lake, ease: "move" }) * (1 - motionAt(time, { from: 0, to: 1, at: cues.broke, duration: 0.4 }));
  const ice = motionAt(time, { from: 0, to: 1, at: cues.ice - 0.35, duration: 1.3, ease: "move" }) * (1 - motionAt(time, { from: 0, to: 1, at: cues.broke, duration: 0.35, ease: "exit" }));
  const surge = done === 0
    ? motionAt(time, { from: 0, to: 1, at: cues.broke, duration: first - cues.broke })
    : time >= stop ? 0 : Math.max(0.16 * (done > 3 ? 1 : 0), Math.exp(-(time - last) * 5.5));
  return (
    <>
      <Painted
        fragment={LAYERS} time={Math.min(time, stop)}
        values={{ uCount: 60 + count, uTop: -760 + (TOP + 760 + 330 * (1 - away)) * up, uStripe: stripe, uWarp: 1 - motionAt(time, { from: 0, to: 1, at: 0.02, duration: 0.6, ease: "move" }), uWater: water, uIce: ice, uSurge: surge, uColour: motionAt(time, { from: 0, to: 1, at: 0.15, duration: 0.7 }) * (1 - motionAt(time, { from: 0, to: 1, at: stop, duration: 0.1 })) }}
      />
      <Label at={first - 0.02} until={99} note={<>Flood layers in one canyon, Washington State<br />Waitt, 1980 and 1985</>} />
      {done > 0 ? (
        <div style={{ position: "absolute", left: 78, top: 330, color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 700, fontSize: 150, lineHeight: 1, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", textShadow: "0 2px 18px rgba(0,0,0,0.65)" }}>
          {time >= stop ? "40+" : done}
        </div>
      ) : null}
      <Spoken />
    </>
  );
};

/** When each layer lands, in scene seconds: with the words at first, then faster and faster, then a dead stop. The score uses the same times. */
export const layerHits = (cues: { again: number; dozens: number; times: number }) => {
  const hits = [cues.again, cues.dozens, cues.times, cues.times + 0.36, cues.times + 0.62, cues.times + 0.82];
  for (let gap = 0.14; hits.length < 40; gap = Math.max(0.0145, gap * 0.78)) hits.push((hits.at(-1) ?? 0) + gap);
  return hits;
};
