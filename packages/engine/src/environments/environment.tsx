import { useId, type ReactNode } from "react";
import { Layer, useHasCamera } from "../camera/camera";
import { finite, MotionStudioError, pick } from "../core/errors";
import { useClock } from "../core/hooks";
import { useStyle } from "../styles/context";
import { sheetShadow } from "../styles/material";
import { useFormat } from "../timeline/context";
import { tonesOf, type TimeOfDay, type WeatherName } from "./light";
import { places, type PlaceDrawing, type PlaceName } from "./places";
import { weathers } from "./weather";

/**
 * Where the ground is when a scene does not say. Put characters' `y` here, or a little below it.
 * Vertical videos have it higher, so that captions and the app's buttons do not cover the feet.
 * @capability environments
 * @example const y = groundOf(useFormat()) + 40
 */
export const groundOf = ({ width, height }: { width: number; height: number }): number => Math.round(height * (height > width ? 0.7 : 0.82));

export interface EnvironmentProps {
  /** A built-in place, or your own drawing. */
  place: PlaceName | PlaceDrawing;
  /** Light and sky. `space` and `underwater` always look the same. Default "day". */
  time?: TimeOfDay;
  /** Falls behind and in front of the characters. Outdoor places only. Default "clear". */
  weather?: WeatherName;
  /** Height at which feet stand, in pixels from the top. Default `groundOf`: 82% of the frame, or 70% in a vertical video. */
  ground?: number;
  /** Give `children` the colour of the light, so that nobody glows in the dark. Default true. */
  light?: boolean;
  /** Characters and props. Drawn between the background and whatever is in the foreground. */
  children?: ReactNode;
}

const still: Record<string, true> = { space: true, underwater: true, room: true };

/**
 * A complete background that lives: clouds drift, trees sway, lamps light up. Use inside a
 * `Stage`. Inside a `Camera` its parts move at different speeds, which gives depth.
 * @capability environments
 * @preview environments
 * @example <Camera shots={shots}><Stage><Environment place="city" time="night" weather="rain"><Character design="juno" x={900} y={886} /></Environment></Stage></Camera>
 */
export const Environment = ({ place, time = "day", weather = "clear", ground, light = true, children }: EnvironmentProps) => {
  const { width, height } = useFormat();
  const { time: clock } = useClock();
  const { scenery, palette, medium: { relief } } = useStyle();
  const hasCamera = useHasCamera();
  const id = useId().replaceAll(":", "");
  const draw: PlaceDrawing = typeof place === "function" ? place : pick<PlaceDrawing>(places, place, "place");
  const fall = pick(weathers, weather, "weather");
  if (fall && typeof place === "string" && still[place]) {
    throw new MotionStudioError(`There is no weather in "${place}". Remove \`weather\`, or choose an outdoor place.`);
  }
  pick({ day: 1, sunset: 1, night: 1 }, time, "time of day");
  const floor = finite(ground ?? groundOf({ width, height }), "Environment `ground`");
  // Tall formats get taller trees and houses, without filling the sky.
  const short = Math.min(width, height) / 1080;
  const unit = short * Math.max(1, (floor / (886 * short)) ** 0.6);
  const tones = tonesOf(time, weather, scenery);
  const layers = draw({ ...tones, clock, width, height, ground: floor, unit, id });
  const at = (depth: number, key: string | number, drawing: ReactNode) => {
    // Scenery is far too large for plastic or blocks, but sheets of paper make a lovely theatre.
    const art = relief === "cutout" && depth > 0.04 && typeof key === "number" ? <g style={{ filter: sheetShadow(palette) }}>{drawing}</g> : drawing;
    return hasCamera ? <Layer key={key} depth={depth}>{art}</Layer> : <g key={key}>{art}</g>;
  };
  const paint = { clock, width, height, ground: floor, unit, night: time === "night" };
  const [r, g, b] = typeof place === "string" && still[place] && place !== "room" ? [1, 1, 1] : tones.cast;
  const lit = light && Math.min(r, g, b) < 1;
  return (
    <>
      {layers.map(({ depth, art }, i) => (depth <= 1 ? at(depth, i, art) : null))}
      {fall ? at(0, "far-weather", fall(paint, false)) : null}
      {lit ? (
        <>
          <filter id={`${id}-cast`} colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse" x={-width * 0.5} y={-height * 0.5} width={width * 2} height={height * 2}>
            <feColorMatrix values={`${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0`} />
          </filter>
          <g filter={`url(#${id}-cast)`}>{children}</g>
        </>
      ) : children}
      {layers.map(({ depth, art }, i) => (depth > 1 ? at(depth, i, art) : null))}
      {fall ? at(0, "near-weather", fall(paint, true)) : null}
    </>
  );
};
