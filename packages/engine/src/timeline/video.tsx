import { TransitionSeries } from "@remotion/transitions";
import { Fragment } from "react";
import type { FC } from "react";
import { Composition } from "remotion";
import { VideoFrame } from "../audio/heard";
import { Soundtrack } from "../audio/soundtrack";
import { StyleProvider } from "../styles/context";
import { Treatment } from "../styles/material";
import { Captions } from "../typography/captions";
import { FormatContext, NarrationContext } from "./context";
import type { VideoDefinition } from "./plan";
import { presentationOf, transitionTiming } from "./transitions";

export interface VideoProps {
  /** Result of `defineVideo`. */
  video: VideoDefinition;
}

/**
 * Plays a defined video: scenes in order, with their transitions, styles, narration and music.
 * `createRoot` renders it for you.
 * @capability timeline
 * @preview transitions
 * @example <Video video={video} />
 */
export const Video = ({ video }: VideoProps) => (
  <FormatContext.Provider value={video.format}>
    <StyleProvider style={video.style}>
      <VideoFrame>
      <TransitionSeries>
        {video.plan.scenes.map((planned, index) => {
          const scene = video.scenes[index];
          if (!scene) return null;
          const Scene = scene.component;
          const out = planned.transitionOut;
          const handover = out && presentationOf(out.type, out.from);
          const content = (
            <NarrationContext.Provider value={planned.narration}>
              <Treatment>
                <Scene />
                {video.plan.captions ? <Captions /> : null}
              </Treatment>
            </NarrationContext.Provider>
          );
          return (
            <Fragment key={planned.id}>
              <TransitionSeries.Sequence name={planned.id} durationInFrames={planned.durationInFrames}>
                {scene.style ? <StyleProvider style={scene.style}>{content}</StyleProvider> : content}
              </TransitionSeries.Sequence>
              {out && handover ? (
                <TransitionSeries.Transition
                  presentation={handover.presentation}
                  timing={transitionTiming(out.durationInFrames, handover.ease)}
                />
              ) : null}
            </Fragment>
          );
        })}
      </TransitionSeries>
      <Soundtrack plan={video.plan} />
      </VideoFrame>
    </StyleProvider>
  </FormatContext.Provider>
);

/**
 * Build the root that makes videos available to the renderer and to Remotion Studio.
 * Pass it to `registerRoot` in the project's index.ts: Remotion looks for that call in the file.
 * @capability timeline
 * @example registerRoot(createRoot(video))
 */
export const createRoot = (...videos: VideoDefinition[]): FC => {
  const entries = videos.map((video) => ({
    plan: video.plan,
    component: () => <Video video={video} />,
  }));
  return () => (
    <>
      {entries.map(({ plan, component }) => {
        const { id, width, height, fps, durationInFrames } = plan;
        return (
          <Composition
            key={id}
            id={id}
            component={component}
            width={width}
            height={height}
            fps={fps}
            durationInFrames={durationInFrames}
            defaultProps={{ plan }}
          />
        );
      })}
    </>
  );
};
