import { Stage, Steps, useCue, useFormat } from "@motionstudio/engine";

export const Recap = () => {
  const { width, height } = useFormat();
  const room = Math.min(width * 0.8, height);
  return (
    <>
      <Stage />
      <Steps
        x={(width - room) / 2} y={height * 0.44} width={room} size={Math.min(width, height) * 0.075}
        items={["Grains sink", "The root grows down", "The shoot grows up"]} times={[useCue("grains"), useCue("root"), useCue("shoot")]}
      />
    </>
  );
};
