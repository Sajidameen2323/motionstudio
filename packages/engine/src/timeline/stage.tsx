import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { Backdrop } from "../effects/backdrop";
import { useStyle } from "../styles/context";
import { useFormat } from "./context";

export interface StageProps {
  /** Background colour. Default: the style's own, with its pattern. */
  background?: string;
  /** Outline the safe area while composing. Never leave on for a final render. */
  showSafeArea?: boolean;
  children?: ReactNode;
}

/**
 * Root of a scene: full frame, style background, and an SVG canvas whose units are pixels
 * of the video format. Draw directly in it with SVG elements.
 * @capability timeline
 * @preview stage
 * @example <Stage><circle cx={960} cy={540} r={80} fill={palette.accent} /></Stage>
 */
export const Stage = ({ background, showSafeArea = false, children }: StageProps) => {
  const { palette, type, backdrop } = useStyle();
  const { width, height, safe } = useFormat();
  return (
    <AbsoluteFill style={{ backgroundColor: background ?? palette.background }}>
      {background === undefined && backdrop ? <Backdrop {...backdrop} /> : null}
      <svg
        width={width}
        height={height}
        style={{ position: "absolute" }}
        viewBox={`0 0 ${width} ${height}`}
        fontFamily={`"${type.body}"`}
        fontWeight={type.bodyWeight}
        // Drawings may reach past the frame, where a camera move can bring them into view.
        overflow="visible"
      >
        {children}
        {showSafeArea ? (
          <rect
            x={safe.left}
            y={safe.top}
            width={width - safe.left - safe.right}
            height={height - safe.top - safe.bottom}
            fill="none"
            stroke={palette.accent}
            strokeWidth={3}
            strokeDasharray="16 12"
          />
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};
