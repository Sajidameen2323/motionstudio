import { motionAt, Stage, useFormat, useStyle } from "@motionstudio/engine";
import { Label } from "./Label";
import { Painted } from "./Painted";

/** The valley cut open: ice on the left, the lake on the right. Heights are to scale, widths are not. */
const SECTION = /* glsl */ `
float bed(float x) { return -26.0 + 13.0 * noise(vec2(x / 90.0, 1.0)) + 34.0 * smoothstep(240.0, 460.0, x) + 4.0 * noise(vec2(x / 17.0, 4.0)); }
float face(float h) { return -96.0 - 0.10 * h + 26.0 * (noise(vec2(h / 120.0, 8.0)) - 0.5) + 9.0 * (noise(vec2(h / 28.0, 3.0)) - 0.5); }
float iceTop(float x) { return 662.0 + 0.10 * (-96.0 - x) + 20.0 * (noise(vec2(x / 34.0, 5.0)) - 0.5) - 46.0 * smoothstep(-160.0, -96.0, x); }
void main() {
  vec2 p = vec2(vClip.x * uFrame.x, vClip.y * uFrame.y) * 0.5 / uScale + vec2(0.0, uMiddle);  // metres above the valley floor
  float x = p.x, h = p.y, surface = uLevel + 1.6 * sin(x * 0.045 + uTime * 1.7 * uAlive) + 0.9 * sin(x * 0.11 - uTime * 2.3 * uAlive);
  float px = 1.0 / uScale;
  // Far side of the valley, and a cold sky.
  float ridge = 640.0 + 150.0 * fbm(vec2(x / 210.0, 2.0)) + 60.0 * noise(vec2(x / 40.0, 9.0)) - 0.18 * x;
  vec3 color = mix(vec3(0.27, 0.35, 0.40), vec3(0.055, 0.110, 0.170), smoothstep(560.0, 1000.0, h)) + 0.07 * smoothstep(0.45, 0.8, fbm(vec2(x / 260.0, h / 70.0)));
  float slope = fbm(vec2(x / 75.0 + h / 160.0, h / 95.0)), snow = smoothstep(560.0, 760.0, h + 160.0 * slope);
  vec3 far = mix(vec3(0.050, 0.062, 0.070), vec3(0.092, 0.110, 0.120), slope) * (0.55 + 0.9 * abs(2.0 * fbm(vec2(x / 34.0, h / 52.0)) - 1.0));
  far = mix(far, vec3(0.30, 0.36, 0.41), snow * 0.55); far = mix(far, vec3(0.16, 0.21, 0.25), 0.30);
  color = mix(color, far, smoothstep(px, -px, h - ridge));
  // The lake: a glass box, darker with every hundred metres.
  float deep = surface - h, wall = face(h);
  if (deep > 0.0 && x > wall - 4.0) {
    float band = floor(deep / 100.0) + smoothstep(0.90, 1.0, fract(deep / 100.0));
    vec3 body = mix(vec3(0.022, 0.170, 0.155), vec3(0.001, 0.011, 0.018), 1.0 - exp(-(0.35 * deep / 100.0 + 0.65 * band) * 0.42));
    float slant = x + deep * 0.34, ray = noise(vec2(slant / 34.0 + uTime * 0.12 * uAlive, 1.0 + uTime * 0.15 * uAlive)) * 0.6 + noise(vec2(slant / 13.0 - uTime * 0.2 * uAlive, 5.0)) * 0.4;
    body += vec3(0.03, 0.15, 0.13) * smoothstep(0.45, 0.95, ray) * exp(-deep / 190.0);
    color = mix(color * vec3(0.30, 0.72, 0.68), body, 0.55 + 0.42 * (1.0 - exp(-deep / 70.0)));
    color += vec3(0.42, 0.62, 0.60) * exp(-deep / (2.2 * px + 1.0)) * 0.8;
  }
  // The ice.
  float top = iceTop(x), inside = min(wall - x, top - h);
  if (inside > -px) {
    vec2 q = vec2(x, h); float flow = fbm(vec2(x / 150.0, h / 46.0 + 1.6 * noise(q / 110.0)));
    float crack = pow(1.0 - abs(2.0 * noise(vec2(x / 26.0 + 0.4 * noise(q / 20.0), h / 210.0 + 3.0)) - 1.0), 16.0) * smoothstep(330.0, 640.0, h);
    vec3 ice = mix(vec3(0.115, 0.265, 0.345), vec3(0.42, 0.56, 0.62), smoothstep(0.25, 0.80, flow * 0.75 + 0.25 * fbm(q / 21.0))) * mix(0.34, 1.10, smoothstep(-40.0, 640.0, h));
    ice = mix(ice, vec3(0.05, 0.22, 0.33), crack * 0.8); ice *= 0.90 + 0.2 * noise(q / 6.0);
    ice = mix(ice, vec3(0.10, 0.11, 0.11), smoothstep(46.0, 0.0, h - bed(x)) * (0.45 + 0.5 * noise(q / 11.0)));   // dirt at its foot
    ice += vec3(0.50, 0.58, 0.60) * exp(-max(inside, 0.0) / 3.5) * 0.6;
    ice = mix(ice, vec3(0.90, 0.95, 0.97), smoothstep(20.0, 3.0, top - h) * 0.85);
    color = mix(color, ice, smoothstep(-px, px, inside));
  }
  // The rock below.
  float under = bed(x) - h;
  if (under > -px) {
    float strata = fbm(vec2(x / 190.0, (h + 0.22 * x) / 16.0));
    vec3 rock = mix(vec3(0.030, 0.030, 0.032), vec3(0.115, 0.108, 0.100), strata) * (0.7 + 0.6 * noise(vec2(x, h) / 5.0));
    rock += vec3(0.26, 0.25, 0.23) * exp(-max(under, 0.0) / 2.4);
    color = mix(color, rock, smoothstep(-px, px, under));
  }
  result = print(color, vClip);
}
`;

