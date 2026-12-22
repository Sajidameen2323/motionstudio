import { useEffect, useMemo } from "react";
import { Matrix4, Quaternion, Vector3 } from "three";
import { sculpt, sculptHead, type Body, type FigureDress, type FigurePart, type FigurePose } from "./design";
import type { V } from "./sculpt";
import { surface } from "../three/surface";
import { bodyOf, move, rigOf } from "./rig";

/** Colours of a figure, by part. Parts that are not named keep their usual colour. */
export type FigureColors = Partial<Record<FigurePart, string>>;
const COLORS: Record<FigurePart, string> = { skin: "#C09A7C", shirt: "#D9D3C2", trousers: "#6A6550", hair: "#1C1815", shoes: "#3A2A1E", dark: "#1A120E", cap: "#77714F", bag: "#8A7850", bandage: "#E6DFCE", white: "#CFCAC0", belt: "#33241A" };
const LOOKS: Partial<Record<FigurePart, Parameters<typeof surface>[1]>> = {
  skin: { rough: 0.62, soft: 1.1, grain: 0.012, stain: 0.1, bump: 0.05 }, hair: { rough: 0.55, grain: 0.01, stain: 0.3, bump: 0.25 }, shoes: { rough: 0.5, bump: 0.12 }, dark: { rough: 0.35, bump: 0 }, belt: { rough: 0.5, bump: 0.1 },
  shirt: { grain: 0.006, stain: 0.09, bump: 0.13, soft: 0.8 }, trousers: { grain: 0.007, stain: 0.16, bump: 0.16, soft: 0.4 }, bandage: { grain: 0.005, stain: 0.12, bump: 0.2, soft: 0.8 }, cap: { grain: 0.006, bump: 0.16 }, bag: { grain: 0.006, stain: 0.2, bump: 0.2 },
};

const heads = new Map<string, Body>();
const headOf = (dress: FigureDress, lids: number, cell: number): Body => {
  const key = JSON.stringify([dress, lids, cell]);
  const body = heads.get(key) ?? sculptHead(dress, lids, cell);
  heads.set(key, body);
  return body;
};

export interface FigureProps {
  /** Where it stands, in metres. */
  at?: V;
  /** Which way it faces, in radians. 0 is towards the viewer (+z). */
  turn?: number;
  /** Default 1, which is about 1.7 m. */
  size?: number;
  /** What the body does now: from `standing`, `strideAt`, `posesAt`, `figureMoves`, or your own. */
  pose?: FigurePose;
  /** Clothes and build: sleeve, cap, hat, bag, woman, old, glasses, jacket, girth, bandage. */
  dress?: FigureDress;
  /** Colours by part: skin, shirt, trousers, hair and so on. */
  cloth?: FigureColors;
  /** For everybody who moves: a pose near to what they do. The body is sculpted in it once and then follows the joints. Must not change over time. */
  rest?: FigurePose;
  /** Soot on clothes and skin, 0 to 1. */
  soot?: number;
  /** Metres per cell. 0.011 close, 0.02 far away. */
  cell?: number;
}

/**
 * A sculpted human figure for serious films, in the manner of a carved puppet: real proportions, folded cloth, hands with fingers, a simple face.
 * It carries feeling with back, hands and head. Its face does not hold in close-up and its mouth does not speak: keep it below a third of the frame.
 * Everybody who moves needs `rest`, or the cloth boils. Use it inside `Film3D`. For cartoon people who talk, use `Character`.
 * @capability figures
 * @preview figures
 * @example <Figure rest={standing} pose={{ ...standing, head: [0.5, 0, 0] }} dress={{ hat: true }} cloth={{ shirt: "#5F5B52" }} />
 */
export const Figure = ({ at = [0, 0, 0], turn = 0, size = 1, pose, rest, dress, cloth, soot = 0, cell = 0.011 }: FigureProps) => {
  const key = JSON.stringify([pose, dress, cell]), still = JSON.stringify([rest, dress, cell]);
  const moving = useMemo(() => {
    const [r, d, c] = JSON.parse(still) as [FigurePose | null, FigureDress | null, number];
    if (!r) return null;
    const rig = rigOf(r, d ?? {}, c);
    return { rig, body: bodyOf(rig) };
  }, [still]);
  // Without a resting pose the figure is sculpted in this very pose: exact, for people who stand still.
  const { body, head } = useMemo(() => {
    const [p, d, c] = JSON.parse(key) as [FigurePose | null, FigureDress | null, number];
    return moving ? { body: moving.body, head: move(moving.rig, p ?? {}, moving.body) } : sculpt(p ?? {}, d ?? {}, c);
  }, [key, moving]);
  useEffect(() => () => { for (const part of Object.values(body)) part.dispose(); }, [body]);
  const lids = Math.round((pose?.shut ?? 0.15) * 10) / 10;
  const face = headOf(dress ?? {}, lids, cell);
  const { r, u, f } = head.frame;
  const nod = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(...r), new Vector3(...u), new Vector3(...f)));
  const parts = (pieces: Body) => (Object.keys(pieces) as FigurePart[]).map((part) => <mesh key={part} geometry={pieces[part]} material={surface(cloth?.[part] ?? COLORS[part], { ...LOOKS[part], hold: "rest", ...(soot > 0 && part !== "hair" && part !== "dark" ? { soot: part === "skin" ? soot * 0.55 : part === "bandage" ? soot * 0.3 : soot } : {}) })} castShadow receiveShadow frustumCulled={false} />);
  return (
    <group position={[...at]} rotation={[0, turn, 0]} scale={size}>
      {parts(body)}
      <group position={[...head.at]} quaternion={nod}>{parts(face)}</group>
    </group>
  );
};
