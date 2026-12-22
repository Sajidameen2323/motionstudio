import type { ReactNode } from "react";
import { createRandom, motionAt, oscillate, useClock, useStyle, things, type PlaceDrawing } from "@motionstudio/engine";

/** Everybody stands behind the counter, in the same place in every scene. */
export const FEET = 1012;
export const COUNTER = 792;
export const KETTLE = { x: 985, y: COUNTER + 14 };
/** The red button on top of the kettle. */
export const BUTTON = { x: KETTLE.x + 8, y: KETTLE.y - 328 };
export const PLACES = { isla: 170, percival: 600, dave: 1285 };
/** Percival's own cup. */
export const cup = (fill: number) => things.mug({ color: "#FFFDF6", band: "#B23A48", fill });

/** A kitchen with a window that shows how long all this takes. */
export const kitchen: PlaceDrawing = ({ width, height, time, sky, cloud, tone, clock }) => {
  const rng = createRandom("kitchen");
  const dim = time === "night" ? 0.74 : time === "sunset" ? 0.92 : 1;
  const wall = { day: "#FFD76B", sunset: "#F9B86A", night: "#7C6BA8" }[time];
  const tile = { day: "#FFE08C", sunset: "#FBC57E", night: "#8A79B5" }[time];
  return [{
    depth: 1,
    art: (
      <>
        <rect x={-width} y={-height} width={width * 3} height={height * 3} fill={wall} />
        {Array.from({ length: 30 }, (_, i) => (
          <g key={i}>{[0, 1, 2].map((row) => <rect key={row} x={-400 + i * 100 + (row % 2) * 50} y={500 + row * 100} width={90} height={90} rx={8} fill={tile} />)}</g>
        ))}
        <g transform="translate(985 290)" stroke="#2B1B3D" strokeWidth={9} strokeLinejoin="round">
          <clipPath id="pane"><rect x={-200} y={-170} width={400} height={340} /></clipPath>
          <g clipPath="url(#pane)" stroke="none">
            <rect x={-200} y={-170} width={400} height={340} fill={sky[1]} />
            <rect x={-200} y={50} width={400} height={120} fill={sky[2]} />
            <circle cx={time === "sunset" ? 70 : 110} cy={time === "sunset" ? 50 : -80} r={40} fill={time === "night" ? "#FFF6D6" : "#FFF1B0"} />
            {time === "night" ? Array.from({ length: 16 }, (_, i) => <circle key={i} cx={rng.range(`x${i}`, -190, 190)} cy={rng.range(`y${i}`, -160, 30)} r={3} fill="#fff" />) : null}
            <ellipse cx={-90 + clock * 6} cy={-60} rx={70} ry={22} fill={cloud} />
            <path d="M -220 110 Q -100 40 20 108 Q 130 60 230 100 V 180 H -220 Z" fill={tone("#6FB266", 0.1)} />
          </g>
          <path d="M -200 -170 h 400 v 340 h -400 Z M 0 -170 v 340" fill="none" stroke="#FFFDF6" strokeWidth={22} />
          <path d="M -212 -182 h 424 v 364 h -424 Z" fill="none" />
          <rect x={-240} y={176} width={480} height={26} rx={8} fill="#FFFDF6" />
        </g>
        {[150, 1510].map((x, shelf) => (
          <g key={x} transform={`translate(${x} 270)`} stroke="#2B1B3D" strokeWidth={8} strokeLinejoin="round" opacity={dim}>
            {["#EE4266", "#3BCEAC", "#F4F1E8", "#0EAD69"].map((color, i) => (
              <path key={color} d={i % 2 === shelf ? `M ${i * 80 - 10} -14 v -66 h 60 v 66 Z M ${i * 80 - 16} -80 h 72` : `M ${i * 80 - 8} -14 q -6 -56 28 -56 q 34 0 28 56 Z`} fill={color} />
            ))}
            <rect x={-40} y={-12} width={370} height={22} rx={6} fill="#A5633C" />
          </g>
        ))}
      </>
    ),
  }];
};

