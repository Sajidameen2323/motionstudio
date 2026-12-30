import { useId, type ReactNode } from "react";
import { MotionStudioError } from "../core/errors";
import { useClock } from "../core/hooks";
import { velocityAt } from "../core/principles";
import { useStyle } from "../styles/context";
import { Piece } from "../styles/material";
import { useNarration } from "../timeline/context";
import { performanceAt, poseAt, type Beat } from "./acting";
import { jointsOf } from "./anchors";
import { BODY_TURN, radians } from "./turn";
import { resolveCharacter, type CharacterDesign, type CharacterName } from "./design";
import { speechOf } from "./lipsync";
import { bodyOf } from "./paint";
import { isThing, type Thing } from "./doing";
import { checkReach, Pouring } from "./pouring";
import { Rig } from "./rig";
import { SculptedRig } from "./sculpted";
import { fastestStep, posedSince, Stands } from "./staging";

export interface CharacterProps {
  /** A built-in character, or your own from `extendCharacter`. */
  design: CharacterName | CharacterDesign;
  /** Middle of the feet at the start of the scene, in pixels of the stage. */
  x: number;
  /** Ground level, in pixels of the stage. */
  y: number;
  /** Size. 1 makes Juno about 740 pixels tall. Default 1. */
  scale?: number;
  /** What the character does, in time order. Default: stands, breathes, blinks and looks around. */
  acting?: readonly Beat[];
  /** Moves the mouth to the narration lines of this speaker. */
  speaker?: string;
  /**
   * What the hands hold. Best is a thing from `things` together with `doing`: it is then gripped, tipped and brought
   * to the mouth by the rules. Any other drawing has the middle of the palm at 0. Drawings stay upright and swing a little with the hand.
   * Use them with `hands: { right: "hold" }` for a cup, "grip" for a handle or pole, "carry" for something that hangs, "pinch" for something small.
   * In those shapes a hand on the other side of its wrist mirrors the drawing, so leave text out.
   */
  holding?: { left?: ReactNode | Thing; right?: ReactNode | Thing };
  /**
   * What the character sits or stands behind, such as a table or a desk, drawn in pixels of the stage. It covers the legs and the lap, and both arms
   * come in front of it, so that a hand can lie on it. Only for the natural build.
   */
  table?: ReactNode;
  /** Shadow on the ground. Default true. */
  shadow?: boolean;
  /**
   * "drawn" shows the flat drawing of a design that has a sculpted `model`. Default: the model, but the drawing in styles with
   * hand-drawn lines, such as whiteboard.
   */
  look?: "model" | "drawn";
}

/**
 * A character that acts: drawn, or sculpted if its design has a `model`. Give it directions with `acting` and lines with `speaker`; blinking,
 * breathing, walking feet, trailing hair and lip sync are worked out for you. Use it inside `Stage`.
 * It turns from the front to almost side-on with `facing`, and by itself when it walks or looks to a side.
 * Those of the natural build also turn their back, with `facing: "back"`.
 * @capability characters
 * @preview characters
 * @example <Character design="arun" x={600} y={950} speaker="arun" acting={[{ at: 0, expression: "happy" }, { at: 1.2, action: "wave" }]} />
 */
