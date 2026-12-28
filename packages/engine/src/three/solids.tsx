import { getBoundingBox } from "@remotion/paths";
import { useMemo, type ReactNode } from "react";
import {
  BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, IcosahedronGeometry, SphereGeometry,
  Path, Shape, TorusGeometry, type BufferGeometry, type Vector2,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import bigShoulders from "../../fonts/big-shoulders.json";
import bricolage from "../../fonts/bricolage-grotesque.json";
import fredoka from "../../fonts/fredoka.json";
import grandstander from "../../fonts/grandstander.json";
import lexend from "../../fonts/lexend.json";
import libreFranklin from "../../fonts/libre-franklin.json";
import literata from "../../fonts/literata.json";
import marcellus from "../../fonts/marcellus.json";
import shantell from "../../fonts/shantell-sans.json";
import syne from "../../fonts/syne.json";
import unbounded from "../../fonts/unbounded.json";
import { finite, MotionStudioError, pick } from "../core/errors";
import { useClock, useStagger } from "../core/hooks";
import { motionAt } from "../core/motion";
import { oscillate } from "../core/principles";
import type { Duration, Gap } from "../core/tokens";
import type { ShapeArt } from "../objects/artwork";
import { useStyle } from "../styles/context";
import type { Vec3 } from "./view";

interface Surface {
  roughness: number;
  metalness: number;
  clearcoat?: number;
  opacity?: number;
  /** Share of its own colour that it gives off. */
  glow?: number;
}

/**
 * Surfaces for 3D objects.
 * - `matte`: clay or paper.
 * - `plastic`: a clear highlight. Toys and products.
 * - `metal`: reflects the studio around it.
 * - `glass`: see-through with sharp highlights.
 * - `glow`: gives off its own light, for suns and screens. It does not light up other objects.
 * @capability 3d
 * @preview three-d-light
 * @example <Solid shape="ball" finish="metal" color="#C9CED6" />
 */
export const finishes = {
  matte: { roughness: 0.95, metalness: 0 },
  plastic: { roughness: 0.38, metalness: 0, clearcoat: 0.6 },
  metal: { roughness: 0.3, metalness: 0.82 },
  glass: { roughness: 0.04, metalness: 0, clearcoat: 1, opacity: 0.32 },
  glow: { roughness: 1, metalness: 0, glow: 1 },
} satisfies Record<string, Surface>;

export type FinishName = keyof typeof finishes;

const material = (name: FinishName, color: string) => {
  const { roughness, metalness, clearcoat = 0, opacity = 1, glow = 0 } = pick<Surface>(finishes, name, "finish");
  return (
    <meshPhysicalMaterial
      color={glow > 0 ? "#000000" : color} emissive={glow > 0 ? color : "#000000"} emissiveIntensity={glow}
      roughness={roughness} metalness={metalness} clearcoat={clearcoat} clearcoatRoughness={0.15} envMapIntensity={metalness > 0 ? 2 : 1}
      transparent={opacity < 1} opacity={opacity} side={opacity < 1 ? DoubleSide : 0} depthWrite={opacity === 1}
    />
  );
};

const radians = ([x, y, z]: Vec3): [number, number, number] => [(x * Math.PI) / 180, (y * Math.PI) / 180, (z * Math.PI) / 180];

/**
 * Basic 3D bodies, one unit across unless `size` says otherwise.
 * @capability 3d
 * @preview three-d-light
 * @example <Solid shape="capsule" />
 */
export const solids = {
  box: ([w, h, d], round) => (round > 0 ? new RoundedBoxGeometry(w, h, d, 5, Math.min(round, Math.min(w, h, d) / 2)) : new BoxGeometry(w, h, d)),
  ball: ([w, h, d]) => new SphereGeometry(0.5, 64, 40).scale(w, h, d),
  cylinder: ([w, h, d]) => new CylinderGeometry(0.5, 0.5, 1, 64).scale(w, h, d),
  cone: ([w, h, d]) => new ConeGeometry(0.5, 1, 64).scale(w, h, d),
  ring: ([w, h, d]) => new TorusGeometry(0.4, 0.1, 28, 80).scale(w, h, d),
  capsule: ([w, h, d]) => new CapsuleGeometry(0.25, 0.5, 14, 36).scale(w, h, d),
  gem: ([w, h, d]) => new IcosahedronGeometry(0.5, 0).scale(w, h, d),
} satisfies Record<string, (size: Vec3, round: number) => BufferGeometry>;

export type SolidName = keyof typeof solids;

interface SurfaceProps {
  /** Centre, in 3D units: right, up, towards the viewer. Default [0, 0, 0]. */
  position?: Vec3;
  /** Degrees around each axis. Default [0, 0, 0]. */
  rotation?: Vec3;
  /** Default: the style's accent. */
  color?: string;
  /** Default "plastic". */
  finish?: FinishName;
}

const Body = ({ geometry, position = [0, 0, 0], rotation = [0, 0, 0], color, finish = "plastic" }: SurfaceProps & { geometry: BufferGeometry }) => {
  const { palette } = useStyle();
  const solid = finish !== "glass" && finish !== "glow";
  return (
    <mesh geometry={geometry} position={[...position]} rotation={radians(rotation)} castShadow={solid} receiveShadow={solid}>
      {material(finish, color ?? palette.accent)}
    </mesh>
  );
};

export interface SolidProps extends SurfaceProps {
  /** Which body. */
  shape: SolidName;
  /** Width, height and depth, or one number for all three. Default 1. */
  size?: number | Vec3;
  /** Radius of a box's edges. Default 0.08. */
  round?: number;
}

/**
 * A 3D body with a finished surface. Use inside `Scene3D`.
 * @capability 3d
 * @preview three-d-light
 * @example <Solid shape="box" size={[2, 1, 1]} color={palette.accent} position={[0, 0.5, 0]} />
 */
export const Solid = ({ shape, size = 1, round = 0.08, ...surface }: SolidProps) => {
  const [w, h, d] = typeof size === "number" ? [size, size, size] : size;
  if (!(finite(w, "Solid width") > 0 && finite(h, "Solid height") > 0 && finite(d, "Solid depth") > 0)) {
    throw new MotionStudioError(`Solid \`size\` must be above 0, got ${[w, h, d].join(", ")}.`);
  }
  const geometry = useMemo(() => pick<(size: Vec3, round: number) => BufferGeometry>(solids, shape, "solid")([w, h, d], round), [shape, w, h, d, round]);
  return <Body geometry={geometry} {...surface} />;
};

const extruded = (shapes: Shape[], scale: number, depth: number, bevel: number, align: "center" | "left" | "none") => {
  const geometry = new ExtrudeGeometry(shapes, {
    depth: depth / scale, curveSegments: 10, bevelEnabled: bevel > 0, bevelThickness: bevel / scale, bevelSize: (bevel * 0.7) / scale,
    bevelOffset: (-bevel * 0.35) / scale, bevelSegments: 4,
  });
  geometry.scale(scale, scale, scale);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox ?? { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
  return { geometry: geometry.translate({ center: -(min.x + max.x) / 2, left: -min.x, none: 0 }[align], 0, -(min.z + max.z) / 2), min, max };
};

/** Leaves out corners that are closer together than the bevel is wide. There the bevel would fold over itself and tear the face. */
const calm = (shapes: readonly Shape[], gap: number): Shape[] => {
  const thin = (points: Vector2[]) => {
    const [x, y] = [points.map((point) => point.x), points.map((point) => point.y)];
    const least = Math.min(gap, Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)) / 16);
    const kept: Vector2[] = [];
    for (const point of points) if (!kept.at(-1) || point.distanceTo(kept.at(-1) ?? point) > least) kept.push(point);
    while (kept.length > 3 && kept[0] && kept.at(-1)?.distanceTo(kept[0]) as number <= least) kept.pop();
    return kept.length > 2 ? kept : points;
  };
  return shapes.map((shape) => {
    const made = new Shape(thin(shape.getPoints(10)));
    made.holes = shape.holes.map((hole) => new Path(thin(hole.getPoints(10))));
    return made;
  });
};

