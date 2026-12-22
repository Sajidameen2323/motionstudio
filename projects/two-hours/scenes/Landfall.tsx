import { Ambience, asset, motionAt, Sound, useClock, useCue, useStyle } from "@motionstudio/engine";
import { eyeAt } from "./Shore";
import { LATER, ShoreWorld } from "./ShoreWorld";
import { Train } from "./Train";
import { Note, SHADOW, shown, Spoken, TimeLeft, Veil } from "./Words";

/** The moment the water reaches the eye. */
export const HIT = 5.05;
export const Landfall = () => {
  const { time } = useClock();
  const { type } = useStyle();
  const place = useCue("Peraliya");
  const front = -54 + 14.6 * time; // about 50 km/h
  const after = time >= HIT + 0.18;
  const grey = after ? 1 - motionAt(time, { from: 0, to: 1, at: HIT + 0.18, duration: 0.34 }) : 0;
  return (
    <>
      {after ? <Train time={time - HIT} /> : <ShoreWorld time={time + 20} light={LATER} lens={eyeAt(1.9)} front={front} cover={motionAt(time, { from: 0, to: 1, at: HIT - 0.16, duration: 0.24 })} />}
      {grey > 0 ? <div style={{ position: "absolute", inset: 0, opacity: grey, background: "linear-gradient(#8B9290, #A5AAA3 45%, #6D7371)" }} /> : null}
      <Veil />
      <TimeLeft minutes={0} opacity={shown(time, -1, 3)} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 270, textAlign: "center", opacity: shown(time, place, 99), color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 104, letterSpacing: "-0.03em", textShadow: SHADOW }}>Peraliya</div>
      <Spoken gold={["sri", "lanka", "train"]} />
      <Note opacity={after ? shown(time, HIT + 0.4, 99) : shown(time, -1, HIT)}>{after ? "Symbolic picture" : "Animated reconstruction"}</Note>
      <Sound src={asset("wave.wav")} at={0} volume={0.4} />
      <Ambience src={asset("wind.wav")} at={HIT + 0.6} seconds={4.7} volume={0.3} />
    </>
  );
};
