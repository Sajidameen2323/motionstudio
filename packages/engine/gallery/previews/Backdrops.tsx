import { Backdrop, backdrops, useFormat } from "@motionstudio/engine";
import type { BackdropName } from "@motionstudio/engine";

export const Backdrops = () => {
  const { width, height } = useFormat();
  return (Object.keys(backdrops) as BackdropName[]).map((name, i) => (
    <div
      key={name}
      style={{
        position: "absolute", width, height, left: (i % 2) * (width / 2), top: Math.floor(i / 2) * (height / 2),
        transform: "scale(0.5)", transformOrigin: "0 0", overflow: "hidden",
      }}
    >
      <Backdrop pattern={name} strength={0.5} />
    </div>
  ));
};