const outlines = [bigShoulders, bricolage, fredoka, grandstander, lexend, libreFranklin, literata, marcellus, shantell, syne, unbounded];
const fonts = new Map<string, Font>(outlines.map((data) => [data.familyName, new Font(data as unknown as FontData)]));
const letters: Record<string, Record<string, { ha: number }>> = Object.fromEntries(outlines.map(({ familyName, glyphs }) => [familyName, glyphs]));
const resolutions = new Map<string, number>(outlines.map(({ familyName, resolution }) => [familyName, resolution]));
// These fonts have capitals of about 0.7 em.
const CAPITAL = 0.7;

export interface Text3DProps extends SurfaceProps {
  /** One line of text. */
  children: string;
  /** Height of a capital letter, in 3D units. Default 1. */
  size?: number;
  /** Thickness in 3D units. Default 0.25. */
  depth?: number;
  /** Rounding of the edges, in 3D units. Default 0.03. */
  bevel?: number;
  /** "center" or "left" of its position. The position is on the line the letters stand on. Default "center". */
  align?: "center" | "left";
  /** Lets the letters arrive one after another, each in the way of `Move3D`. Default "none": the text is there. */
  enter?: Move3DProps["enter"];
  /** Seconds into the scene at which the first letter arrives. Default 0. */
  at?: number;
  /** Delay between letters. Default "tight". */
  gap?: Gap;
}

