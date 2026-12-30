import { bendLeg, farArmInFront, fromSide, limbsOf } from "../limbs";
import { paintOf } from "../paint";
import { ClothPatterns, type RigProps } from "../rig";
import { AwayRig } from "./away";
import { Bag, bagHidden, Chain, Drape, Pallu, Sash, Shades, Skin, Skirt, Straps, Top, trunkOf } from "./body";
import { GOLD, WARM } from "./colors";
import { NaturalHead, NaturalHeadBack } from "./head";
import { NaturalArm, NaturalLeg, Seat, type NaturalArmProps } from "./limbs";

/** Lines of the natural build, as a share of the outline of the style. */
const LINE = 0.31;

/** An illustrated body with the proportions of a real one, on the same joints, poses and contacts as the classic one. */
export const NaturalRig = ({ design, pose, hair, outline, id, holding, trail, time = 0 }: RigProps) => {
  const { proportions, colors, outfit } = design;
  const ink = paintOf(colors.ink, outline * LINE, 2.5);
  const line = paintOf(colors.ink, (outline * LINE) / proportions.head, 3.4);
  if (Math.abs(pose.facing) > 1) return <AwayRig {...{ design, pose, hair, id, holding, time, ink, line }} {...(trail ? { trail } : {})} />;
  const { joints, arms: placed, legs: found } = limbsOf(pose, design);
  const { body, hip, yaw, neck, headTilt } = joints;
  const camo = `${id}-camo`;
  const trunk = trunkOf(design, yaw);
  const legs = found.map((leg) => ({ ...leg, ...bendLeg({ ...leg, design }) }));
  const ordered = pose.heading + pose.facing < 0 ? legs : legs.toReversed();
  const limbs = [
    { ...placed[0], shape: pose.shapeL, holding: holding.left, tilt: pose.tiltL, aim: pose.aimL, drag: trail?.left ?? 0, swing: trail?.swingLeft ?? 0 },
    { ...placed[1], shape: pose.shapeR, holding: holding.right, tilt: pose.tiltR, aim: pose.aimR, drag: trail?.right ?? 0, swing: trail?.swingRight ?? 0 },
  ];
  const arm = (one: (typeof limbs)[number], layer: NaturalArmProps["layer"]) => <NaturalArm key={`${one.side}${layer}`} {...one} layer={layer} reach={body.reach} design={design} paint={ink} yaw={yaw} time={time} id={id} />;
  const turned = Math.abs(yaw) > 0.4;
  /** The arm on the far side of a turned body. */
  const isFar = (side: number) => turned && Math.sign(yaw) === side;
  /** Hanging down, so that a cloth over the shoulder falls in front of it. */
  const hangs = ({ shoulder, hand, side }: (typeof limbs)[number]) => hand.y > shoulder.y + body.reach * 0.9 && side * (hand.x - shoulder.x) > -30;
  const beforeChest = ({ hand, holding: thing }: (typeof limbs)[number]) => farArmInFront(hand, joints, pose.sit, Boolean(thing), pose.moving);
  /** The left shoulder is bare, so that arm is drawn from the top. Not from the side, where that shoulder is behind the chest. */
  const farLayer = (side: number) => (side > 0 || fromSide(yaw) ? "over" : "joined");
  const draped = outfit.pattern === "shawl" || outfit.pattern === "sari" || outfit.drape !== undefined;
  const inBody = `rotate(${pose.lean} ${hip.x} ${hip.y}) translate(${hip.x} ${hip.y})`;
  const inHead = `translate(${neck.x} ${neck.y}) rotate(${headTilt}) scale(${proportions.head}) translate(0 ${-4 - 124 * proportions.headHeight})`;
  const bag = outfit.bag ? <g transform={inBody}><Bag trunk={trunk} design={design} paint={ink} id={id} /></g> : null;
  const head = { pose, design, paint: line, id, hair };
  const scaleY = 1 + pose.squash;
  const long = outfit.pattern === "kurta" || outfit.pattern === "coat";
  const skirt = (kind: "coat" | "gown" | "sari" | "short", length: number, color: string, trim: string) => <Skirt legs={legs} design={design} paint={ink} id={`${id}${kind === "coat" ? "-c" : ""}`} length={length} color={color} trim={trim} kind={kind} yaw={yaw} />;
  return (
    <g transform={`translate(${pose.x} ${pose.y}) scale(${1 / scaleY} ${scaleY})`}>
      <Shades id={id} ink={WARM} />{long ? <Shades id={`${id}-c`} ink={WARM} /> : null}
      <ClothPatterns design={design} id={camo} />
      <g transform={inHead}><NaturalHeadBack {...head} /></g>
      {outfit.pattern === "sari" ? <g transform={inBody}><Pallu trunk={trunk} design={design} paint={ink} id={id} /></g> : null}
      {limbs.map((one) => arm(one, "whole"))}
      {bagHidden(trunk) ? bag : null}
      {ordered.map((leg, i) => <NaturalLeg key={leg.side} {...leg} far={i === 0 && turned} design={design} paint={ink} />)}
      <g transform={inBody}><Skin trunk={trunk} design={design} paint={ink} id={id} turn={pose.turn + pose.facing} /></g>
      {outfit.bottom === "gown" ? skirt(outfit.pattern === "sari" ? "sari" : "gown", 0.93, colors.bottom, colors.border ?? GOLD) : outfit.bottom === "skirt" ? skirt("short", 0.5, colors.bottom, colors.bottom)
        : <Seat legs={legs} design={design} paint={ink} shift={trunk.mid(10)} half={trunk.half(10) + (outfit.bottom === "dhoti" ? 4 : 1)} front={Math.sin(yaw)} lean={pose.lean} moving={pose.moving} />}
      {long ? skirt("coat", 0.5, colors.top, GOLD) : null}
      <g transform={inBody}><Top trunk={trunk} design={design} paint={ink} id={`${id}-b`} camo={camo} turn={pose.turn} />{outfit.straps ? <Straps trunk={trunk} design={design} paint={ink} /> : null}</g>
      {bagHidden(trunk) ? null : bag}
      {/* A far hand at the own chest is in front of the body, but its shoulder is not. */}
      {limbs.filter((one) => isFar(one.side) && !one.tucked && beforeChest(one)).map((one) => arm(one, farLayer(one.side)))}
      {limbs.filter(({ side }) => !isFar(side)).map((one) => arm(one, "joined"))}
      <g transform={inBody}>
        {outfit.chain ? <Chain trunk={trunk} design={design} paint={ink} /> : null}
        {draped ? <Drape trunk={trunk} design={design} paint={ink} id={id} /> : null}
        {outfit.sash ? <Sash trunk={trunk} design={design} paint={ink} id={id} /> : null}
      </g>
      {/* Its hand in front of the chest is in front of the cloth there too, or it would vanish under it with what it holds. */}
      {/* The cloth hangs over the right shoulder. The left one is bare, so that arm is in front of it from the top. */}
      {draped ? limbs.filter((one) => isFar(one.side) && !one.tucked && beforeChest(one)).map((one) => arm(one, farLayer(one.side))) : null}
      <g transform={inHead}><NaturalHead {...head} /></g>
      {limbs.filter((one) => !isFar(one.side) && (one.side < 0 || !hangs(one))).map((one) => arm(one, one.side > 0 && draped ? "over" : "joined"))}
    </g>
  );
};