export const Character = ({ design, x, y, scale = 1, acting = [], speaker, holding = {}, table, shadow = true, look }: CharacterProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { time } = useClock();
  const { palette, shape, medium } = useStyle();
  const lines = useNarration();
  const character = resolveCharacter(design);
  if (table !== undefined && character.build !== "natural") throw new MotionStudioError(`"${character.id}" cannot have a \`table\`: only characters of the natural build can. Draw it after the character.`);
  const { stance, step } = bodyOf(character);
  const options = {
    acting, manner: character.manner, stance, step, origin: { x, y, scale }, design: character,
    things: { ...(isThing(holding.left) ? { left: holding.left } : {}), ...(isThing(holding.right) ? { right: holding.right } : {}) },
    seed: `${character.id}-${speaker ?? x}`,
    speech: speaker === undefined ? [] : speechOf(lines, speaker),
  };
  const at = (t: number) => poseAt(t, options);
  const pose = performanceAt(time, options);
  checkReach(pose, character, time, acting);
  // Hair follows the head a moment later.
  const headAt = (t: number) => {
    const p = at(t);
    return p.lean * 1.5 + p.headTilt + p.turn * 12 + p.facing * 34 + p.x * 0.03;
  };
  const heightAt = (t: number) => {
    const p = at(t);
    return p.y + p.bodyY;
  };
  /** Where a hand is on the stage, in drawing units. */
  const handAt = (t: number, right: boolean) => {
    const p = at(t);
    const [hand, target, reach] = right ? [p.handR, p.targetR, p.reachR] : [p.handL, p.targetL, p.reachL];
    const turned = hand.x * Math.cos(radians(p.facing * BODY_TURN));
    return { x: p.x + p.bodyX + turned + (target.x - turned) * reach, y: p.y + hand.y + (target.y - hand.y) * reach };
  };
  /** A loose wrist lags, and a hanging thing swings like a pendulum and calms down again. */
  const trailOf = (right: boolean) => {
    const speed = (t: number, axis: "x" | "y") => velocityAt((u) => handAt(u, right)[axis], t);
    const drag = Math.max(-28, Math.min(28, (right ? -1 : 1) * speed(time - 0.04, "y") * 0.016));
    if (!(right ? holding.right : holding.left)) return { drag, swing: 0 };
    let swing = 0;
    for (let i = 1; i <= 14; i++) {
      const ago = i * 0.07;
      const push = speed(time - ago + 0.035, "x") - speed(time - ago - 0.035, "x");
      swing += push * Math.sin(ago * 7.5) * Math.exp(-ago * 2.6) * 0.05;
    }
    const loose = (right ? pose.shapeR : pose.shapeL) === "carry" ? 1 : 0.28;
    return { drag, swing: Math.max(-24, Math.min(24, swing)) * loose * (1 - (right ? pose.busyR : pose.busyL)) };
  };
  const [leftTrail, rightTrail] = [trailOf(false), trailOf(true)];
  const trail = { left: leftTrail.drag, right: rightTrail.drag, swingLeft: leftTrail.swing, swingRight: rightTrail.swing };
  const hair = Math.max(-16, Math.min(16, velocityAt(headAt, time - 0.07) * 0.09));
  const press = Math.max(-0.3, Math.min(0.8, -velocityAt(heightAt, time - 0.03) / 7000));
  const lift = Math.max(0.3, 1 + pose.y / 600);
  const { hip } = jointsOf(pose, character);
  /** Turned over as a whole, around the hips. */
  const over = pose.spin % 360 === 0 ? {} : { transform: `rotate(${pose.spin} ${pose.x + hip.x} ${pose.y + hip.y})` };
  const sculpted = (look ?? (medium.line === "hand" ? "drawn" : "model")) === "model" && character.build !== "natural" ? character.model : undefined;
  const body = { design: character, pose, hair, press, holding, trail, time, ...(table === undefined ? {} : { table: <g transform={`scale(${1 / scale}) translate(${-x} ${-y})`}>{table}</g> }) };
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {shadow ? <ellipse cx={pose.x} rx={(stance + 76) * lift} ry={15 * lift} fill={palette.line ?? palette.ink} opacity={0.18} /> : null}
      <Stands at={() => fastestStep((t) => performanceAt(t, options), time, character)} pose={pose} design={character} origin={options.origin} holds={{ left: Boolean(holding.left), right: Boolean(holding.right) }} since={posedSince(acting, time)} />
      <Pouring pose={pose} things={options.things} time={time} acting={acting} origin={options.origin} />
      {/* A sculpted body has light of its own, so only paper adds its shadow. */}
      {sculpted && medium.relief !== "cutout" ? <g {...over}><SculptedRig {...body} src={sculpted.src} /></g> : (
        <Piece>
          <g {...over}>{sculpted ? <SculptedRig {...body} src={sculpted.src} /> : <Rig {...body} outline={shape.outline * 1.125} id={id} />}</g>
        </Piece>
      )}
    </g>
  );
};
