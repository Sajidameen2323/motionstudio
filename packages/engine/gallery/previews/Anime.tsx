import {
  AnimeFigure, AnimePortrait, AnimeSky, asset, Camera, Cel, ImpactFrame, Plate, Slash, SpeedLines, Stage, useClock, type PortraitDesign,
} from "@motionstudio/engine";

const people: PortraitDesign[] = [
  { hair: { cut: "topknot", color: "#1E1B24" }, eyes: { color: "#6B4A30" }, outfit: { main: "#8A3126", trim: "#D9C39A" }, scarf: "#E3D2A6", marks: <path d="M -96 -40 L -78 18 L -84 80" fill="none" stroke="#B9685A" strokeWidth={7} strokeLinecap="round" /> },
  { hair: { cut: "long", color: "#E4DFF0", shine: "#FFFFFF" }, eyes: { color: "#E0453A", glow: true }, face: "gaunt", skin: "#E6D3D0", outfit: { main: "#2A2440", trim: "#C9A24E" } },
  { hair: { cut: "spiky", color: "#D98A2B" }, eyes: { color: "#2E8FA8" }, face: "soft", outfit: { main: "#24506B", trim: "#F1E4C4" } },
  { hair: { cut: "short", color: "#6A4A36" }, eyes: { color: "#4E6A3A" }, outfit: { main: "#4A4F5C", trim: "#9AA3B5" } },
];

export const AnimePortraits = () => (
  <Stage>
    <AnimePortrait design={people[0] ?? {}} x={260} y={440} scale={0.82} rim="#FF9A5C" />
    <AnimePortrait design={people[1] ?? {}} x={730} y={440} scale={0.82} turn={-0.4} moods={[{ at: 0, mood: "smirk" }]} shadow="left" />
    <AnimePortrait design={people[2] ?? {}} x={1200} y={440} scale={0.82} moods={[{ at: 0, mood: "shock" }]} />
    <AnimePortrait design={people[3] ?? {}} x={1670} y={440} scale={0.82} turn={-0.3} moods={[{ at: 0, mood: "rage" }]} rim="#6FC4E8" shadow="left" />
  </Stage>
);

export const AnimeFigures = () => (
  <Stage background="#4A5478">
    <AnimeFigure design={people[0] ?? {}} pose="guard" weapon="katana" x={230} y={530} scale={0.5} />
    <AnimeFigure design={people[0] ?? {}} pose="ready" weapon="katana" x={720} y={530} scale={0.5} />
    <AnimeFigure design={people[1] ?? {}} pose="raise" weapon="greatsword" x={1180} y={530} scale={0.44} />
    <AnimeFigure design={people[2] ?? {}} pose="strike" weapon="spear" x={1520} y={530} scale={0.5} />
    <AnimeFigure design={people[0] ?? {}} view="back" pose="lowered" weapon="katana" x={230} y={1060} scale={0.5} rim="#FFB072" />
    <AnimeFigure design={{ ...people[1], cape: "#5A1E2C" }} view="back" x={620} y={1060} scale={0.5} rim="#FFB072" />
    <AnimeFigure design={{ ...people[2], cape: "#2A3A5C" }} pose="stand" weapon="sword" x={980} y={1060} scale={0.5} />
    <AnimeFigure design={people[3] ?? {}} pose="kneel" weapon="sword" x={1330} y={1060} scale={0.5} flip />
    <AnimeFigure design={people[0] ?? {}} pose="walk" x={1700} y={1060} scale={0.5} silhouette="#131326" rim="#CFE0F2" />
  </Stage>
);

export const AnimeScene = () => (
  <Camera shots={[{ at: 0 }, { at: 2, zoom: 1.05 }]}>
    <Stage>
      <AnimeSky orb={{ x: 0.5, y: 0.42, r: 0.3 }} />
      <Cel ink={0} shade={0} rim="#FFB072" rimFrom={-60}><path d="M -400 1300 L -400 1010 L 500 920 L 1300 940 L 2300 1030 V 1300 Z" fill="#0C0914" /></Cel>
      <AnimeFigure design={{ ...people[0], cape: "#7A2A2A" }} view="back" weapon="katana" x={960} y={940} scale={0.8} rim="#FFB072" />
    </Stage>
  </Camera>
);

export const AnimeAction = () => {
  const { time } = useClock();
  return (
    <ImpactFrame at={1.2}>
      <Stage background="#8E1F1F">
        <SpeedLines count={120} />
        <Slash from={[330, 960]} to={[1600, 130]} at={time > 1 ? 9 : 0.8} seconds={0.6} />
      </Stage>
    </ImpactFrame>
  );
};

export const AnimePlate = () => (
  <Plate src={asset("anime-plate.svg")} focus={[0.7, 0.4]} push={[1, 1.2]} />
);
