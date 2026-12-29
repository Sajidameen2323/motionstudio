import { BigWords, Sounds, Stage } from "@motionstudio/engine";

const HITS = [0, 0.5, 1];

export const Promise = () => (
  <>
    <Stage />
    <BigWords times={HITS} accent={[2]} enter="slide">{"Your idea\non screen\ntoday"}</BigWords>
    <Sounds name="card" at={HITS.map((at) => at + 0.15)} volume={0.6} />
  </>
);
