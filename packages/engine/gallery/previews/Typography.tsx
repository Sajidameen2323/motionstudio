import { Counter, Stage, Text } from "@motionstudio/engine";

export const Typography = () => (
  <>
    <Stage />
    <Text y={190} size={120} emphasis={["rise"]} mark="underline">Words rise into place</Text>
    <Text y={400} size={120} reveal="pop" by="letter" emphasis={["pop"]} mark="marker">Letters pop</Text>
    <Text y={590} size={64} role="body" reveal="drift" by="line" align="left" x={120} width={900}>
      {"Lines drift in, for reading.\nThe second follows the first."}
    </Text>
    <Text y={880} size={64} role="body" reveal="type" by="letter" align="left" x={120}>Typed, one at a time</Text>
    <Counter to={1250} x={1440} y={720} size={240} duration={1.2} />
  </>
);
