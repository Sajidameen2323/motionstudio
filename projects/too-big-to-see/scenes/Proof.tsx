import { asset, motionAt, Scene3D, Sound, useClock, useCue, useFormat, useStyle } from "@motionstudio/engine";
import { Img } from "remotion";
import type { CSSProperties, ReactNode } from "react";
import { Field, inFrame } from "./Field";
import { FloodMap, MAP } from "./FloodMap";
import { Label } from "./Label";
import { STRIPE, TOP } from "./page";
import { frameOne } from "./sandView";
import { Spoken } from "./Spoken";

const SERIF = "Georgia, 'Times New Roman', serif";
/** The page of 1923 carries his real title, name and year. We do not have his page, so its lines are only grey rows: nobody shall take them for his words. */
const ROWS = Array.from({ length: 25 }, (_, row) => {
  const words: number[] = [];
  for (let left = row === 24 ? 330 : 888, k = 0; left > 30; k++) {
    const word = Math.min(left, 26 + ((row * 37 + k * 53 + ((row * k * 7) % 29) * 5) % 78));
    words.push(word);
    left -= word + 9;
  }
  return words;
});
const Rows = ({ from = 0, count, top, left, width, step, tone = "#444444" }: { from?: number; count: number; top: number; left: number; width: number; step: number; tone?: string }) => (
  <div style={{ position: "absolute", left, top, width, filter: `blur(${step * 0.075}px)` }}>
    {ROWS.slice(from, from + count).map((words, i) => (
      <div key={i} style={{ height: step, display: "flex", alignItems: "center", gap: (9 * width) / 888, overflow: "hidden" }}>
        {words.map((word, k) => <div key={k} style={{ width: (word * width) / 888, flex: "none", height: step * 0.32, background: tone, opacity: 0.62 + 0.09 * ((k + i) % 4) }} />)}
      </div>
    ))}
  </div>
);

/** Something flat that falls on the desk: it comes from above, turns a little, and lies still. */
const Fallen = ({ at, x, y, turn, width, height, children, style }: { at: number; x: number; y: number; turn: number; width: number; height: number; children?: ReactNode; style?: CSSProperties }) => {
  const { time } = useClock();
  if (time < at - 0.17) return null;
  const down = motionAt(time, { from: 0, to: 1, at: at - 0.17, duration: 0.17, ease: "exit" });
  const rest = motionAt(time, { from: 1, to: 0, at, duration: 0.28 });
  const air = 1 - down;
  return (
    <div style={{ position: "absolute", left: x - width / 2, top: y - height / 2, width, height, opacity: Math.min(1, down * 3), transform: `translate(${-30 * air}px, ${-120 * air}px) rotate(${turn + 5 * air + 0.5 * rest}deg) scale(${1 + 0.24 * air + 0.004 * rest})`, boxShadow: `${4 + 50 * air}px ${7 + 90 * air}px ${16 + 80 * air}px rgba(0,0,0,${0.62 - 0.25 * air})`, ...style }}>
      {children}
    </div>
  );
};

const Sheet = ({ tone = 1, children }: { tone?: number; children?: ReactNode }) => (
  <div style={{ position: "absolute", inset: 0, overflow: "hidden", filter: `grayscale(1) brightness(${tone})` }}>
    <Img src={asset("paper.jpg")} style={{ position: "absolute", width: "100%", height: "100%" }} />
    {children}
  </div>
);

/** A soft pencil, pressed hard: from one point to another, in the pixels of the desk. */
const Stroke = ({ at, seed, from: [x0, y0], to: [x1, y1], seconds = 0.22 }: { at: number; seed: number; from: readonly [number, number]; to: readonly [number, number]; seconds?: number }) => {
  const { time } = useClock();
  const drawn = motionAt(time, { from: 0, to: 1, at, duration: seconds, ease: "move" });
  if (drawn <= 0) return null;
  const w = (k: number) => Math.sin(seed * 12.9 + k * 4.7) * 7;
  const p = (k: number, i: number) => `${x0 + (x1 - x0) * k + w(i)} ${y0 + (y1 - y0) * k + w(i + 3)}`;
  const d = `M ${p(0, 1)} C ${p(0.25, 2)}, ${p(0.45, 3)}, ${p(0.62, 4)} S ${p(0.9, 5)}, ${p(1, 6)}`;
  return (
    <>
      <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawn} stroke="#0d0d0e" strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.82} filter="url(#pencil)" />
      <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawn} stroke="#0d0d0e" strokeWidth={3.5} fill="none" transform="translate(0 5)" opacity={0.6} filter="url(#pencil)" />
    </>
  );
};