/** Drawn after the characters, who stand behind it. */
export const Counter = () => (
  <g stroke="#2B1B3D" strokeWidth={9} strokeLinejoin="round">
    <rect x={-900} y={COUNTER + 46} width={3800} height={900} fill="#2F8F83" />
    {Array.from({ length: 9 }, (_, i) => (
      <g key={i}>
        <rect x={-700 + i * 400} y={COUNTER + 86} width={350} height={600} rx={14} fill="#37A294" />
        <path d={`M ${-560 + i * 400} ${COUNTER + 120} h 70`} strokeWidth={14} strokeLinecap="round" />
      </g>
    ))}
    <rect x={-900} y={COUNTER} width={3800} height={50} rx={10} fill="#F4E9D8" />
  </g>
);

/** The smart kettle, standing on 0,0. Its screen is 190 x 130, drawn around 0,0. */
export const SmartKettle = ({ on = true, children }: { on?: boolean; children?: ReactNode }) => {
  const { time } = useClock();
  return (
    <g stroke="#2B1B3D" strokeWidth={9} strokeLinejoin="round" strokeLinecap="round">
      <rect x={-125} y={-30} width={250} height={30} rx={12} fill="#3A3247" />
      <path d="M 112 -238 C 214 -246 214 -86 120 -84" fill="none" strokeWidth={40} />
      <path d="M 112 -238 C 214 -246 214 -86 120 -84" fill="none" stroke="#F4F1E8" strokeWidth={22} />
      <path d="M -108 -214 L -176 -250 L -160 -190 L -116 -150 Z" fill="#DDE3EA" />
      <path d="M -122 -30 L -104 -262 Q 0 -302 104 -262 L 122 -30 Z" fill="#FBFCFE" />
      <path d="M 70 -270 L 84 -34 L 118 -34 L 100 -262 Z" fill="#DDE3EA" stroke="none" />
      <path d="M -70 -284 Q 0 -318 70 -284" fill="#EE4266" />
      <circle cy={-314} r={13} fill="#EE4266" />
      <rect x={-98} y={-216} width={196} height={136} rx={16} fill={on ? "#16324F" : "#2A2533"} />
      {on ? <g transform="translate(0 -148)" stroke="none">{children}</g> : null}
      <circle cy={-56} r={10} fill={on ? (oscillate(time, { period: 1, amplitude: 1 }) > 0 ? "#3BCEAC" : "#8FF0D9") : "#6B6478"} strokeWidth={6} />
    </g>
  );
};

/** Two eyes and a smile: far too pleased with itself, until the review comes in. */
export const KettleFace = ({ blink = false, sad = false }: { blink?: boolean; sad?: boolean }) => (
  <g stroke="#7DF9E1" strokeWidth={13} strokeLinecap="round" fill="none">
    <path d={blink ? "M -52 -14 h 20 M 32 -14 h 20" : "M -42 -26 v 18 M 42 -26 v 18"} />
    <path d={sad ? "M -30 40 Q 0 14 30 40" : "M -34 18 Q 0 48 34 18"} />
  </g>
);

/** Words on a screen or a notice. */
export const Words = ({ y, size, color, children, weight = 800, anchor = "middle", x = 0 }: { y: number; size: number; color: string; children: ReactNode; weight?: number; anchor?: "start" | "middle"; x?: number }) => {
  const { type } = useStyle();
  return <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={color} fontFamily={type.display}>{children}</text>;
};

/** A notice that the kettle pushes into the room. Its tail points at 0,0, where the kettle's lid is. */
export const Notice = ({ at, width, height, children }: { at: number; width: number; height: number; children: ReactNode }) => {
  const { time } = useClock();
  const grow = motionAt(time, { from: 0, to: 1, at, duration: 0.35, ease: "overshoot" });
  if (grow <= 0) return null;
  return (
    <g transform={`scale(${grow})`}>
      <path d={`M -22 -44 L 0 0 L 26 -44 H ${width / 2 - 24} q 24 0 24 -24 V ${-height - 20} q 0 -24 -24 -24 H ${-width / 2 + 24} q -24 0 -24 24 V -68 q 0 24 24 24 Z`} fill="#16324F" stroke="#2B1B3D" strokeWidth={10} strokeLinejoin="round" />
      <g transform={`translate(0 ${-44 - height / 2})`}>{children}</g>
    </g>
  );
};
