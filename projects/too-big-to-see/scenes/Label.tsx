import { motionAt, useClock, useStyle } from "@motionstudio/engine";
import type { ReactNode } from "react";

/** A few words in the upper part of the frame, dark behind so that they can be read on ice and sky. */
export const Label = ({ at, until, title, note, top = 230 }: { at: number; until: number; title?: ReactNode; note?: ReactNode; top?: number }) => {
  const { time } = useClock();
  const { type } = useStyle();
  const seen = motionAt(time, { from: 0, to: 1, at, duration: 0.25 }) * (1 - motionAt(time, { from: 0, to: 1, at: until - 0.2, duration: 0.2 }));
  if (seen <= 0) return null;
  return (
    <div style={{ opacity: seen, position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: "0 0 auto 0", height: top + 390, background: "linear-gradient(rgba(0,0,0,0.6), rgba(0,0,0,0.46) 55%, rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: 80, right: 80, top, color: "#FFFFFF", fontFamily: `"${type.display}"`, fontWeight: 700, fontSize: 52, lineHeight: 1.25, letterSpacing: "-0.015em", textShadow: "0 2px 14px rgba(0,0,0,0.55)" }}>
        {title}
        <div style={{ fontFamily: `"${type.body}"`, fontWeight: 500, fontSize: 34, letterSpacing: 0, marginTop: 6 }}>{note}</div>
      </div>
    </div>
  );
};
