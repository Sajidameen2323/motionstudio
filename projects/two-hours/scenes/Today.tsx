import { Ambience, asset, keyframesAt, motionAt, Sound, useClock, useCue, useStyle } from "@motionstudio/engine";
import { Hill } from "./Hill";
import { eyeAt } from "./Shore";
import { LATER, ShoreWorld } from "./ShoreWorld";
import { Note, SHADOW, shown, Spoken, Veil } from "./Words";

/** The same beach, today. The sea shows its three signs, one after the other, and people go up. */
export const Today = () => {
  const { time } = useClock();
  const { type, palette } = useStyle();
  const quake = useCue("strong earthquake"), drains = useCue("suddenly drains"), roar = useCue("a roar"), wait = useCue("don't wait"), high = useCue("high ground"), last = useCue("this time");
  const go = wait - 0.12, top = last - 0.3;
  const shake = time > quake - 0.1 && time < quake + 1.5 ? 9 * Math.sin(Math.min(1, (time - quake + 0.1) / 0.3) * 1.57) * Math.exp(-Math.max(0, time - quake - 0.4) * 2.4) : 0;
  const level = keyframesAt(time, [{ at: drains - 0.4, value: 0 }, { at: drains + 1.9, value: -2.7, ease: "move" }]);
  const front = time < roar - 0.3 ? -9999 : -108 + 13 * (time - roar + 0.3);
  // The eye rises, so that the bare sea floor can be seen behind the boat.
  const rise = motionAt(time, { from: 0, to: 1, at: quake + 0.7, duration: 2.6, ease: "move" }), base = eyeAt(0.6 + 0.16 * Math.min(time, quake + 0.7));
  const lens = { ...base, eye: [base.eye[0], base.eye[1] + 4.6 * rise, base.eye[2]] as const, look: [base.look[0], base.look[1] - 1.9 * rise, base.look[2]] as const };
  const signs = [["Strong shaking", quake], ["Sea drains away", drains], ["Loud roar", roar]] as const;
  return (
    <>
      {time < go ? (
        <div style={{ position: "absolute", inset: 0, transform: `translate(${Math.sin(time * 79) * shake}px, ${Math.cos(time * 67) * shake}px) scale(${1 + shake * 0.0024})` }}>
          <ShoreWorld time={time + 40} light={{ ...LATER, sun: [-6, 5.4, -6], exposure: 0.82 }} lens={lens} level={level} front={front} tower tremble={shake / 9} />
        </div>
      ) : <Hill time={time < top ? time - go : time - top} top={time >= top} />}
      <Veil />
      <div style={{ position: "absolute", left: 100, top: 250, opacity: 1 - motionAt(time, { from: 0, to: 1, at: go - 0.05, duration: 0.05 }), color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 66, letterSpacing: "-0.02em", textShadow: SHADOW }}>
        {signs.map(([text, at], i) => <div key={text} style={{ display: "flex", alignItems: "center", gap: 26, marginBottom: 20, opacity: shown(time, at - 0.05, 99), transform: `translateX(${motionAt(time, { from: -40, to: 0, at: at - 0.05, duration: 0.35, ease: "enter" })}px)` }}><span style={{ color: palette.accent }}>{i + 1}</span>{text}</div>)}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 260, textAlign: "center", opacity: shown(time, high, top), color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 800, fontSize: 112, letterSpacing: "-0.03em", textShadow: SHADOW }}>High ground</div>
      <Spoken gold={["wait", "high", "ground", "two", "hours"]} />
      <Note opacity={shown(time, last + 2.5, 99)}>Sources: USGS, NOAA, US National Weather Service</Note>
      <Ambience src={asset("sea.wav")} seconds={go + 0.6} volume={0.28} fade={0.8} />
      <Sound src={asset("roar.wav")} at={roar - 0.35} volume={0.3} />
      <Ambience src={asset("wind.wav")} at={go} seconds={19.5 - go} volume={0.26} fade={1.2} />
    </>
  );
};
