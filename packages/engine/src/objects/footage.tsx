import { Video } from "@remotion/media";
import type { CSSProperties } from "react";
import { getInputProps, Sequence, useVideoConfig } from "remotion";
import { finite, MotionStudioError } from "../core/errors";

export interface FootageProps {
  /** A film in `public/`: `asset("blender/shot.webm")`, or a video the user gave you. */
  src: string;
  /** Seconds into the scene at which it appears. Default 0. */
  at?: number;
  /** How long it is seen, in seconds. Default: until the scene ends, so the file has to be long enough. */
  seconds?: number;
  /** Seconds to skip at its start. Default 0. */
  from?: number;
  /** Default 1. A shot from Blender has a picture for each frame at 1. */
  speed?: number;
  /** "cover" fills the frame and cuts what is outside, "contain" shows all of it. Default "cover". */
  fit?: "cover" | "contain";
  /** For opacity, or a frame of its own. */
  style?: CSSProperties;
}

/**
 * A film that fills the frame: a shot rendered in Blender, or a recording. Without its sound, which belongs in `Sound`. A transparent one
 * from Blender lies over whatever comes before it.
 * @capability objects
 * @preview footage
 * @example <><Backdrop /><Footage src={asset("blender/engine-turns.webm")} /><Stage background="transparent">...</Stage></>
 */
export const Footage = ({ src, at = 0, seconds, from = 0, speed = 1, fit = "cover", style }: FootageProps) => {
  const { fps } = useVideoConfig();
  if (finite(speed, "Footage speed") <= 0) throw new MotionStudioError("Footage speed must be above 0.");
  // The pass that only collects sound needs no picture.
  if (getInputProps().soundOnly === true) return null;
  return (
    <Sequence from={Math.round(finite(at, "Footage at") * fps)} {...(seconds === undefined ? {} : { durationInFrames: Math.max(1, Math.round(seconds * fps)) })}>
      <Video src={src} muted trimBefore={Math.round(from * fps)} playbackRate={speed} objectFit={fit} fallbackOffthreadVideoProps={{ transparent: true }} style={{ width: "100%", height: "100%", ...style }} />
    </Sequence>
  );
};