export const Section = ({ time, from, ends, cues }: { time: number; from: number; ends: number; cues: { rose: number; hundred: number; deep: number; but: number } }) => {
  const { width, height } = useFormat();
  const { type } = useStyle();
  // Everything stops on "But".
  const clock = Math.min(time, cues.but);
  const rise = motionAt(clock, { from: 0, to: 1, at: from - 0.2, duration: cues.hundred + 0.12 - from + 0.2, ease: "move" });
  const level = 90 + 510 * rise;
  const scale = 1.40 - 0.17 * rise;
  const middle = 256 + 36 * rise;
  const at = (x: number, h: number) => ({ x: width / 2 + x * scale, y: height / 2 - (h - middle) * scale });
  const [top, foot, truck] = [at(70, level), at(70, 0), at(176, -9)];
  const words = { position: "absolute", color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 700, textShadow: "0 2px 16px rgba(0,0,0,0.6)", whiteSpace: "nowrap" } as const;
  return (
    <>
      <Painted fragment={SECTION} time={clock} values={{ uLevel: level, uScale: scale, uMiddle: middle, uAlive: 1 }} />
      <Stage background="transparent">
        <g stroke="#FFFFFF" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M ${top.x - 14} ${top.y} H ${top.x + 14} M ${top.x} ${top.y} V ${foot.y} M ${top.x - 14} ${foot.y} H ${top.x + 14}`} />
          {/* The truck of the first shot, five and a half metres long, in the same scale. */}
          <path strokeWidth={1.4} transform={`translate(${truck.x} ${truck.y}) scale(${scale})`} d="M -2.8 0 V -1.1 H -1 V -2 H 0.8 L 1.4 -1.1 H 2.8 V 0 Z" vectorEffect="non-scaling-stroke" />
          <circle cx={truck.x} cy={truck.y - 2} r={24} strokeWidth={2.5} />
        </g>
      </Stage>
      <div style={{ ...words, left: top.x + 34, top: Math.max((top.y + foot.y) / 2 - 70, 760), fontSize: 124, lineHeight: 1, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>{Math.round(level / 10) * 10} m</div>
      <div style={{ ...words, left: truck.x + 38, top: truck.y - 26, fontSize: 36, fontWeight: 600 }}>the truck</div>
      <Label at={from - 0.3} until={ends + 1} note={<>Heights to scale, widths squeezed<br />The truck is for size only</>} />
    </>
  );
};