/** One letter that keeps its place in the word. */
const Letter = ({ font, children, size, depth, bevel, ...surface }: { font: Font; children: string; size: number; depth: number; bevel: number } & SurfaceProps) => {
  const geometry = useMemo(() => extruded(font.generateShapes(children, 100), size / 100 / CAPITAL, depth, bevel, "none").geometry, [font, children, size, depth, bevel]);
  return <Body geometry={geometry} {...surface} />;
};

/**
 * Solid letters in the style's display font. Use inside `Scene3D`. Keep it to a few words.
 * @capability 3d
 * @preview three-d
 * @example <Text3D size={1.2} color={palette.accent} enter="drop">LAUNCH</Text3D>
 */
export const Text3D = ({
  children, size = 1, depth = 0.25, bevel = 0.03, align = "center", enter = "none", at = 0, gap = "tight", position, rotation, ...surface
}: Text3DProps) => {
  const startOf = useStagger({ at, gap });
  const family = useStyle().type.display;
  const font = fonts.get(family);
  if (!font) throw new MotionStudioError(`Text3D has no letters for the font "${family}". Available: ${[...fonts.keys()].join(", ")}.`);
  const missing = [...children].find((letter) => !Object.hasOwn(letters[family] ?? {}, letter));
  if (missing !== undefined) throw new MotionStudioError(`Text3D cannot draw "${missing}" in "${children}".`);
  if (children.trim() === "") throw new MotionStudioError("Text3D needs some text.");
  const whole = enter === "none";
  const geometry = useMemo(
    () => (whole ? extruded(font.generateShapes(children, 100), size / 100 / CAPITAL, depth, bevel, align).geometry : null),
    [whole, font, children, size, depth, bevel, align],
  );
  if (geometry) return <Body geometry={geometry} {...surface} {...(position ? { position } : {})} {...(rotation ? { rotation } : {})} />;
  const widths = [...children].map((letter) => ((letters[family]?.[letter]?.ha ?? 0) / (resolutions.get(family) ?? 1000)) * (size / CAPITAL));
  const starts = widths.map((_, i) => widths.slice(0, i).reduce((sum, width) => sum + width, 0));
  const shift = align === "center" ? widths.reduce((sum, width) => sum + width, 0) / 2 : 0;
  return (
    <Move3D {...(position ? { position } : {})} {...(rotation ? { rotation } : {})}>
      {[...children].map((letter, i) =>
        letter === " " ? null : (
          // Grows and turns around its own middle.
          <Move3D key={i} enter={enter} at={startOf(i)} position={[(starts[i] ?? 0) - shift + (widths[i] ?? 0) / 2, 0, 0]}>
            <group position={[-(widths[i] ?? 0) / 2, 0, 0]}><Letter font={font} size={size} depth={depth} bevel={bevel} {...surface}>{letter}</Letter></group>
          </Move3D>
        ))}
    </Move3D>
  );
};

