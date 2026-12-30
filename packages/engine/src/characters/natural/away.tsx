import type { ReactNode } from "react";
import { headSeen } from "../anchors";
import type { CharacterDesign } from "../design";
import { bendLeg, limbsOf } from "../limbs";
import type { Paint } from "../paint";
import type { Point, Pose } from "../pose";
import { ClothPatterns, type RigProps } from "../rig";
import { Bag, bagHidden, Chain, Drape, Fall, mirrored, Sash, Shades, Skin, Skirt, Straps, Top, trunkOf } from "./body";
import { GOLD, light, shadow, WARM } from "./colors";
import { Braid, Crown, Flowers, Lock, Turban } from "./hair";
import { Ear, NaturalHead, NaturalHeadBack, skullOf, type NaturalHeadProps } from "./head";
import { brush, curve, mixP, shape, type P } from "./ink";
import { NaturalArm, NaturalLeg, Seat, type NaturalArmProps } from "./limbs";
import { viewOf } from "./views";

/**
 * Somebody seen from behind. From there a body has the same outline as from the front, mirrored: so the pose is
 * mirrored first, goes through the same joints, and only the surfaces and what covers what are different.
 */
const across = ({ x, y }: Point): Point => ({ x: -x, y });
const behind = (pose: Pose): Pose => ({
  ...pose, facing: Math.sign(pose.facing) * (2 - Math.abs(pose.facing)),
  handL: across(pose.handR), handR: across(pose.handL), shapeL: pose.shapeR, shapeR: pose.shapeL, reachL: pose.reachR, reachR: pose.reachL,
  targetL: pose.targetR, targetR: pose.targetL, tiltL: pose.tiltR, tiltR: pose.tiltL, aimL: pose.aimR, aimR: pose.aimL, busyL: pose.busyR, busyR: pose.busyL,
  footL: across(pose.footR), footR: across(pose.footL),
});

/** Where the hair ends: from the face on the right, round the ear and along the neck to the left. */
const NAPE: Record<"front" | "turned" | "side", readonly P[]> = {
  front: [[97, -50], [93, -20], [90, 12], [82, 44], [58, 76], [0, 90], [-58, 76], [-86, 30]],
  turned: [[104, -54], [92, -36], [78, -14], [56, 22], [38, 68], [-10, 90], [-54, 82], [-82, 42]],
  side: [[88, -68], [38, -84], [0, -64], [-14, -10], [-20, 34], [-34, 62], [-50, 60], [-72, 38]],
};
const VOLUME: Partial<Record<Extract<CharacterDesign["hair"], string>, number>> = { short: 9, quiff: 16, fade: 5, waves: 13, long: 12, curls: 24, puff: 44, locs: 14, parted: 9, bun: 8, braid: 8, bob: 13 };

