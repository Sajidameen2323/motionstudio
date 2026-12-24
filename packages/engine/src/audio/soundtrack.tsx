import { Audio } from "@remotion/media";
import { getInputProps, Sequence, staticFile } from "remotion";
import type { PlannedMusic, VideoPlan } from "../timeline/plan";
import { Sound } from "./sound";
import { HEADROOM, hushSpans, mixedMusic, mixedVoice, musicVolumeAt, speechSpans } from "./mix";

/** Narration and music of a whole video. `Video` adds it: there is nothing to place by hand. */
export const Soundtrack = ({ plan }: { plan: VideoPlan }) => {
  const { fps, scenes } = plan;
  // Measured by `ms` before it renders. Studio plays the guess in the plan.
  const settled = getInputProps().music as Partial<PlannedMusic> | undefined;
  const music = plan.music && { ...plan.music, ...settled };
  const speech = speechSpans(plan);
  const hush = hushSpans(plan);
  // Set by `ms` once it has made the files for `makeRoom` and `space`. Studio plays the sounds as they are.
  const mixed = getInputProps().mixed === true;
  return (
    <>
      {scenes.flatMap((scene) =>
        scene.narration.map((line) =>
          line.file === null ? null : (
            <Sequence key={line.id} name={line.id} layout="none" from={scene.from + Math.round(line.at * fps)}>
              <Audio src={staticFile(mixed && line.space !== null ? mixedVoice(line.file, line.space) : line.file)} volume={HEADROOM} />
            </Sequence>
          ),
        ),
      )}
      {scenes.flatMap((scene) => scene.sounds.map(({ at, ...sound }, i) => <Sound key={`${scene.id}-${i}`} {...sound} at={scene.from / fps + at} />))}
      {music ? (
        <Audio
          src={mixed && music.makeRoom > 0 ? staticFile(mixedMusic(plan.id)) : music.src} loop loopVolumeCurveBehavior="extend"
          volume={(frame) => musicVolumeAt(frame / fps, plan.durationInFrames / fps, music, speech, hush) * HEADROOM}
        />
      ) : null}
    </>
  );
};