export interface ExtrudeProps extends SurfaceProps {
  /** SVG path data of a closed shape, such as a logo. Any size: it is scaled to `size`. */
  d: string;
  /** Height in 3D units. Default 1. */
  size?: number;
  /** Thickness in 3D units. Default 0.25. */
  depth?: number;
  /** Rounding of the edges, in 3D units. Default 0.03. */
  bevel?: number;
}

/**
 * Turns a flat shape into a solid one: logos, icons, arrows. Use inside `Scene3D`.
 * @capability 3d
 * @preview three-d
 * @example <Extrude d="M 0 -50 L 43 25 L -43 25 Z" size={2} />
 */
export const Extrude = ({ d, size = 1, depth = 0.25, bevel = 0.03, ...surface }: ExtrudeProps) => {
  const geometry = useMemo(() => {
    const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d.replace(/[^\w\s.,+-]/g, "")}"/></svg>`);
    const shapes = paths.flatMap((path) => path.toShapes());
    const flat = shapes.flatMap((shape) => shape.getPoints(12));
    const tall = Math.max(...flat.map(({ y }) => y)) - Math.min(...flat.map(({ y }) => y));
    if (!(tall > 0)) throw new MotionStudioError(`"${d}" is not a closed SVG shape. Example: "M 0 0 L 100 0 L 50 80 Z".`);
    const { geometry: made, min, max } = extruded(bevel > 0 ? calm(shapes, (bevel * tall) / size) : shapes, size / tall, depth, bevel, "center");
    // SVG counts downwards. Turning it over keeps the front in front.
    return made.translate(0, -(min.y + max.y) / 2, 0).rotateX(Math.PI);
  }, [d, size, depth, bevel]);
  return <Body geometry={geometry} {...surface} />;
};

export interface Artwork3DProps {
  /** The shapes that `ms art` made: `import logo from "../art/logo.json"`. */
  art: ShapeArt;
  /** Height of the whole picture in 3D units. Default 2. */
  size?: number;
  /** Thickness of the lowest shape in 3D units. Default 0.25. */
  depth?: number;
  /** How much further each shape stands out than the one below, in 3D units. Default 0.03, so letters lie on their sign. */
  step?: number;
  /** Rounding of the edges, in 3D units. Default 0.015. */
  bevel?: number;
  /** Default "plastic". */
  finish?: FinishName;
  /** One colour for everything, as for a logo of metal. Default: the colours of the picture. */
  color?: string;
  /** How each shape arrives, as in `Move3D`. Default "none". */
  enter?: Move3DProps["enter"];
  /** Seconds into the scene at which the first shape arrives. Default 0. */
  at?: number;
  /** Seconds from one shape to the next. Default 0.12. */
  each?: number;
}

/**
 * A logo or flat drawing as solid shapes, each in its colour and its place. For files that `ms art` made from an SVG or a picture.
 * Use inside `Scene3D`, and in `Move3D` to turn it as a whole.
 * @capability 3d
 * @preview artwork-3d
 * @example <Move3D idle="sway"><Artwork3D art={logo} size={3} finish="metal" enter="pop" /></Move3D>
 */
