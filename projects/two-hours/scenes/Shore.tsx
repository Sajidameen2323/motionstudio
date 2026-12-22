import { Ambience, asset, useClock, useCue } from "@motionstudio/engine";
import { EARLY, ShoreWorld } from "./ShoreWorld";
import { Note, PlaceAndDate, shown, Spoken, TimeLeft, Veil } from "./Words";

/** The first picture. The landfall returns to the same place. */
export const eyeAt = (push: number) => ({ eye: [-0.3, 2.9, 22 - push] as const, look: [0.1, 3.5, -10] as const, fov: 47, focus: 15, blur: 0.12 });

/** Nothing happens here yet. That is the threat. */
export const Shore = () => {
  const { time } = useClock();
  const two = useCue("two hours");
  return (
    <>
      <ShoreWorld time={time} light={EARLY} lens={eyeAt(0.32 * time)} />
      <Veil />
      <Ambience src={asset("sea.wav")} seconds={7} volume={0.3} fade={0.4} />
      <PlaceAndDate opacity={shown(time, -1, two + 0.05)} />
      <TimeLeft minutes={120} opacity={shown(time, two + 0.05, 99)} />
      <Spoken gold={["two", "hours", "no"]} />
      <Note>Animated reconstruction</Note>
    </>
  );
};
