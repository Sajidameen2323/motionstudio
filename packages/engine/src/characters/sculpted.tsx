import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cancelRender, getInputProps, useDelayRender } from "remotion";
import type { CharacterDesign } from "./design";
import { isThing } from "./doing";
import { bendArm, limbsOf } from "./limbs";
import type { RigProps } from "./rig";
import { closes, frameOf, SculptedActor, type Frame, type HandState } from "./sculpt-actor";
import { loadModel, readyModel, type SculptedModel } from "./sculpt-model";
import { radians } from "./turn";

/** Where the drawing of a held thing goes, the same as in the drawn character. */
const Held = ({ side, design, pose, holding, trail, time = 0 }: Pick<RigProps, "design" | "pose" | "holding" | "time"> & { side: 0 | 1; trail: NonNullable<RigProps["trail"]> }) => {
  const [held, shape, tilt, aim, drag, swing] = side === 0
    ? [holding.left, pose.shapeL, pose.tiltL, pose.aimL, trail.left, trail.swingLeft]
    : [holding.right, pose.shapeR, pose.tiltR, pose.aimR, trail.right, trail.swingRight];
  if (!held) return null;
  const { joints, arms } = limbsOf(pose, design);
  const arm = arms[side];
  const { control, end } = bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design });
  const angle = (Math.atan2(end.y - control.y, end.x - control.x) * 180) / Math.PI;
  const thing = isThing(held);
  const away = aim === "free" ? (Math.cos(radians(angle)) < 0 ? -1 : 1) : aim < 0 ? -1 : 1;
  const narrow = aim === "free" ? 1 : Math.max(0.35, Math.abs(aim));
  const drawing = thing ? held.draw({ tilt: away * (tilt + swing), time }) : held;
  const size = 0.4 + 0.6 * design.proportions.limbs;
  const palm = `translate(${end.x + Math.cos(radians(angle)) * 34 * size} ${end.y + Math.sin(radians(angle)) * 34 * size})`;
  if (closes(shape)) return <g transform={`${palm} scale(${away} 1) ${thing ? `scale(${narrow} 1)` : `rotate(${away * swing})`}`}>{drawing}</g>;
  const turned = thing ? `scale(${away * narrow} 1)` : `rotate(${angle + drag * (1 - arm.exact)}) translate(14 0) rotate(${-angle - drag})`;
  return <g transform={`${palm} ${turned}`}>{drawing}</g>;
};

/** Pixels for each unit. In steps, so that a slow zoom does not paint every frame at another size. */
const densityOf = (canvas: HTMLCanvasElement, frame: Frame) => {
  const shown = canvas.getBoundingClientRect().width / frame.width || 1;
  const step = 1.25 ** Math.ceil(Math.log(shown * window.devicePixelRatio * 1.3) / Math.log(1.25));
  return Math.min(step, 3400 / Math.max(frame.width, frame.height));
};

const Picture = ({ frame, canvas }: { frame: Frame; canvas: React.RefObject<HTMLCanvasElement | null> }) => (
  <foreignObject x={frame.left} y={frame.top} width={frame.width} height={frame.height}>
    <canvas ref={canvas} style={{ display: "block", width: frame.width, height: frame.height }} />
  </foreignObject>
);

const STILL = { left: 0, right: 0, swingLeft: 0, swingRight: 0 };

/** Shows one pose of a design with its sculpted body. Takes the same numbers as the drawn `Rig`. */
export const SculptedRig = ({ src, design, pose, hair, press, holding, trail = STILL, time = 0 }: Omit<RigProps, "outline" | "id"> & { src: string }) => {
  const [model, setModel] = useState<SculptedModel | undefined>(() => readyModel(src));
  const { delayRender, continueRender } = useDelayRender();
  const [back, front] = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
  const { proportions } = design;
  const silent = getInputProps().soundOnly === true;

  useEffect(() => {
    if (silent || model?.src === src) return;
    const handle = delayRender(`Loading the body of ${src}`);
    let gone = false;
    loadModel(src).then((made) => { if (!gone) setModel(made); }).catch((error: unknown) => { cancelRender(error); });
    // Runs once the model is there and was painted, because the picture is painted before effects are.
    return () => {
      gone = true;
      continueRender(handle);
    };
  }, [src, model, silent, delayRender, continueRender]);

  // Designs are data, so one with the same content needs no new body.
  const key = JSON.stringify([proportions, design.colors, design.face, design.outfit]);
  const actor = useMemo(() => {
    const [p, colors, face, outfit] = JSON.parse(key) as [CharacterDesign["proportions"], CharacterDesign["colors"], CharacterDesign["face"], CharacterDesign["outfit"]];
    return model && !silent ? new SculptedActor(model, { id: "", description: "", hair: "none", proportions: p, colors, face, outfit }) : null;
  }, [model, key, silent]);
  useEffect(() => () => { actor?.dispose(); }, [actor]);

  const frame = frameOf(design, limbsOf(pose, design).joints);
  const hands: readonly [HandState, HandState] = [{ drag: trail.left, holds: Boolean(holding.left) }, { drag: trail.right, holds: Boolean(holding.right) }];
  const holds = hands.some((hand) => hand.holds);
  useLayoutEffect(() => {
    if (!actor) return;
    actor.pose(pose, hands, { hair, press });
    for (const [part, { current }] of [["back", back], ["front", front]] as const) {
      if (!current) continue;
      const density = densityOf(current, frame);
      const [width, height] = [Math.round(frame.width * density), Math.round(frame.height * density)];
      if (current.width !== width || current.height !== height) Object.assign(current, { width, height });
      actor.draw(current, frame, part, hands);
    }
  });
  if (silent) return null;
  const scaleY = 1 + pose.squash;
  return (
    <g transform={`translate(${pose.x} ${pose.y}) scale(${1 / scaleY} ${scaleY})`}>
      <Picture frame={frame} canvas={back} />
      {holds ? (
        <>
          {([0, 1] as const).map((side) => <Held key={side} side={side} design={design} pose={pose} holding={holding} trail={trail} time={time} />)}
          <Picture frame={frame} canvas={front} />
        </>
      ) : null}
    </g>
  );
};
