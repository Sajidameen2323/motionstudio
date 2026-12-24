import { AnimeSky, Camera, ImpactFrame, Particles, Slash, Sound, SpeedLines, Stage, useCue, useFormat } from "@motionstudio/engine";
import { Sword, Warden } from "../warden";

/** The dead king, only an outline: what is not shown is larger. 900 high, feet at 0, 0. */
const King = () => (
  <g fill="#0C0914">
    {/* Cloak, shoulder plates with horns, helmet with its crown, and a blade as long as he is. */}
    <path d="M -170 -660 L -230 -380 L -330 20 L -240 -40 L -190 20 L -120 -44 L -50 20 L 20 -50 L 90 20 L 160 -44 L 230 20 L 270 -40 L 360 20 L 240 -400 L 170 -660 Z" />
    <path d="M -60 -690 L -150 -700 L -262 -790 L -232 -660 L -296 -640 L -210 -540 L -70 -580 Z M 60 -690 L 150 -700 L 262 -790 L 232 -660 L 296 -640 L 210 -540 L 70 -580 Z" />
    <path d="M -62 -660 L -78 -760 L -72 -812 L -118 -910 L -56 -858 L -38 -950 L 0 -872 L 38 -950 L 56 -858 L 118 -910 L 72 -812 L 78 -760 L 62 -660 L 0 -610 Z" />
    <path d="M -250 -560 L -276 -420 L -300 -330 L -262 -316 L -200 -440 Z M -330 -360 L -214 -300 L -222 -284 L -276 -308 L -560 260 L -574 296 L -580 252 L -296 -320 L -340 -344 Z" />
    <path d="M -46 -762 L -8 -742 L -40 -738 Z M 46 -762 L 8 -742 L 40 -738 Z" fill="#F0382B" />
  </g>
);

export const Duel = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const ground = height * 0.84;
  // The blow falls just after the last word, where the voice leaves room for it.
  const strike = useCue("sword") + 0.75;
  return (
    <>
      <ImpactFrame at={strike}>
        <Camera shots={[{ at: 0, zoom: 1 }, { at: strike - 0.1, zoom: 1.12 }, { at: strike + 0.08, zoom: 1.3, ease: "snap" }]} shake={[{ at: strike, strength: 40 * size }]}>
          <Stage>
            <AnimeSky top="#3A1024" bottom="#E0562E" orb={{ x: 0.64, y: 0.34, r: 0.3, color: "#FFC27A" }} clouds={0.3} ridges={2} seed="duel" />
            <path d={`M ${-width} ${ground} H ${width * 2} V ${height * 2} H ${-width} Z`} fill="#0C0914" />
            <g transform={`translate(${width * 0.66} ${ground + 8}) scale(${0.95 * size})`}><King /></g>
            <g transform={`translate(${width * 0.3} ${ground + 20 * size}) scale(${0.72 * size})`}>
              {/* Drawn first, so that the cloak covers the hand on the grip. */}
              <g transform="translate(70 -330) rotate(-118) translate(0 418)"><Sword /></g>
              <Warden wind={0.9} />
            </g>
            <SpeedLines x={width * 0.66} y={height * 0.45} at={strike} seconds={0.45} />
            <Slash from={[width * 0.34, height * 0.86]} to={[width * 0.94, height * 0.14]} at={strike} width={34 * size} />
            <Particles kind="sparks" x={width * 0.64} y={height * 0.47} at={strike} count={70} size={1.6} />
          </Stage>
        </Camera>
      </ImpactFrame>
      <Sound name="riser" at={strike} />
      <Sound name="thud" at={strike} />
    </>
  );
};
