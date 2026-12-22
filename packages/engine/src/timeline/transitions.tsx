import type {
  TransitionPresentation, TransitionPresentationComponentProps, TransitionTiming,
} from "@remotion/transitions";
import type { CSSProperties, FC } from "react";
import { AbsoluteFill } from "remotion";
import { resolveEase, type Ease } from "../core/easing";
import { pick } from "../core/errors";
import { useStyle } from "../styles/context";
import { useFormat } from "./context";

export type TransitionFrom = "left" | "right" | "top" | "bottom";
type Options = { from: TransitionFrom };
type Props = TransitionPresentationComponentProps<Options>;
type Look = (progress: number, entering: boolean, from: TransitionFrom) => CSSProperties;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Offset in percent of something that starts fully outside the `from` edge. */
const offset = (from: TransitionFrom, amount: number) => {
  const sign = from === "right" || from === "bottom" ? 1 : -1;
  const axis = from === "left" || from === "right" ? "X" : "Y";
  return `translate${axis}(${sign * amount * 100}%)`;
};

/** Clips to the part that a wave coming from the `from` edge has already covered. */
const covered = (from: TransitionFrom, amount: number) => {
  const hidden = `${(1 - amount) * 100}%`;
  return {
    left: `inset(0 ${hidden} 0 0)`,
    right: `inset(0 0 0 ${hidden})`,
    top: `inset(0 0 ${hidden} 0)`,
    bottom: `inset(${hidden} 0 0 0)`,
  }[from];
};

const styled = (look: Look): FC<Props> => {
  const Presentation: FC<Props> = ({ children, presentationProgress, presentationDirection, passedProps }) => (
    <AbsoluteFill style={look(presentationProgress, presentationDirection === "entering", passedProps.from)}>
      {children}
    </AbsoluteFill>
  );
  return Presentation;
};

const Fade = styled((p, entering) => (entering ? { opacity: p } : {}));

const Push = styled((p, entering, from) => ({
  // Scenes overlap by a thousandth, or a hairline gap would show between them.
  transform: entering ? offset(from, Math.max(0, 1 - p - 0.001)) : offset(from, -p),
}));

const Zoom = styled((p, entering) =>
  entering
    ? // Never scaled down: its own edges would show.
      { opacity: clamp((p - 0.4) / 0.35) }
    : { transform: `scale(${1 + 2.5 * p ** 1.5})` },
);

const Iris: FC<Props> = ({ children, presentationProgress, presentationDirection }) => {
  const { width, height } = useFormat();
  const radius = (Math.hypot(width, height) / 2) * presentationProgress;
  return (
    <AbsoluteFill
      style={presentationDirection === "entering" ? { clipPath: `circle(${radius}px at 50% 50%)` } : {}}
    >
      {children}
    </AbsoluteFill>
  );
};

const Sweep: FC<Props> = ({ children, presentationProgress, presentationDirection, passedProps: { from } }) => {
  const { palette } = useStyle();
  if (presentationDirection === "exiting") return <AbsoluteFill>{children}</AbsoluteFill>;
  // Two bands lead and the new scene follows, so all three need room to finish.
  const wave = (delay: number) => clamp(presentationProgress * 1.36 - delay);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: palette.series[1], clipPath: covered(from, wave(0)) }} />
      <AbsoluteFill style={{ backgroundColor: palette.accent, clipPath: covered(from, wave(0.18)) }} />
      <AbsoluteFill style={{ clipPath: covered(from, wave(0.36)) }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

interface Transition {
  component: FC<Props>;
  ease: Ease;
}

/**
 * Ways to get from one scene to the next.
 * - `cut`: no overlap. The right choice most of the time.
 * - `fade`: cross-dissolve. Time passing or a change of mood.
 * - `push`: the new scene shoves the old one out. Next step in a sequence. Uses `from`.
 * - `sweep`: bands of the style's colours cross the frame. A new chapter. Uses `from`.
 * - `zoom`: flies into the scene until the next one takes over. Going deeper into a subject.
 * - `iris`: a circle opens from the middle. Cartoon openings and punchlines.
 * @capability timeline
 * @preview transitions
 * @example { id: "intro", seconds: 4, component: Intro, transitionOut: { type: "push", from: "right" } }
 */
export const transitions = {
  cut: null,
  fade: { component: Fade, ease: "move" },
  push: { component: Push, ease: "move" },
  sweep: { component: Sweep, ease: "move" },
  zoom: { component: Zoom, ease: "move" },
  iris: { component: Iris, ease: "move" },
} satisfies Record<string, Transition | null>;

export type TransitionName = keyof typeof transitions;

export const resolveTransition = (name: TransitionName): Transition | null =>
  pick<Transition | null>(transitions, name, "transition");

export const presentationOf = (
  name: TransitionName,
  from: TransitionFrom,
): { presentation: TransitionPresentation<Options>; ease: Ease } | null => {
  const transition = resolveTransition(name);
  return transition && { presentation: { component: transition.component, props: { from } }, ease: transition.ease };
};

export const transitionTiming = (frames: number, ease: Ease): TransitionTiming => ({
  getDurationInFrames: () => frames,
  getProgress: ({ frame }) => resolveEase(ease)(clamp(frame / frames)),
});
