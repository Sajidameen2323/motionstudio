import {
  keyframesAt, squashStretch, useClock, useMotion, useStagger, useStyle, velocityAt,
} from "@motionstudio/engine";
import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";

const LAND = 1.5;
/** The first i has no dot of its own: the ball becomes it. */
const LETTERS = [..."Mot\u0131onStudio"];
const DOTLESS = 3;

/** Height of the ball above its resting place, in em. */
const heightAt = (time: number) =>
  keyframesAt(time, [
    { at: LAND - 0.55, value: 3.4 },
    { at: LAND, value: 0, ease: "fall" },
    { at: LAND + 0.2, value: 0.32, ease: (t) => 1 - (1 - t) ** 2 },
    { at: LAND + 0.4, value: 0, ease: "fall" },
  ]);

const Ball = () => {
  const { palette } = useStyle();
  const { time } = useClock();
  const contact = keyframesAt(time, [
    { at: LAND, value: 0 },
    { at: LAND + 0.05, value: -0.4, ease: "enter" },
    { at: LAND + 0.16, value: 0 },
  ]);
  const speed = Math.abs(velocityAt(heightAt, time));
  const { scaleX, scaleY } = squashStretch(Math.min(0.3, speed / 45) + contact);
  return (
    <span
      style={{
        position: "absolute", left: "50%", bottom: "1.14em", width: "0.2em", height: "0.2em",
        marginLeft: "-0.1em", borderRadius: "50%", backgroundColor: palette.accent,
        transformOrigin: "50% 100%",
        transform: `translateY(${-heightAt(time)}em) scale(${scaleX}, ${scaleY})`,
      }}
    />
  );
};

const Letter = ({ index, children }: { index: number; children: ReactNode }) => {
  const { time } = useClock();
  const at = useStagger({ gap: "tight", at: 0.35 })(index);
  const y = useMotion({ from: 1.4, to: 0, at, duration: "slow" });
  // The landing pushes nearby letters down, weaker and later the further away they are.
  const distance = Math.abs(index - DOTLESS);
  const push = 0.07 / (1 + distance * 0.9);
  const hit = LAND + distance * 0.025;
  const jolt = keyframesAt(time, [
    { at: hit, value: 0 },
    { at: hit + 0.06, value: push, ease: "enter" },
    { at: hit + 0.6, value: 0, ease: "settle" },
  ]);
  return (
    <span style={{ display: "inline-block", position: "relative" }}>
      <span style={{ display: "inline-block", overflow: "hidden", padding: "0.1em 0", margin: "-0.1em 0" }}>
        <span style={{ display: "inline-block", transform: `translateY(${y + jolt}em)` }}>
          {children}
        </span>
      </span>
      {index === DOTLESS ? <Ball /> : null}
    </span>
  );
};

export const Wordmark = () => {
  const { palette, type } = useStyle();
  const push = useMotion({ from: 1, to: 1.05, duration: 3.5, ease: "linear" });
  return (
    <AbsoluteFill
      style={{ backgroundColor: palette.background, alignItems: "center", justifyContent: "center" }}
    >
      <div
        style={{
          fontFamily: `"${type.display}"`, fontWeight: type.displayWeight, fontSize: 260,
          letterSpacing: `${type.tracking}em`, lineHeight: 1.2, color: palette.ink,
          whiteSpace: "nowrap", transform: `scale(${push})`,
        }}
      >
        {LETTERS.map((letter, index) => (
          <Letter key={index} index={index}>
            {letter}
          </Letter>
        ))}
      </div>
    </AbsoluteFill>
  );
};
