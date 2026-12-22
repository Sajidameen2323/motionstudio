import { Animate, Camera, Captions, Draw, Sound, Stage, useCue, useStyle } from "@motionstudio/engine";
import { ballY, Card } from "./Card";

const SPACING = 350;
const Y = 480;
const CARDS = [-2, -1, 0, 1, 2].map((place) => ({ place, x: 960 + place * SPACING, u: 0.5 + place * 0.2 }));

export const Still = () => {
  const { palette } = useStyle();
  const begins = useCue("begins");
  const disagree = useCue("disagree");
  const edge = Y + ballY(0.1);
  const arc = `M ${960 - 2 * SPACING} ${edge} Q 960 ${edge - 2 * (edge - Y - ballY(0.5))} ${960 + 2 * SPACING} ${edge}`;
  return (
    <>
      <Camera
        shots={[
          { at: 0, y: Y, zoom: 1.45 },
          { at: begins, y: Y, zoom: 1.7, ease: "linear" },
          { at: disagree + 0.1, zoom: 1 },
        ]}
      >
        <Stage>
          {CARDS.map(({ place, x, u }) =>
            place === 0 ? (
              <Card key={place} x={x} y={Y} u={u} />
            ) : (
              <Animate key={place} enter="pop" ease="overshoot" at={begins + 0.3 + Math.abs(place) * 0.16}>
                <Card x={x} y={Y} u={u} />
              </Animate>
            ),
          )}
          <Draw d={arc} at={disagree} duration="slow" stroke={palette.ink} strokeWidth={6} arrow />
        </Stage>
      </Camera>
      <Captions />
      <Sound name="whoosh" at={begins + 0.35} volume={0.35} />
      <Sound name="pop" at={begins + 0.46} volume={0.4} />
      <Sound name="pop" at={begins + 0.62} volume={0.4} rate={1.15} />
      <Sound name="scribble" at={disagree} volume={0.3} rate={0.7} />
    </>
  );
};
