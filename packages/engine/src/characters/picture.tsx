import { useId } from "react";
import { Img } from "remotion";
import { MotionStudioError, pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { squashStretch } from "../core/principles";
import { useStyle } from "../styles/context";
import { useNarration } from "../timeline/context";
import { performanceAt, type Beat } from "./acting";
import { Mouth } from "./head";
import { mouthAt, speechOf } from "./lipsync";
import { paintOf } from "./paint";

export interface CharacterPicture {
  /** The image, through `asset("fox.png")`. Best as a PNG or SVG with a transparent background. */
  src: string;
  /** The same drawing with an open mouth. Shown on open sounds while speaking. */
  talking?: string;
  /** The same drawing with closed eyes. Shown for blinks. */
  blinking?: string;
  /**
   * Draws a moving mouth on top while speaking, for pictures without a `talking` version. Position and
   * width are shares of the picture's box, from 0 to 1. `cover` is a colour that hides the mouth below.
   */
  mouth?: { x: number; y: number; width: number; cover?: string };
}

/** One direction to a picture character. What it leaves out stays as it was. */
export interface PictureBeat extends Pick<Beat, "at" | "action" | "walkTo" | "speed"> {
  /** Name of the picture to change to. */
  picture?: string;
}

export interface PictureCharacterProps {
  /** Your images by name, one per pose or expression. The first one is shown at the start. */
  pictures: Readonly<Record<string, string | CharacterPicture>>;
  /** Middle of the feet at the start of the scene, in pixels of the stage. */
  x: number;
  /** Ground level, in pixels of the stage. The bottom of the images stands on it. */
  y: number;
  /** Height of the images in pixels of the stage. */
  height: number;
  /** Width of the box the images are fitted into. Default: the same as `height`. */
  width?: number;
  /** What the character does, in time order. */
  acting?: readonly PictureBeat[];
  /** Makes the character talk during the narration lines of this speaker. */
  speaker?: string;
  /** Direction the images look in. Walking the other way mirrors them. Default "right". */
  faces?: "left" | "right";
  /** Shadow on the ground. Default true. */
  shadow?: boolean;
}

/**
 * A character made from your own images, moved like a paper cut-out: it breathes, hops as it walks,
 * changes picture with a small squash, and talks in time with its lines. It can only show poses you
 * have a picture of. For free movement, use `Character` with a design drawn after the images.
 * @capability characters
 * @preview pictures
 * @example <PictureCharacter pictures={{ calm: asset("fox.png"), happy: asset("fox-happy.png") }} x={600} y={950} height={620} speaker="fox" acting={[{ at: 2, picture: "happy", action: "jump" }]} />
 */
export const PictureCharacter = ({
  pictures, x, y, height, width = height, acting = [], speaker, faces = "right", shadow = true,
}: PictureCharacterProps) => {
  const id = useId().replace(/[^\w]/g, "");
  const { time } = useClock();
  const { palette, shape } = useStyle();
  const lines = useNarration();
  const first = Object.keys(pictures)[0];
  if (first === undefined) throw new MotionStudioError("PictureCharacter needs at least one picture.");
  // Checked for the whole scene, so a misspelt name fails on every frame and not only later on.
  for (const { picture } of acting) if (picture !== undefined) pick(pictures, picture, "picture");

  const speech = speaker === undefined ? [] : speechOf(lines, speaker);
  const scale = height / 740;
  const pose = performanceAt(time, {
    acting: acting.map(({ at, action, walkTo, speed }) => ({
      at, ...(action && { action }), ...(walkTo !== undefined && { walkTo }), ...(speed !== undefined && { speed }),
    })),
    speech, seed: `picture-${x}`, origin: { x, scale },
  });
  const changed = acting.findLast(({ at, picture }) => picture !== undefined && at <= time);
  const entry = pick(pictures, changed?.picture ?? first, "picture");
  const current: CharacterPicture = typeof entry === "string" ? { src: entry } : entry;
  const spoken = mouthAt(time, speech);
  const open = spoken !== null && spoken.mouthOpen > 11;
  const src = open && current.talking ? current.talking : pose.lidL < 0.35 && current.blinking ? current.blinking : current.src;

  // A quick squash hides the jump from one drawing to the next.
  const since = changed && changed.at > 0 ? time - changed.at : 1;
  const pop = since < 0.3 ? -0.09 * Math.cos((since / 0.3) * Math.PI * 1.5) * (1 - since / 0.3) : 0;
  const talk = spoken ? spoken.open * 0.018 : 0;
  const { scaleX, scaleY } = squashStretch(pose.squash + pop + talk - pose.bodyY / 900);
  const walks = acting.filter((beat) => beat.walkTo !== undefined && beat.at <= time);
  const from = walks.at(-2)?.walkTo ?? x;
  const way = Math.sign((walks.at(-1)?.walkTo ?? from) - from);
  const mirror = way !== 0 && way !== (faces === "right" ? 1 : -1) ? -1 : 1;
  const lift = Math.max(0.3, 1 + pose.y / 600);
  const { mouth } = current;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`translate(${pose.x * scale} 0)`}>
        {shadow ? <ellipse rx={width * 0.28 * lift} ry={height * 0.02 * lift} fill={palette.line ?? palette.ink} opacity={0.18} /> : null}
        <g transform={`translate(0 ${pose.y * scale}) rotate(${pose.lean + (pose.headTilt - pose.nod * 2) * 0.35}) scale(${scaleX * mirror} ${scaleY})`}>
          <foreignObject x={-width / 2} y={-height} width={width} height={height} overflow="visible">
            <Img src={src} style={{ display: "block", width, height, objectFit: "contain", objectPosition: "50% 100%" }} />
          </foreignObject>
          {mouth && spoken && !current.talking ? (
            <g transform={`translate(${(mouth.x - 0.5) * width} ${(mouth.y - 1) * height}) scale(${(mouth.width * width) / 76})`}>
              {mouth.cover ? <ellipse cy={6} rx={46} ry={24} fill={mouth.cover} /> : null}
              <Mouth pose={{ ...spoken, smile: 0.35, mouthShift: 0 }} id={`${id}-m`} paint={paintOf(palette.line ?? palette.ink, shape.outline)} />
            </g>
          ) : null}
        </g>
      </g>
    </g>
  );
};
