import { Character, defineVideo, expressions, extendStyle, Stage, useFormat, useStyle } from "@motionstudio/engine";
import type { Beat, CharacterDesign, ExpressionName, FacingName, SceneInput, StylePack } from "@motionstudio/engine";
import { useEffect, useId, useLayoutEffect, useState, type ComponentType, type ReactNode } from "react";
import { Artifact, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";

const Label = ({ x, y, size = 30, children }: { x: number; y: number; size?: number; children: ReactNode }) => {
  const { palette, type } = useStyle();
  return <text x={x} y={y} textAnchor="middle" fontSize={size} fontFamily={type.body} fontWeight={type.bodyWeight} fill={palette.ink}>{children}</text>;
};

/** Everybody on one line in the same scale, so that heights and shapes can be compared, over the colours of the style. */
const cast = (pack: StylePack) => {
  const Cast = () => {
    const { width } = useFormat();
    const { palette, type } = useStyle();
    const people = Object.entries(pack.characters);
    const colours = [palette.background, palette.surface, palette.ink, palette.muted, palette.accent, ...palette.series];
    const step = width / (people.length + 1);
    return (
      <Stage>
        <text x={60} y={96} fontSize={64} fontFamily={type.display} fontWeight={type.displayWeight} fill={palette.ink}>{pack.title}</text>
        {people.map(([name, design], i) => (
          <g key={name}>
            <Character design={design} x={step * (i + 1)} y={880} scale={Math.min(0.85, step / 480)} />
            <Label x={step * (i + 1)} y={940}>{name}</Label>
          </g>
        ))}
        {colours.map((colour, i) => <rect key={i} x={60 + i * 90} y={980} width={80} height={60} fill={colour} stroke={palette.ink} strokeWidth={2} />)}
      </Stage>
    );
  };
  return Cast;
};

const SIDES: FacingName[] = ["side-left", "left", "front", "right", "side-right"];
const FACES = Object.keys(expressions) as ExpressionName[];

/** One character from every side, and with every face. */
const portrait = (name: string, design: CharacterDesign) => {
  // Only the natural build can be seen from behind.
  const sides: FacingName[] = design.build === "natural" ? [...SIDES, "back"] : SIDES;
  const step = 1900 / sides.length;
  const Portrait = () => (
    <Stage>
      {sides.map((facing, i) => (
        <g key={facing}>
          <Character design={design} x={10 + step * (i + 0.5)} y={500} scale={0.46} acting={[{ at: 0, facing }]} />
          <Label x={10 + step * (i + 0.5)} y={545} size={24}>{i === 2 ? `${name}, ${facing}` : facing}</Label>
        </g>
      ))}
      {FACES.map((expression, i) => (
        <g key={expression}>
          <Character design={design} x={85 + i * 159} y={985} scale={0.36} acting={[{ at: 0, expression }]} />
          <Label x={85 + i * 159} y={1030} size={22}>{expression}</Label>
        </g>
      ))}
    </Stage>
  );
  return Portrait;
};

const START = 0.4;
/** Time after the last beat, so that it can be seen to its end. */
const REST = 1.8;
const acted = (name: string, design: CharacterDesign, move: string, beats: readonly Beat[]) => {
  const Move = () => {
    const { width } = useFormat();
    return (
      <Stage>
        <Character design={design} x={width / 2} y={940} scale={0.95} acting={beats} />
        <Label x={width / 2} y={1020} size={36}>{`${name}: ${move}`}</Label>
      </Stage>
    );
  };
  return Move;
};

const idOf = (...parts: string[]) => parts.join("-").replaceAll(/(?<=[a-z0-9])(?=[A-Z])/g, "-").toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "");

/** Two short numbers of a long text. */
const digest = (text: string): string => {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
};
/** What is on the page now. React numbers its ids in the order of work, which differs from run to run, so they are counted anew. */
const pageNow = (): string => {
  const ids = new Map<string, number>();
  const text = document.body.innerHTML.replaceAll(/localhost:\d+/g, "localhost").replace(/_r_[0-9a-z]+_/g, (id) => { const known = ids.get(id) ?? ids.size; ids.set(id, known); return `_r${known}_`; });
  // What is painted and not written, 3D and film, cannot be compared like this.
  return `${/<(canvas|video|iframe)\b/.test(text) ? "painted " : ""}${digest(text)}`;
};
/** Reports a fingerprint of every frame, so that `ms pack <name> sheet` draws only the scenes that look different from before. */
const Marks = ({ scene }: { scene: string }) => {
  const frame = useCurrentFrame();
  // Some styles draw a scene twice, one print over the other.
  const id = useId().replaceAll(/\W/g, "");
  const [seen, setSeen] = useState<{ frame: number; mark: string } | null>(null);
  const [wait, setWait] = useState<number | null>(null);
  useLayoutEffect(() => {
    const handle = delayRender(`Fingerprint of frame ${frame}`);
    let open = true;
    // Fonts and measured texts settle first.
    // eslint-disable-next-line no-restricted-globals -- Waits, and nothing of the picture depends on how long.
    void document.fonts.ready.then(() => setTimeout(() => {
      if (!open) return;
      setSeen({ frame, mark: pageNow() });
      setWait(handle);
    }, 0));
    return () => { open = false; continueRender(handle); };
  }, [frame]);
  useEffect(() => { if (wait !== null) continueRender(wait); }, [wait]);
  return seen?.frame === frame ? <Artifact filename={`motionstudio-mark/${scene}-${id}-${frame}.txt`} content={JSON.stringify({ scene, frame, mark: seen.mark })} /> : null;
};
const marked = (id: string, Scene: ComponentType) => {
  const Marked = () => <><Scene />{getInputProps().marks === true ? <Marks scene={id} /> : null}</>;
  return Marked;
};

/** Only every fifth frame is compared. With scenes of whole sixths of a second it is the same five in every sheet, whatever comes before. */
const inFives = (scene: SceneInput): SceneInput => ({
  ...scene, component: marked(scene.id, scene.component),
  seconds: typeof scene.seconds === "number" ? Math.ceil(scene.seconds * 6 - 0.001) / 6 : scene.seconds,
});

/** Everything in a pack as one silent film: the cast, each character, each move, each picture. */
export const sheetOf = (pack: StylePack) => {
  const people = Object.entries(pack.characters);
  const scenes: SceneInput[] = [
    ...(people.length > 0 ? [{ id: "cast", seconds: 2, component: cast(pack) }] : []),
    ...people.map(([name, design]) => ({ id: idOf("who", name), seconds: 2, component: portrait(name, design) })),
    ...people.flatMap(([name, design]) => Object.entries(pack.moves[name] ?? {}).map(([move, play]) => {
      const beats = play(START);
      return { id: idOf("move", name, move), seconds: Math.max(...beats.map(({ at }) => at)) + REST, component: acted(name, design, move, beats) };
    })),
    ...Object.entries(pack.pictures).map(([name, picture]) => ({ id: idOf("picture", name), ...(typeof picture === "function" ? { seconds: 3, component: picture } : picture) })),
  ];
  return defineVideo({ id: "sheet", style: extendStyle(pack.style, { transition: { type: "cut" } }), scenes: scenes.map(inFives) });
};