/** The back of a head, drawn turned to the right like the front, with the same outline. */
const AwayHead = ({ pose, design, paint, id, hair: swing }: NaturalHeadProps): ReactNode => {
  const { yaw } = headSeen(pose);
  const way = yaw < 0 ? -1 : 1;
  const view = viewOf(yaw);
  const { colors, face, outfit, proportions } = design;
  const { hair } = colors;
  const style = typeof design.hair === "string" ? design.hair : "short";
  const skull = skullOf(view, 0, face.nose);
  const d = curve(skull, true);
  const sway = swing * way;
  const nape = view.points(NAPE.front, NAPE.turned, NAPE.side);
  const covered = outfit.hat !== "none";
  const outer = [2, 1, 0, 24, 23, 22, 21, 20].map((i, k): P => {
    const [x, y] = skull[i] ?? [0, 0];
    const far = Math.max(1, Math.hypot(x, y + 20));
    const lift = (VOLUME[style] ?? 0) * Math.sin(Math.PI * (0.14 + (0.72 * k) / 7)) * (covered ? 0.4 : 1);
    return [x + (x / far) * lift, y + ((y + 20) / far) * lift];
  });
  const cap = shape(outer, nape.toReversed());
  /** The middle of the back of the head. */
  const middle = (front: P, turned: P, side: P): P => view.points([front], [turned], [side])[0] ?? front;
  const [bx, by] = middle([0, 14], [-62, 20], [-116, 32]);
  const crown = middle([0, -96], [-30, -100], [-50, -96]);
  const strands = nape.slice(2, 7).map((end, i) => <path key={i} d={brush([mixP(crown, end, 0.1), [(crown[0] + end[0]) / 2 + (end[0] - crown[0]) * 0.16, (crown[1] + end[1]) / 2 - 10], mixP(crown, end, 0.92)], i % 2 ? 4 : 6)} fill={i % 2 ? shadow(hair, 0.7) : light(hair, 0.4)} opacity={i % 2 ? 0.55 : 0.32} />);
  const ears = (
    <g>
      <g transform={`translate(${view.number(98, 74, -38)} 0) scale(${view.number(-1, -1, 1)} 1)`}><Ear x={0} squeeze={view.number(0.6, 0.8, 1.05)} size={face.ears ?? 1} design={design} paint={paint} /></g>
      {view.turned < 0.5 ? <Ear x={view.number(-98, -110, -110)} squeeze={view.number(0.6, 0.1, 0.1)} size={face.ears ?? 1} design={design} paint={paint} /> : null}
    </g>
  );
  const tail = middle([0, 72], [-58, 74], [-88, 58]);
  /** Long hair ends in locks, cut hair in one line. */
  const ends = (points: P[]) => (style === "long" ? points : points.map(([x, y]): P => [x, y > 100 ? 128 - (x * x) / 2600 : y]));
  const covering = style === "bob" || style === "locs";
  return (
    <g transform={`scale(${way * proportions.headWidth} ${proportions.headHeight})`}>
      <defs>
        <clipPath id={`${id}-nape`}><path d={d} /></clipPath>
        <linearGradient id={`${id}-turned`} x1={way > 0 ? 0 : 1} y1={0} x2={way > 0 ? 1 : 0} y2={0.4}><stop offset="0.5" stopColor={shadow(colors.skin, 0.6)} stopOpacity={0} /><stop offset="1" stopColor={shadow(colors.skin, 0.6)} stopOpacity={0.55} /></linearGradient>
      </defs>
      <path d={d} fill={colors.skin} />
      <g clipPath={`url(#${id}-nape)`}>
        {style === "topknot" ? <path d={cap} fill="#6F6A62" opacity={0.3} /> : null}
        <path d={d} fill={`url(#${id}-turned)`} />
        <path d={brush([[nape[4]?.[0] ?? 0, 96], [tail[0], 104], [nape[6]?.[0] ?? 0, 92]], 5)} fill={shadow(colors.skin, 0.55)} opacity={0.4} />
      </g>
      <path d={d} fill="none" {...paint.outline} />
      {covering ? null : ears}
      {style === "topknot" ? (
        <g>
          <Lock hair={hair} paint={paint} points={view.points([[-26, -112], [26, -112], [42, -60], [36, 10], [14, 66], [-14, 66], [-36, 10], [-42, -60]], [[-62, -112], [-20, -118], [4, -66], [-8, 6], [-42, 68], [-70, 66], [-96, 4], [-94, -66]], [[-60, -121], [-40, -110], [-46, -60], [-60, 0], [-76, 52], [-94, 52], [-114, -10], [-108, -84]])} />
          <Lock hair={hair} paint={paint} points={([[-13, 0], [-22, 30], [-14, 60], [2, 84], [16, 56], [20, 28], [13, 0]] as const).map(([x, y]): P => [tail[0] + x - (sway * y) / 90, tail[1] + y])} />
          <path d={brush([[tail[0] - 4, tail[1] + 10], [tail[0] - 6, tail[1] + 40], [tail[0] + 1, tail[1] + 68]], 5)} fill={light(hair, 0.4)} opacity={0.45} />
          <path d={brush([[tail[0] - 17, tail[1] - 2], [tail[0], tail[1] + 4], [tail[0] + 17, tail[1] - 2]], 12, { blunt: 0.8 })} fill="#A5402C" stroke={paint.ink} strokeWidth={2} />
        </g>
      ) : style === "none" ? null : style === "tufts" ? (
        <Lock hair={hair} paint={paint} points={[...view.points([[94, -30], [96, 10], [70, 62], [0, 76], [-70, 62], [-96, 10], [-94, -30], [0, 4]], [[84, -30], [66, 6], [44, 58], [-20, 74], [-76, 58], [-102, 8], [-104, -36], [-10, 0]], [[-6, -40], [-8, 10], [-20, 44], [-46, 54], [-76, 38], [-96, -6], [-96, -50], [-44, -20]])]} />
      ) : covering || style === "long" ? (
        <g>
          <path d={cap} fill={hair} {...paint.outline} />
          <Lock hair={hair} paint={paint} points={ends(view.points([[-64, -116], [-108, -40], [-110, 40], [-126, 84], [-112, 124], [-62, 142], [0, 132], [62, 142], [112, 124], [126, 84], [110, 40], [108, -40], [64, -116]], [[-66, -120], [-118, -46], [-122, 40], [-136, 84], [-124, 128], [-72, 144], [-16, 132], [32, 138], [72, 114], [88, 78], [78, 40], [82, -30], [48, -112]], [[-62, -118], [-112, -56], [-118, 40], [-132, 82], [-122, 122], [-88, 142], [-56, 130], [-28, 134], [-10, 106], [2, 76], [-12, 40], [-4, -30], [10, -104]]))} />
          {strands}
        </g>
      ) : (
        <g>
          <path d={cap} fill={hair} stroke={paint.outline.stroke} strokeWidth={paint.line * 0.7} strokeLinejoin="round" />
          {strands}
          <path d={curve(outer)} fill="none" {...paint.outline} />
        </g>
      )}
      {style === "bun" ? <g transform={`rotate(${sway * 0.4} ${bx} ${by})`}><ellipse cx={bx} cy={by} rx={42} ry={42} fill={hair} {...paint.outline} />{[[-14, 26], [4, 32], [20, 24]].map(([up = 0, wide = 0]) => <path key={up} d={brush([[bx - wide, by + up], [bx, by + up - 11], [bx + wide, by + up]], 5)} fill={light(hair, 0.4)} opacity={0.4} />)}{outfit.flowers ? <Flowers points={[-150, -120, -90, -60, -30].map((a): P => [bx + 46 * Math.cos(a / 57.3), by + 46 * Math.sin(a / 57.3)])} paint={paint} /> : null}</g> : null}
      {style === "braid" ? <Braid from={middle([0, 66], [-54, 66], [-102, 58])} sway={sway} hair={hair} paint={paint} flowers={false} /> : null}
      {style === "braid" && outfit.flowers ? <Flowers points={[-170, -140, -110, -80, -50, -20].map((a): P => { const [x, y] = middle([0, 56], [-54, 56], [-100, 48]); return [x + 40 * Math.cos(a / 57.3) - 4, y + 40 * Math.sin(a / 57.3)]; })} paint={paint} /> : null}
      {outfit.hat === "turban" ? <Turban away id={id} view={view} paint={paint} color={colors.hat} trim={colors.trim} plume={outfit.plume === true} /> : null}
      {outfit.hat === "crown" ? <Crown away view={view} paint={paint} /> : null}
      {outfit.hat === "cap" ? <path d={shape(view.points([[-101, -44], [-106, -100], [-60, -148], [0, -156], [60, -148], [106, -100], [101, -44]], [[-109, -34], [-112, -96], [-62, -148], [4, -156], [66, -148], [110, -104], [108, -52]], [[-98, -30], [-106, -90], [-62, -146], [0, -156], [54, -146], [92, -104], [98, -56]]), view.points([[101, -44], [0, -16], [-101, -44]], [[108, -52], [0, -18], [-109, -34]], [[98, -56], [0, -44], [-98, -30]]))} fill={colors.hat} {...paint.outline} /> : null}
    </g>
  );
};

