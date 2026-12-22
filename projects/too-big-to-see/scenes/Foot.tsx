import { motionAt } from "@motionstudio/engine";
import { Painted } from "./Painted";

/** The foot of the glacier, a hand away: ice above, rock below, and between them the first line of light. */
const FOOT = /* glsl */ `
float joint(float x) { return -0.10 + 0.075 * (noise(vec2(x * 1.7, 2.0)) - 0.5) + 0.030 * (noise(vec2(x * 6.0, 6.0)) - 0.5) + 0.010 * (noise(vec2(x * 23.0, 9.0)) - 0.5) + 0.05 * x; }
void main() {
  vec2 p = vec2(vClip.x * uFrame.x / uFrame.y, vClip.y);
  p.y -= uLift * 0.012 * step(joint(p.x), p.y) * sin(uTime * 70.0) * exp(-uSince * 5.0);
  float y0 = joint(p.x), run = uRun - 0.62 - 0.05 * noise(vec2(p.y * 9.0, 1.0));
  float reached = smoothstep(0.10, -0.06, p.x - run), wide = reached * (0.0022 + 0.090 * uLift * uLift * (0.75 + 0.5 * noise(vec2(p.x * 4.0, 3.0))));
  float up = p.y - y0 - wide, down = y0 - p.y;
  float along = max(p.x - run, 0.0), near = exp(-along * 7.0);
  vec3 light = vec3(0.62, 0.90, 0.96);
  vec3 color;
  if (up > 0.0) {
    // Old ice: clear, full of bubbles and dust. Light creeps up into it.
    float veins = fbm(p * vec2(3.0, 9.0) + 2.0 * noise(p * 2.0)), bubbles = smoothstep(0.80, 0.96, noise(p * 170.0)) * noise(p * 13.0);
    float glow = near * step(0.001, uRun) * (exp(-up * (15.0 - 9.0 * uLift)) * (0.35 + 2.3 * uLift) + 0.20 * exp(-up * 3.0) * (0.3 + uLift));
    color = vec3(0.010, 0.030, 0.040) * (0.25 + 2.2 * veins * veins) * (0.45 + 0.9 * exp(-up * 1.4)) + vec3(0.03, 0.06, 0.07) * bubbles + vec3(0.05, 0.30, 0.40) * glow * (0.35 + 1.3 * veins) + light * glow * 0.7 * bubbles;
  } else if (down > 0.0) {
    float grain = fbm(p * vec2(22.0, 60.0)), pit = noise(p * 130.0);
    float skim = near * step(0.001, uRun) * exp(-down * (26.0 - 17.0 * uLift)) * (0.30 + 2.2 * uLift);
    color = vec3(0.013, 0.014, 0.016) * (0.25 + 2.2 * grain * grain + 0.5 * step(0.78, pit)) * exp(-down * 1.3) + vec3(0.50, 0.66, 0.68) * skim * (0.25 + 1.1 * grain * grain + 0.35 * step(0.72, pit));
  } else color = light * 2.0 * reached;
  color += light * reached * exp(-abs(p.y - y0 - wide * 0.5) / (0.004 + 0.05 * uLift)) * (0.8 + 1.4 * uLift);
  color += light * 0.9 * exp(-length(vec2(p.x - run, (p.y - y0) * 1.6)) * 16.0) * step(0.001, uRun) * step(run, 0.62);
  // Grit on the rock, trembling.
  for (int i = 0; i < 34; i++) {
    float k = float(i), x = (hash(vec2(k, 1.0)) - 0.5) * 1.12, r = 0.0026 + 0.0075 * pow(hash(vec2(k, 2.0)), 3.0);
    float hop = uShake * (0.004 + 0.016 * hash(vec2(k, 5.0))) * abs(sin(uTime * (24.0 + 20.0 * hash(vec2(k, 3.0))) + k));
    vec2 at = vec2(x + uShake * 0.003 * sin(uTime * 31.0 + k), joint(x) - 0.020 - 0.16 * pow(hash(vec2(k, 4.0)), 1.5) + r + hop); vec2 d = p - at; d.y *= 1.25; float c = smoothstep(r, r * 0.75, length(d));
    float lit = 0.035 + near * step(0.001, uRun) * (0.35 + 1.6 * uLift) * smoothstep(-0.2, 1.0, d.y / r) * exp(-(joint(x) - at.y) * 9.0);
    color = mix(color, vec3(0.55, 0.70, 0.72) * lit * (0.6 + 0.6 * noise(p * 160.0)), c);
  }
  // A drop, on its way down.
  vec2 drop = p - vec2(0.21, 0.62 - 3.1 * uDrop * uDrop); float bead = smoothstep(0.011, 0.007, length(drop * vec2(1.0, 0.8)));
  color += (vec3(0.05, 0.075, 0.08) + light * 0.6 * smoothstep(0.004, 0.0, length(drop - vec2(-0.003, 0.004)))) * bead * step(0.001, uDrop) * step(y0, drop.y + 0.62);
  color = mix(color, vec3(0.90, 0.95, 0.97), uFlash);
  result = print(color, vClip);
}
`;

/** Times are seconds in this shot. */
export const Foot = ({ time, opens, ends }: { time: number; opens: number; ends: number }) => {
  const lift = motionAt(time, { from: 0, to: 1, at: opens + 0.32, duration: ends - opens - 0.32, ease: "exit" });
  return (
    <Painted
      fragment={FOOT} time={time}
      values={{
        uRun: 1.5 * motionAt(time, { from: 0, to: 1, at: opens - 0.12, duration: 0.55, ease: "exit" }), uLift: lift, uSince: Math.max(0, time - opens),
        uShake: motionAt(time, { from: 0, to: 0.55, at: opens - 1.0, duration: 0.9 }) + 0.9 * lift, uDrop: Math.max(0, time - 0.38), uFlash: motionAt(time, { from: 0, to: 1, at: ends - 0.12, duration: 0.12, ease: "exit" }),
      }}
    />
  );
};
