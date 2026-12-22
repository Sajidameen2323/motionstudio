import { Character, Move3D, Scene3D, Sound, Stage, styles, StyleProvider, Text, Text3D, Treatment, useClock, useStyle, type Shot3D, type StyleName } from "@motionstudio/engine";

const BEAT = 0.5;
/** Ends with the style of this film. */
const ORDER: StyleName[] = ["cartoon", "whiteboard", "cinematic", "paper-cutout", "kinetic", "infographic", "isometric", "minimal-vector", "motion-graphics", "3d-motion"];
const shots: Shot3D[] = [{ at: 0, position: [-1.2, 2.6, 11], target: [-0.6, 1.6, 0] }];
const title = (name: string) => name.replace("-", " ").replace("3d", "3D");

/** The same pose and the same picture. Only the style changes, on every beat. */
const Picture = ({ name }: { name: StyleName }) => {
  const { palette } = useStyle();
  return (
    <>
      <Stage>
        <Character design="juno" x={560} y={1010} scale={1.12} acting={[{ at: 0, expression: "delighted", gesture: "present", look: "right" }]} />
      </Stage>
      <Scene3D shots={shots} floor={0} shadow={0.2}>
        <Move3D position={[2.2, 0.75, 0]} idle="sway" period={4}><Text3D size={3.1} depth={0.9} bevel={0.07} color={palette.accent}>10</Text3D></Move3D>
      </Scene3D>
      <Text x={1330} y={925} size={title(name).length > 13 ? 84 : 112} width={1000} by="all" at={-1}>{name === "3d-motion" ? "styles" : title(name)}</Text>
    </>
  );
};

export const Styles = () => {
  const { time } = useClock();
  const name = ORDER[Math.min(ORDER.length - 1, Math.floor(time / BEAT + 0.001))] ?? "3d-motion";
  if (Object.keys(styles).length !== ORDER.length) throw new Error("The engine has another number of styles now. Change this scene.");
  return (
    <>
      <StyleProvider key={name} style={name}><Treatment><Picture name={name} /></Treatment></StyleProvider>
      {ORDER.map((style, i) => <Sound key={style} name={i === ORDER.length - 1 ? "thud" : "tick"} at={i * BEAT} volume={0.6} rate={1 + (i % 4) * 0.08} />)}
    </>
  );
};
