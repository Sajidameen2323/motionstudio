import { Audio } from "@remotion/media";
import { Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { finite, MotionStudioError, pick } from "../core/errors";
import { sounds, type SoundName } from "./library";
import { useNarration } from "../timeline/context";
import { Heard } from "./heard";
import { ambienceAt, HEADROOM, TAIL, tailAt } from "./mix";

export type SoundProps = {
  /** Moment in the scene, in seconds, that the sound belongs to. */
  at: number;
  /** 0 to 1. Default 0.5, which sits below narration. */
  volume?: number;
  /** Playback speed. Below 1 is lower and slower, which suits bigger things. Default 1. */
  rate?: number;
  /** A built-in sound. */
  name?: SoundName;
  /** A sound of your own, through `asset("door.wav")`. Give this or `name`. */
  src?: string;
  /** Stop it after this many seconds, with a soft end. Default: it plays to its own end. */
  seconds?: number;
};

/** Inside the sequence, where frames count from the start of the sound. */
const HeardSoundNow = ({ level, ...sound }: { src: string; level: (frame: number) => number; rate: number; skipped: number; fps: number }) => (
  <Heard {...sound} volume={level(useCurrentFrame())} />
);

/**
 * Plays one sound in sync with an action. Give it the same time as the animation it belongs to:
 * sounds that build up, such as `whoosh` and `riser`, start early by themselves.
 * If the scene ends first, the sound fades out with it. To let it ring on over the cut, put it in the `sounds` of the scene in `video.ts`.
 * @capability audio
 * @preview effects
 * @example <Sound name="pop" at={0.8} />
 */
export const Sound = ({ at, volume = 0.5, rate = 1, name, src, seconds }: SoundProps) => {
  // Inside a scene this is the length of the scene.
  const { fps, durationInFrames } = useVideoConfig();
  if ((name === undefined) === (src === undefined)) {
    throw new MotionStudioError("<Sound> needs either `name` or `src`.");
  }
  if (!(volume >= 0 && volume <= 1)) throw new MotionStudioError(`Sound volume must be from 0 to 1, got ${volume}.`);
  if (!(rate >= 0.25 && rate <= 4)) throw new MotionStudioError(`Sound rate must be from 0.25 to 4, got ${rate}.`);
  if (seconds !== undefined && !(seconds > 0)) throw new MotionStudioError(`Sound seconds must be above 0, got ${seconds}.`);
  const sound = name === undefined ? undefined : pick<(typeof sounds)[SoundName]>(sounds, name, "sound");
  const start = Math.round((finite(at, "Sound at") - (sound?.lead ?? 0) / rate) * fps);
  // Started before the scene did: skip the part that would already have played.
  const skipped = Math.max(0, -start);
  const from = Math.max(0, start);
  const own = sound ? Math.ceil((sound.seconds / rate) * fps) - skipped : Infinity;
  const room = Math.min(durationInFrames - from, seconds === undefined ? Infinity : Math.round(seconds * fps) - skipped);
  const length = Math.min(own, room);
  if (length <= 0) return null;
  // A sound that ends by itself needs no help.
  const level = (frame: number) => volume * (own <= room ? 1 : tailAt((length - frame) / fps, Math.min(TAIL, length / fps / 2)));
  return (
    <Sequence from={from} layout="none" name={name ?? "sound"} durationInFrames={length}>
      <Audio src={sound?.src ?? src ?? ""} volume={(frame) => level(frame) * HEADROOM} playbackRate={rate} trimBefore={Math.round(skipped * rate)} />
      <HeardSoundNow src={sound?.src ?? src ?? ""} level={level} rate={rate} skipped={Math.round(skipped * rate)} fps={fps} />
    </Sequence>
  );
};

export type AmbienceProps = {
  /** Through `asset("sea.wav")`. It repeats if it is shorter than `seconds`. */
  src: string;
  /** Start in the scene, in seconds. Default 0. */
  at?: number;
  /** How long it is heard, with its fades. */
  seconds: number;
  /** 0 to 1 while nobody speaks. Default 0.3. Ambience should be felt, not noticed. */
  volume?: number;
  /** What is left of it under speech, 0 to 1. Default 0.4. */
  duckTo?: number;
  /** Fades at both ends, in seconds. Default 1. */
  fade?: number;
};

/** Inside the sequence, where frames count from the start of the ambience. */
const HeardAmbience = ({ src, level, fps }: { src: string; level: (frame: number) => number; fps: number }) => (
  <Heard src={src} ambience volume={level(useCurrentFrame())} fps={fps} />
);

/**
 * A place you hear: sea, wind, a street. It comes and goes softly, and makes room by itself when someone speaks.
 * `Sound` is for things that happen. This is for what is always there.
 * @capability audio
 * @preview effects
 * @example <Ambience src={asset("sea.wav")} seconds={6} />
 */
export const Ambience = ({ src, at = 0, seconds, volume = 0.3, duckTo = 0.4, fade = 1 }: AmbienceProps) => {
  const { fps } = useVideoConfig();
  const speech = useNarration().filter((line) => line.file !== null).map((line): [number, number] => [line.at, line.at + line.seconds]);
  if (!(volume >= 0 && volume <= 1)) throw new MotionStudioError(`Ambience volume must be from 0 to 1, got ${volume}.`);
  if (!(seconds > 0)) throw new MotionStudioError(`Ambience seconds must be above 0, got ${seconds}.`);
  const start = finite(at, "Ambience at");
  const level = (frame: number) => ambienceAt(frame / fps, { start, seconds, volume, duckTo, fade }, speech);
  return (
    <Sequence from={Math.round(start * fps)} durationInFrames={Math.max(1, Math.round(seconds * fps))} layout="none" name="ambience">
      <Audio src={src} loop loopVolumeCurveBehavior="extend" volume={(frame) => level(frame) * HEADROOM} />
      <HeardAmbience src={src} level={level} fps={fps} />
    </Sequence>
  );
};
