import { BigWords, Sound, Stage } from "@motionstudio/engine";

const HITS = [0, 0.5, 1];

export const Promise = () => (
  <>
    <Stage />
    <BigWords times={HITS} accent={[2]} enter="slide">{"Your idea\non screen\ntoday"}</BigWords>
    {HITS.map((at) => <Sound key={at} name="whoosh" at={at + 0.1} volume={0.6} />)}
  </>
);
