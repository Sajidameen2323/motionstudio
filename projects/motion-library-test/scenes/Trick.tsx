import { Backdrop, Sound, Text, useCue, useNarration } from "@motionstudio/engine";

export const Trick = () => {
  const times = (useNarration()[0]?.words ?? []).map((word) => word.start - 0.08);
  const trick = useCue("trick");
  return (
    <>
      <Backdrop pattern="dots" />
      <Text size={190} times={times} duration="fast" emphasis={["timing"]} mark="underline">
        {"Timing is\nthe whole trick."}
      </Text>
      <Sound name="chime" at={trick + 0.25} volume={0.35} />
    </>
  );
};
