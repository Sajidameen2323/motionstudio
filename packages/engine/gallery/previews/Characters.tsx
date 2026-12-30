import { actions, asset, Character, expressions, extendCharacter, gestures, PictureCharacter, Stage, useStyle } from "@motionstudio/engine";
import type { ActionName, CharacterDesign, ExpressionName, GestureName } from "@motionstudio/engine";

const label = (x: number, y: number, text: string) => (
  <text x={x} y={y} textAnchor="middle" fontSize={26}>{text}</text>
);

const cast: CharacterDesign[] = [
  extendCharacter("juno", {
    id: "kit", hair: "curls",
    colors: { skin: "#7A4630", hair: "#4A2C3A", top: "#F76F53", trim: "#FFE08A", bottom: "#23648C", shoes: "#FFFDF7" },
    proportions: { head: 1.05, bodyWidth: 0.86, bodyHeight: 0.78, legs: 0.8, arms: 0.9 },
    face: { eyes: 1.12, freckles: false }, outfit: { pattern: "plain", collar: "crew", pencil: false },
  }),
  extendCharacter("otto", {
    id: "ravi", hair: "short",
    colors: { skin: "#B06E45", hair: "#33212E", top: "#FFFDF7", trim: "#EE4266", bottom: "#33415E" },
    proportions: { headHeight: 1, headWidth: 1, bodyWidth: 1.05, legs: 1.25, belly: 0.4, limbs: 1 },
    face: { glasses: "square", facialHair: "beard", nose: "round" }, outfit: { pattern: "tie" },
  }),
  extendCharacter("bea", {
    id: "lin", hair: "bob",
    colors: { skin: "#F3C6A0", hair: "#1F2A44", top: "#B79CED", trim: "#FFFDF7", bottom: "#540D6E", shoes: "#2B1B3D" },
    proportions: { bodyWidth: 0.84, belly: 0, limbs: 0.86, legs: 1.2, headWidth: 1 },
    face: { nose: "button" }, outfit: { pattern: "stripe" },
  }),
];

/** The natural build with clothes of its own. */
const poet = extendCharacter("arun", {
  id: "poet", hair: "topknot",
  colors: { skin: "#E3A56F", top: "#1E8A72", trim: "#F5B921", bottom: "#FFF3D6", shoes: "#7A3B22" },
  face: { facialHair: "moustache", mark: "namam", earrings: "hoops" }, outfit: { pattern: "shawl", bottom: "dhoti", shoes: "sandals", chain: true, bangles: true },
});

export const Characters = () => (
  <Stage>
    {(["arun", "mira", poet, "juno", "otto", "bea", ...cast] as const).map((design, i) => {
      const id = typeof design === "string" ? design : design.id;
      return (
        <g key={id}>
          <Character design={design} x={120 + i * 210} y={900} scale={0.6} acting={[{ at: 0.4, expression: "happy" }]} />
          {label(120 + i * 210, 975, id)}
        </g>
      );
    })}
  </Stage>
);

const place = (i: number) => ({ x: 160 + (i % 6) * 320, y: i < 6 ? 480 : 1000 });

export const Expressions = () => (
  <Stage>
    {(Object.keys(expressions) as ExpressionName[]).map((name, i) => {
      const { x, y } = place(i);
      return (
        <g key={name}>
          <Character design={i % 2 ? "mira" : "arun"} x={x} y={y} scale={0.56} acting={[{ at: 0.3, expression: name }]} />
          {label(x, y + 48, name)}
        </g>
      );
    })}
  </Stage>
);

export const Gestures = () => (
  <Stage>
    {(Object.keys(gestures) as GestureName[]).map((name, i) => {
      const [x, y] = [170 + (i % 6) * 316, 320 + Math.floor(i / 6) * 350];
      return (
        <g key={name}>
          <Character design={i % 2 ? "mira" : "arun"} x={x} y={y - 8} scale={0.4} acting={[{ at: 0.3, gesture: name }]} />
          {label(x, y + 28, name)}
        </g>
      );
    })}
  </Stage>
);

export const Actions = () => (
  <Stage>
    {(Object.keys(actions) as ActionName[]).map((name, i) => (
      <g key={name}>
        <Character design={i % 2 ? "mira" : "arun"} x={130 + i * 236} y={480} scale={0.5} acting={[{ at: 0.2, action: name }]} />
        {label(130 + i * 236, 530, name)}
      </g>
    ))}
    <Character design="arun" x={160} y={1010} scale={0.56} acting={[{ at: 0, walkTo: 800 }]} />
    <Character design="mira" x={1760} y={1010} scale={0.56} acting={[{ at: 0, walkTo: 1120 }]} />
  </Stage>
);

const robot = {
  calm: { src: asset("robot.svg"), mouth: { x: 0.5, y: 0.362, width: 0.16, cover: "#FFF8E7" } },
  happy: { src: asset("robot-happy.svg"), talking: asset("robot-talking.svg") },
};

/** The same three pictures throughout: standing, talking with a drawn mouth, walking, and swapped. */
export const Pictures = () => {
  const { palette } = useStyle();
  const size = { y: 880, height: 560, width: 420 };
  return (
    <Stage>
      <PictureCharacter pictures={robot} x={260} {...size} />
      <PictureCharacter pictures={robot} x={720} {...size} speaker="narrator" />
      <PictureCharacter pictures={robot} x={1400} {...size} acting={[{ at: 0, walkTo: 1060 }]} />
      <PictureCharacter pictures={robot} x={1660} {...size} acting={[{ at: 0.3, picture: "happy", action: "jump" }]} speaker="narrator" />
      <rect y={960} width={1920} height={120} fill={palette.ink} />
      {["still", "drawn mouth", "walking", "swap and jump"].map((name, i) => (
        <text key={name} x={[260, 720, 1180, 1660][i]} y={1032} textAnchor="middle" fontSize={30} fill={palette.surface}>{name}</text>
      ))}
    </Stage>
  );
};