export const AwayRig = ({ design, pose: seen, hair, id, holding, trail, time = 0, ink, line }: Omit<RigProps, "outline" | "press"> & { ink: Paint; line: Paint }) => {
  const { proportions, colors, outfit } = design;
  const pose = behind(seen);
  const { joints: { body, hip, yaw, neck, headTilt }, arms: placed, legs: found } = limbsOf(pose, design);
  const camo = `${id}-camo`;
  const trunk = trunkOf(design, yaw, true);
  const legs = found.map((leg) => ({ ...leg, ...bendLeg({ ...leg, design }) }));
  // Whoever turns away to the right has the right side near.
  const ordered = pose.facing < 0 ? legs.toReversed() : legs;
  const turned = Math.abs(yaw) > 0.4;
  const isFar = (side: number) => turned && Math.sign(yaw) !== side;
  const limbs = [
    { ...placed[0], shape: pose.shapeL, holding: holding.right, tilt: pose.tiltL, aim: pose.aimL, drag: trail?.right ?? 0, swing: trail?.swingRight ?? 0 },
    { ...placed[1], shape: pose.shapeR, holding: holding.left, tilt: pose.tiltR, aim: pose.aimR, drag: trail?.left ?? 0, swing: trail?.swingLeft ?? 0 },
  ];
  /** What hands do, they do in front of the body: from here, behind it. */
  const hidden = ({ hand, side }: (typeof limbs)[number]) => isFar(side) || hand.y < hip.y - 70;
  const near = limbs.filter((one) => !hidden(one));
  const arm = (one: (typeof limbs)[number], layer: NaturalArmProps["layer"]) => <NaturalArm key={`${one.side}${layer}`} {...one} layer={layer} reach={body.reach} design={design} paint={ink} yaw={yaw} time={time} id={id} />;
  const inBody = `rotate(${pose.lean} ${hip.x} ${hip.y}) translate(${hip.x} ${hip.y})`;
  const inHead = `translate(${neck.x} ${neck.y}) rotate(${headTilt}) scale(${proportions.head}) translate(0 ${-4 - 124 * proportions.headHeight})`;
  const head = { pose: seen, design, paint: line, id, hair };
  const scaleY = 1 + pose.squash;
  const long = outfit.pattern === "kurta" || outfit.pattern === "coat";
  const sari = outfit.pattern === "sari";
  const draped = outfit.pattern === "shawl" || outfit.drape !== undefined;
  const skirt = (kind: "coat" | "gown" | "sari" | "short", length: number, color: string, trim: string) => <Skirt away legs={legs} design={design} paint={ink} id={`${id}${kind === "coat" ? "-c" : ""}`} length={length} color={color} trim={trim} kind={kind} yaw={-yaw} />;
  const bag = outfit.bag ? <g transform={inBody}><Bag trunk={trunk} design={design} paint={ink} id={id} /></g> : null;
  return (
    <g transform={`translate(${pose.x} ${pose.y}) scale(${1 / scaleY} ${scaleY})`}>
      <Shades id={id} ink={WARM} />{long ? <Shades id={`${id}-c`} ink={WARM} /> : null}
      <ClothPatterns design={design} id={camo} />
      {headSeen(seen).away ? null : <g transform={inHead}><NaturalHeadBack {...head} /></g>}
      {limbs.map((one) => arm(one, "whole"))}
      {bagHidden(trunk) ? bag : null}
      {ordered.map((leg, i) => <NaturalLeg key={leg.side} {...leg} far={i === 0 && turned} design={design} paint={ink} />)}
      <g transform={inBody}><Skin trunk={trunk} design={design} paint={ink} id={id} turn={0} /></g>
      {outfit.bottom === "gown" ? skirt(sari ? "sari" : "gown", 0.93, colors.bottom, colors.border ?? GOLD) : outfit.bottom === "skirt" ? skirt("short", 0.5, colors.bottom, colors.bottom)
        : <Seat legs={legs} design={design} paint={ink} shift={trunk.mid(10)} half={trunk.half(10) + (outfit.bottom === "dhoti" ? 4 : 1)} front={-Math.sin(yaw)} lean={pose.lean} moving={pose.moving} />}
      {long ? skirt("coat", 0.5, colors.top, GOLD) : null}
      <g transform={inBody}>
        <Top trunk={trunk} design={design} paint={ink} id={`${id}-b`} camo={camo} turn={0} />
        {outfit.straps ? <Straps trunk={trunk} design={design} paint={ink} /> : null}
      </g>
      {near.map((one) => arm(one, "joined"))}
      <g transform={inBody}>
        {outfit.chain ? <Chain trunk={trunk} design={design} paint={ink} /> : null}
        {draped ? <Drape trunk={mirrored(trunk)} design={design} paint={ink} id={id} /> : null}
        {sari ? <Fall trunk={trunk} design={design} paint={ink} id={id} /> : null}
        {outfit.sash ? <Sash trunk={trunk} design={design} paint={ink} id={id} /> : null}
      </g>
      {bagHidden(trunk) ? null : bag}
      {near.filter(({ side }) => side < 0 || !(draped || sari)).map((one) => arm(one, one.side < 0 && (draped || sari) ? "over" : "joined"))}
      <g transform={inHead}>{headSeen(seen).away ? <AwayHead {...head} /> : <NaturalHead {...head} />}</g>
    </g>
  );
};
