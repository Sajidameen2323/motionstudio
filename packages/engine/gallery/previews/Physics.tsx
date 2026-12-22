import { bakePhysics, Particles, Physical, Sound, Stage, useStyle, type PhysicsBody } from "@motionstudio/engine";

const SIZE = 110;
/** A pyramid: three, two, one. */
const crates = [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]].map(([across = 0, up = 0], i): PhysicsBody => ({
  id: `crate-${i}`, shape: { box: [SIZE, SIZE] }, x: 1180 + across * (SIZE + 4), y: 845 - up * SIZE,
}));
const world = bakePhysics({
  seconds: 4,
  bodies: [
    { id: "floor", shape: { box: [3000, 100] }, x: 960, y: 950, fixed: true },
    { id: "ball", shape: { circle: 85 }, x: 160, y: 560, vx: 1500, vy: -500, at: 0.15, density: 2, bounce: 0.45 },
    { id: "arm", shape: { box: [14, 260] }, x: 620, y: 290, angle: 0, at: 0, vx: 500 },
    { id: "sign", shape: { box: [230, 90] }, x: 620, y: 460, vx: 900 },
    ...crates,
  ],
  pins: [{ body: "arm", x: 620, y: 160 }, { body: "sign", to: "arm", x: 620, y: 420 }],
});
const hit = world.impacts(700).find(({ bodies }) => bodies.includes("ball") && bodies.some((id) => id.startsWith("crate")));

export const Physics = () => {
  const { palette } = useStyle();
  return (
    <Stage>
      <rect y={900} width={1920} height={180} fill={palette.series[3]} />
      <Physical bake={world} id="arm"><rect x={-7} y={-130} width={14} height={260} fill={palette.ink} /></Physical>
      <Physical bake={world} id="sign"><rect x={-115} y={-45} width={230} height={90} rx={12} fill={palette.series[1]} /></Physical>
      {crates.map(({ id }, i) => (
        <Physical key={id} bake={world} id={id}>
          <rect x={-SIZE / 2} y={-SIZE / 2} width={SIZE} height={SIZE} rx={8} fill={palette.series[i % 2 === 0 ? 0 : 2]} />
          <path d="M -30 -30 L 30 30 M 30 -30 L -30 30" stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" opacity={0.6} />
        </Physical>
      ))}
      <Physical bake={world} id="ball"><circle r={85} fill={palette.accent} /><path d="M -62 0 A 62 62 0 0 1 0 -62" fill="none" stroke="#FFFFFF" strokeWidth={12} opacity={0.6} /></Physical>
      {hit ? <><Particles kind="dust" x={hit.x} y={890} at={hit.at} /><Sound name="thud" at={hit.at} /></> : null}
    </Stage>
  );
};
