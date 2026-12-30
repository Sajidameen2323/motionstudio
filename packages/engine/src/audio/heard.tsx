import { createContext, useContext, useId, type ReactNode } from "react";
import { Artifact, useCurrentFrame } from "remotion";

/** What one sound of a scene plays during one frame. `ms preview` and `ms render` compare it with the voice. */
export interface HeardSound {
  src: string;
  ambience: boolean;
  /** Frame of the video, and the frame at which this sound began. */
  frame: number;
  start: number;
  /** Position in the file, in seconds. */
  second: number;
  rate: number;
  volume: number;
}

/** Name that every report starts with. */
export const HEARD = "motionstudio-heard/";

const VideoFrameContext = createContext<number | null>(null);

/** Frame of the whole video. Null where no video is around it, as in the gallery. */
export const useVideoFrame = () => useContext(VideoFrameContext);

/** Tells the sounds in a scene which frame of the whole video it is: a scene counts its own frames from 0. */
export const VideoFrame = ({ children }: { children: ReactNode }) => (
  <VideoFrameContext.Provider value={useCurrentFrame()}>{children}</VideoFrameContext.Provider>
);

/** Reports a sound while rendering. Draws nothing, and does nothing in the preview. */
export const Heard = ({ src, ambience = false, volume, rate = 1, skipped = 0, fps }: {
  src: string; ambience?: boolean; volume: number; rate?: number; skipped?: number; fps: number;
}) => {
  const frame = useContext(VideoFrameContext);
  const local = useCurrentFrame();
  const id = useId().replace(/\W/g, "");
  if (frame === null || volume <= 0) return null;
  const heard: HeardSound = { src, ambience, frame, start: frame - local, second: (skipped + local * rate) / fps, rate, volume };
  return <Artifact filename={`${HEARD}${id}-${frame}.json`} content={JSON.stringify(heard)} />;
};