export const Artwork3D = ({ art, size = 2, depth = 0.25, step = 0.03, bevel = 0.015, finish = "plastic", color, enter = "none", at = 0, each = 0.12 }: Artwork3DProps) => {
  const unit = finite(size, "Artwork3D `size`") / art.height;
  const placed = useMemo(() => art.shapes.map(({ d, fill }) => ({ d, fill, box: getBoundingBox(d) })), [art]);
  return placed.map(({ d, fill, box: { x1, x2, y1, y2 } }, i) => (
    <Move3D key={i} position={[((x1 + x2) / 2 - art.width / 2) * unit, (art.height / 2 - (y1 + y2) / 2) * unit, (step * i) / 2]} enter={enter} at={at + i * each}>
      <Extrude d={d} size={(y2 - y1) * unit} depth={depth + step * i} bevel={bevel} color={color ?? fill} finish={finish} />
    </Move3D>
  ));
};

export interface Move3DProps {
  /** Place of the group. Default [0, 0, 0]. */
  position?: Vec3;
  /** Degrees around each axis. Default [0, 0, 0]. */
  rotation?: Vec3;
  /** Default 1. */
  scale?: number;
  /** How it arrives: "pop" grows, "rise" comes from below, "drop" falls from above, "spin" grows while turning. Default "none". */
  enter?: "none" | "pop" | "rise" | "drop" | "spin";
  /** Seconds into the scene at which it arrives. Default 0. */
  at?: number;
  /** Time it takes to arrive. Default "medium". */
  duration?: Duration;
  /** Movement while it stays: "float" hovers, "turn" rotates about its vertical axis, "sway" looks left and right. Default "none". */
  idle?: "none" | "float" | "turn" | "sway";
  /** Seconds for one round of the idle movement. Default 6. */
  period?: number;
  /** 3D content that moves together. */
  children?: ReactNode;
}

/**
 * Moves 3D content: entrances and quiet movement afterwards. Nest them to combine, or pass values
 * from `useMotion` and `useKeyframes` to `position` and `rotation`.
 * @capability 3d
 * @preview three-d
 * @example <Move3D enter="spin" at={0.4} idle="float"><Solid shape="gem" /></Move3D>
 */
export const Move3D = ({
  position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, enter = "none", at = 0, duration = "medium", idle = "none", period = 6, children,
}: Move3DProps) => {
  const { time } = useClock();
  const { motion } = useStyle();
  const start = pick({ none: [1, 0, 0], pop: [0, 0, 0], rise: [0, -2, 0], drop: [1, 8, 0], spin: [0, 0, -200] }, enter, "3D entrance");
  const move = pick({ none: [0, 0, 0], float: [0.12, 4, 0], turn: [0, 0, 1], sway: [0, 16, 0] }, idle, "3D idle");
  if (enter !== "none" && time < at) return null;
  const arrive = (from: number, to: number, ease: "overshoot" | "fall" | "enter") => motionAt(time, { from, to, at, duration, ease }, motion);
  const [size = 1, up = 0, turn = 0] = start;
  const [lift = 0, swing = 0, round = 0] = move;
  const since = Math.max(0, time - at);
  // Starts from rest, so the idle movement never jumps in after an entrance.
  const settle = Math.min(1, since / 0.8);
  return (
    <group
      position={[
        position[0],
        position[1] + arrive(up, 0, enter === "drop" ? "fall" : "enter") + oscillate(since, { period, amplitude: lift }) * settle,
        position[2],
      ]}
      rotation={radians([
        rotation[0],
        rotation[1] + arrive(turn, 0, "enter") + oscillate(since, { period, amplitude: swing }) * settle + (round * since * 360) / period,
        rotation[2],
      ])}
      scale={Math.max(0.0001, scale * arrive(size, 1, "overshoot"))}
    >
      {children}
    </group>
  );
};
