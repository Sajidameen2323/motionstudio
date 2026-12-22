import { Captions, Counter, Sound, Stage, Text, useClock, useCue } from "@motionstudio/engine";
import { Card } from "./Card";

const PERIOD = 0.9;

/** Moments at which the picture changes: two a second at first, twenty-four from `full` onwards. */
const changes = (full: number, end: number) => {
  const times = [0];
  for (let time = 0; time < end; ) {
    const share = Math.min(1, Math.max(0, time / full));
    time += 1 / (2 + 22 * share ** 3);
    times.push(time);
  }
  return times;
};

export const Count = () => {
  const { time, duration } = useClock();
  const spoken = useCue("twenty-four");
  const full = useCue("every second");
  const times = changes(full, duration);
  const shown = times.findLast((at) => at <= time) ?? 0;
  return (
    <>
      <Stage>
        <g transform="translate(620 480) scale(1.55)">
          <Card x={0} y={0} u={(shown / PERIOD) % 1} />
        </g>
      </Stage>
      <Counter from={2} to={24} at={spoken - 0.2} duration={full - spoken + 0.2} x={1290} y={420} size={340} ease="move" />
      <Text role="body" reveal="drift" by="all" at={spoken} x={1290} y={620} width={800} size={64}>
        pictures every second
      </Text>
      <Captions />
      {times.filter((at) => at > 0 && at < full).map((at) => (
        <Sound key={at} name="tick" at={at} volume={0.25} />
      ))}
    </>
  );
};