/** Where the view rests, and how close: the middle of the picture on the desk. Each phrase has its own place. */
interface View { at: number; seconds: number; x: number; y: number; zoom: number; turn: number }

/** The map lies here. */
const MAP_AT = { x: 560, y: 900, turn: -2 };

/** The third print: exactly the first frame of the film, with a white border. */
const PRINT = { x: 548, y: 930, turn: -2.4, wide: 700, border: 30 };

export const Proof = () => {
  const { width, height } = useFormat();
  const { type } = useStyle();
  const { time } = useClock();
  const cues = {
    geologist: useCue("a geologist"), flood: useCue("giant flood"), experts: useCue("experts"), fought: useCue("fought"), decades: useCue("decades"), torn: useCue("torn"), northwest: useCue("Northwest"), what: useCue("What helped"),
    photographs: useCue("Photographs"), from: useCue("from the air"), air: useCue("air."), proof: useCue("The proof"), along: useCue("along"), see: useCue("see."),
  };
  const enter = { at: cues.air + 0.12, seconds: cues.along - 0.25 - cues.air - 0.12 };
  const inside = motionAt(time, { from: 0, to: 1, at: enter.at, duration: enter.seconds, ease: "move" });
  const wave = { at: cues.see + 0.62 };

  const heard = (
    <>
      <Sound src={asset("pencil.wav")} at={cues.experts} volume={0.3} />
      <Sound src={asset("pencil.wav")} at={cues.experts + 0.3} volume={0.28} rate={0.9} />
      <Sound src={asset("paper-3.wav")} at={cues.flood - 0.04} volume={0.32} rate={0.92} />
      <Sound src={asset("paper-2.wav")} at={cues.decades + 0.04} volume={0.28} rate={0.85} />
      <Sound src={asset("paper-1.wav")} at={cues.photographs + 0.06} volume={0.3} />
      <Sound src={asset("paper-2.wav")} at={cues.from - 0.02} volume={0.28} />
      <Sound src={asset("paper-3.wav")} at={cues.air - 0.02} volume={0.32} />
      <Sound src={asset("wave.wav")} at={wave.at} volume={0.45} />
    </>
  );

  if (inside >= 1) {
    const lit = cues.along - 0.02;
    const wet = time - wave.at;
    // The sheet slides in, hesitates, and runs back.
    const sheet = -1.45 + 2.85 * motionAt(wet, { from: 0, to: 1, at: 0, duration: 1.05, ease: "enter" }) - 3.0 * motionAt(wet, { from: 0, to: 1, at: 0.95, duration: 1.5, ease: "move" });
    const reached = -1.45 + 2.85 * motionAt(wet, { from: 0, to: 1, at: 0, duration: 1.05, ease: "enter" });
    const view = frameOne(Math.min(time, wave.at + 0.6), lit);
    const there = inFrame(view, [view.truck.x, view.truck.y, 0], { width, height });
    const shell = [(there.x - width / 2) / (height / 2), 1 - there.y / (height / 2)] as const;
    const dark = motionAt(time, { from: 0, to: 1, at: wave.at + 3.28, duration: 0.85, ease: "move" });
    const title = motionAt(time, { from: 0, to: 1, at: wave.at + 1.0, duration: 0.6 });
    return (
      <>
        <Scene3D background="#0B0C0D">
          <Field width={width} height={height} shellAt={shell} view={{ ...view, time, sheet: wet < 0 ? -9 : sheet, reached: wet < 0 ? -9 : reached, shell: wet > 0.4 ? 1 : 0, truck: { ...view.truck, lamps: view.truck.lamps * (wet > 0.35 ? 0 : 1), dust: wet > 0 ? 0 : view.truck.dust, ...(wet > 0.4 ? { x: -9e4 } : {}) } }} />
        </Scene3D>
        <div style={{ position: "absolute", inset: "0 0 auto 0", height: 900, opacity: title, background: "linear-gradient(rgba(20,8,4,0.55), rgba(20,8,4,0.42) 55%, rgba(20,8,4,0))" }} />
        <div style={{ position: "absolute", left: 60, right: 60, top: 330, textAlign: "center", opacity: title, transform: `translateY(${14 * (1 - title)}px)`, color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 700, fontSize: 132, lineHeight: 0.98, letterSpacing: "-0.045em", textShadow: "0 3px 30px rgba(30,10,0,0.5)" }}>Too Big<br />to See</div>
        <div style={{ position: "absolute", inset: 0, background: "#000000", opacity: dark }} />
        <Spoken />
        {heard}
      </>
    );
  }

  // The desk, seen from straight above. The view goes where the words go, and sinks into the last print at the end.
  const views: View[] = [
    { at: 0, seconds: 0.01, x: 540, y: 960, zoom: 1, turn: 0 },
    { at: 0.45, seconds: 1.0, x: 540, y: 560, zoom: 1.16, turn: 0 },
    { at: cues.geologist - 0.25, seconds: 0.7, x: 540, y: 590, zoom: 1.6, turn: -1.5 },
    { at: cues.flood - 0.35, seconds: 0.7, x: MAP_AT.x, y: MAP_AT.y + 60, zoom: 0.98, turn: 2 },
    { at: cues.torn, seconds: 1.5, x: MAP_AT.x - 10, y: MAP_AT.y + 66, zoom: 1.05, turn: 2.6 },
    { at: cues.experts - 0.42, seconds: 0.55, x: 540, y: 960, zoom: 0.9, turn: 0 },
    { at: cues.decades - 0.1, seconds: 0.8, x: 500, y: 985, zoom: 1.22, turn: 3 },
    { at: cues.what + 0.1, seconds: 1.2, x: 500, y: 960, zoom: 1.32, turn: 3 },
    { at: cues.photographs - 0.28, seconds: 0.5, x: 540, y: 985, zoom: 0.86, turn: 0 },
  ];
  const see = { x: 540, y: 960, zoom: 1, turn: 0 };
  for (const view of views) {
    const k = motionAt(time, { from: 0, to: 1, at: view.at, duration: view.seconds, ease: "move" });
    see.x += (view.x - see.x) * k; see.y += (view.y - see.y) * k; see.zoom *= (view.zoom / see.zoom) ** k; see.turn += (view.turn - see.turn) * k;
  }
  const full = width / (PRINT.wide - 2 * PRINT.border);
  if (inside > 0) {
    // The place of the print in the picture moves evenly to the middle, so that it ends exactly on the frame.
    const zoom = see.zoom * (full / see.zoom) ** inside;
    const left = 1 - inside;
    see.x = PRINT.x + ((see.x - PRINT.x) * see.zoom * left) / zoom; see.y = PRINT.y + ((see.y - PRINT.y) * see.zoom * left) / zoom;
    see.zoom = zoom; see.turn = -PRINT.turn * inside;
  }
  const year = Math.round(1923 + 33 * motionAt(time, { from: 0, to: 1, at: cues.experts, duration: cues.decades + 0.4 - cues.experts, ease: "move" }));
  const photo = (file: string) => (
    <>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #f1f1ef, #d9d9d6)" }} />
      <Img src={asset(file)} style={{ position: "absolute", left: PRINT.border, top: PRINT.border, width: `calc(100% - ${2 * PRINT.border}px)`, height: `calc(100% - ${2 * PRINT.border}px)`, objectFit: "cover" }} />
    </>
  );
  const tall = ((PRINT.wide - 2 * PRINT.border) * height) / width + 2 * PRINT.border;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#0B0C0D" }}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: "0 0", transform: `translate(${width / 2}px, ${height / 2}px) scale(${see.zoom}) rotate(${see.turn}deg) translate(${-see.x}px, ${-see.y}px)` }}>
          <Img src={asset("desk.jpg")} style={{ position: "absolute", left: -260, top: -260, width: 1600, height: 2440 }} />
          <div style={{ position: "absolute", left: 0, top: 0, width, height: 1920, boxShadow: "6px 10px 30px rgba(0,0,0,0.6)" }}>
            <Sheet>
              <div style={{ position: "absolute", left: 200, right: 200, top: 290, textAlign: "center", fontFamily: SERIF, color: "#141414" }}>
                <div style={{ fontSize: 54, lineHeight: 1.14, letterSpacing: "0.01em" }}>THE CHANNELED SCABLANDS OF THE COLUMBIA PLATEAU</div>
                <div style={{ fontSize: 36, lineHeight: 1.1, marginTop: 22, letterSpacing: "0.06em" }}>J HARLEN BRETZ</div>
                <div style={{ fontSize: 30, marginTop: 26, fontStyle: "italic" }}>The Journal of Geology, 1923</div>
              </div>
              <Rows count={25} top={TOP} left={96} width={888} step={STRIPE} />
            </Sheet>
          </div>
          <Fallen at={cues.flood - 0.04} x={MAP_AT.x} y={MAP_AT.y} turn={MAP_AT.turn} width={MAP.width} height={MAP.height}><Sheet tone={0.96}><FloodMap serif={SERIF} drawn={motionAt(time, { from: 0, to: 1, at: cues.flood + 0.3, duration: cues.northwest + 0.35 - cues.flood - 0.3, ease: "move" })} /></Sheet></Fallen>
              <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
                <filter id="pencil" x="-5%" y="-300%" width="110%" height="700%"><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves={2} seed={4} result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.4" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter>
                <Stroke at={cues.geologist + 0.32} seed={8} from={[366, 550]} to={[716, 546]} seconds={0.3} />
                <Stroke at={cues.experts} seed={1} from={[70, 690]} to={[1000, 1660]} seconds={0.3} />
                <Stroke at={cues.experts + 0.3} seed={4} from={[1010, 700]} to={[80, 1640]} seconds={0.28} />
              </svg>
          <Fallen at={cues.experts + 0.6} x={300} y={1290} turn={-11} width={768} height={1040}><Sheet tone={0.9}><Rows from={1} count={20} top={130} left={64} width={640} step={40} /></Sheet></Fallen>
          <Fallen at={cues.fought + 0.26} x={820} y={820} turn={9} width={768} height={1040}><Sheet tone={0.97}><Rows from={4} count={20} top={130} left={64} width={640} step={40} /></Sheet></Fallen>
          <Fallen at={cues.fought + 0.46} x={760} y={1420} turn={-5} width={768} height={1040}><Sheet tone={0.88}><Rows from={2} count={20} top={130} left={64} width={640} step={40} /></Sheet></Fallen>
          <Fallen at={cues.decades + 0.04} x={500} y={960} turn={-3} width={860} height={1160}>
            <Sheet tone={0.94}>
              <Rows from={2} count={5} top={110} left={64} width={640} step={34} />
              <div style={{ position: "absolute", left: 70, right: 70, top: 440, fontFamily: SERIF, fontSize: 62, lineHeight: 1.22, color: "#101010" }}>“leisurely streams with normal discharge”</div>
              <div style={{ position: "absolute", left: 70, top: 690, fontFamily: SERIF, fontStyle: "italic", fontSize: 32, color: "#1c1c1c" }}>Richard Foster Flint, 1938</div>
              <Rows from={4} count={9} top={790} left={64} width={640} step={34} />
            </Sheet>
          </Fallen>
          <Fallen at={cues.photographs + 0.06} x={330} y={760} turn={-8} width={620} height={840}>{photo("print-1.jpg")}</Fallen>
          <Fallen at={cues.from - 0.02} x={800} y={1180} turn={6} width={560} height={940}>{photo("print-2.jpg")}</Fallen>
          <Fallen at={cues.air - 0.02} x={PRINT.x} y={PRINT.y} turn={PRINT.turn} width={PRINT.wide} height={tall}>{photo("print-3.jpg")}</Fallen>
        </div>
        <div style={{ position: "absolute", inset: 0, opacity: 1 - inside, background: "radial-gradient(ellipse at 40% 42%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.42))" }} />
      </div>
      {time < cues.photographs ? (
        <div style={{ position: "absolute", left: 78, top: 96, color: time > 1.2 ? "#FFFFFF" : "#FFFFFF", opacity: Math.max(motionAt(time, { from: 0, to: 1, at: 0.35, duration: 0.2 }) * motionAt(time, { from: 1, to: 0, at: cues.flood - 0.5, duration: 0.25 }), motionAt(time, { from: 0, to: 1, at: cues.experts - 0.3, duration: 0.2 })) * (1 - motionAt(time, { from: 0, to: 1, at: cues.what, duration: 0.25 })), fontFamily: `"${type.display}"`, fontWeight: 700, fontSize: 150, lineHeight: 1, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", background: "#0B0C0D", padding: "14px 30px 22px" }}>{year}</div>
      ) : null}
      <Label at={cues.photographs + 0.1} until={enter.at + 0.35} note="Drawn from USGS elevation data" />
      <Spoken plate={1 - inside} />
      {heard}
    </>
  );
};
