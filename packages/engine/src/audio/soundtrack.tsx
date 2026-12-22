import { Audio } from "@remotion/media";
import { Sequence, staticFile } from "remotion";
import type { VideoPlan } from "../timeline/plan";
import { Sound } from "./sound";
import { HEADROOM, hushSpans, musicVolumeAt, speechSpans } from "./mix";

/** Narration and music of a whole video. `Video` adds it: there is nothing to place by hand. */
export const Soundtrack = ({ plan }: { plan: VideoPlan }) => {
  const { fps, music, scenes } = plan;
  const speech = speechSpans(plan);
  const hush = hushSpans(plan);
  return (
    <>
      {scenes.flatMap((scene) =>
        scene.narration.map((line) =>
          line.file === null ? null : (
            <Sequence key={line.id} name={line.id} layout="none" from={scene.from + Math.round(line.at * fps)}>
              <Audio src={staticFile(line.file)} volume={HEADROOM} />
            </Sequence>
          ),
        ),
      )}
      {scenes.flatMap((scene) => scene.sounds.map(({ at, ...sound }, i) => <Sound key={`${scene.id}-${i}`} {...sound} at={scene.from / fps + at} />))}
      {music ? (
        <Audio
          src={music.src} loop loopVolumeCurveBehavior="extend"
          volume={(frame) => musicVolumeAt(frame / fps, plan.durationInFrames / fps, music, speech, hush) * HEADROOM}
        />
      ) : null}
    </>
  );
};
