import {
  Builder, breathAt, Captions, createRandom, Crowd, Figure, figureMoves, Film3D, filmLights, posesAt, smokeColumn, standing, surface, useClock, valuesAt, vectors, walkAt, Water3D,
  type CrowdKind, type CrowdPerson, type FigurePose, type FilmLens, type FilmLightName,
} from "@motionstudio/engine";
import { useMemo } from "react";

/** A floor of boards and a wall, so that there is something for light to fall on. */
const Yard = () => {
  const yard = useMemo(() => {
    const b = new Builder();
    for (let i = 0; i < 60; i++) b.box([-9 + i * 0.3, -0.03, -3], [0.29, 0.06, 16], "#8A7760", undefined, 0.75 + 0.4 * vectors.noise(i * 2.3, 1, 1));
    b.box([0, -0.12, -3], [18, 0.1, 16], "#3E342A"); // what shows between the boards
    b.box([0, 0.5, -6], [12, 1, 0.2], "#9C8D76").tiles([-6, 1.3, -6.1], [12, 0, 0], [0, -0.35, 0.5], "#5B5F62", 2);
    for (const x of [-5, 0, 5]) b.box([x, 1.4, -6.2], [0.14, 2.8, 0.14], "#5B4230");
    return b.build();
  }, []);
  return <mesh geometry={yard} material={surface("yard", { painted: true, double: true })} castShadow receiveShadow />;
};
/** A room with three tall windows on the left, for the lights that belong indoors. */
const Indoors = () => {
  const room = useMemo(() => {
    const b = new Builder();
    for (let i = 0; i < 40; i++) b.box([-3.2 + i * 0.2, -0.03, 0.5], [0.19, 0.06, 9], "#7A6048", undefined, 0.8 + 0.35 * vectors.noise(i * 2.3, 1, 1));
    b.box([0.6, -0.12, 0.5], [8, 0.1, 9], "#3E342A");
    b.box([0.6, 1.6, -3.6], [7.8, 3.2, 0.2], "#A08F76").box([0.6, 3.3, 0], [7.8, 0.2, 9], "#6B5843").box([4.4, 1.6, 0], [0.2, 3.2, 9], "#A08F76");
    b.box([-3.2, 0.35, 0], [0.2, 0.7, 9], "#A08F76").box([-3.2, 2.95, 0], [0.2, 0.7, 9], "#A08F76");
    for (let i = 0; i < 4; i++) b.box([-3.2, 1.6, -3.4 + i * 1.9], [0.2, 2.2, 0.7], "#A08F76");
    return b.build();
  }, []);
  return <mesh geometry={room} material={surface("room", { painted: true, double: true })} castShadow receiveShadow />;
};
const wide: FilmLens = { eye: [0, 1.5, 6.2], look: [0, 0.95, 0], fov: 34, focus: 6.2, blur: 0.2 };

/** One stands and looks round, two walk: a different way of walking for each. */
export const Figures = () => {
  const { time } = useClock();
  const turn = valuesAt(time, [[0.2, 0], [0.7, 0.6], [1.6, 0.5]]);
  return (
    <Film3D time={time} light={filmLights.morning} lens={wide}>
      <Yard />
      <Figure at={[-0.1, 0, 0.6]} turn={0.3} rest={standing} pose={{ ...standing, chest: [0.3 * turn, 0.05 + 0.012 * breathAt(time, 2), 0], head: [0.7 * turn, 0, 0] }} dress={{ hat: true }} />
      <Figure {...walkAt(time, { from: [-2.6, 0, -0.6], turn: Math.PI / 2, step: 0.62, speed: 1.2 })} dress={{ bag: true, cap: true }} />
      <Figure {...walkAt(time, { from: [2.6, 0, -0.9], turn: -Math.PI / 2, step: 0.42, speed: 0.7, lean: 0.2, arms: 0.5 })} dress={{ old: true, sleeve: "long", jacket: true }} cloth={{ shirt: "#5F6670", hair: "#CFCBC2" }} />
    </Film3D>
  );
};

const bowed: FigurePose = { ...standing, pelvis: [0, 0.45, 0], chest: [0, 0.5, 0], head: [0, 0.5, 0] };
export const FigureMoves = () => {
  const { time } = useClock();
  return (
    <Film3D time={time} light={filmLights.overcast} lens={{ ...wide, eye: [0, 2.6, 7.4], look: [0, 0.5, 0.3], focus: 7.5 }}>
      <Yard />
      <Figure at={[-2, 0, 0]} turn={0.5} rest={figureMoves.fall.rest} pose={figureMoves.fall.at(time - 0.5)} />
      <Figure at={[-0.5, 0, 0.6]} turn={0.7} rest={figureMoves.sitUp.rest} pose={figureMoves.sitUp.at(time * 1.6)} />
      <Figure at={[0.9, 0, -0.6]} turn={0.4} rest={figureMoves.getUp.rest} pose={figureMoves.getUp.at(time * 2)} />
      <Figure at={[2.1, 0, 0]} turn={-0.9} rest={standing} pose={posesAt(time, [[0.2, standing], [0.9, bowed], [1.3, bowed], [2, standing]])} dress={{ sleeve: "long", jacket: true }} cloth={{ shirt: "#4E5562" }} />
    </Film3D>
  );
};

const kinds: CrowdKind[] = [
  { pose: standing, dress: { sleeve: "long" }, cloth: { shirt: "#5F5B52" } }, { pose: { ...standing, head: [0.3, 0.2, 0] }, dress: { woman: true, sleeve: "long" }, cloth: { shirt: "#7A6A64" } },
  { pose: { ...standing, head: [-0.2, 0.05, 0] }, dress: { cap: true, girth: 1.06 }, cloth: { shirt: "#8A8672" } }, { pose: { ...standing, chest: [0, 0.3, 0] }, dress: { old: true, sleeve: "long", jacket: true }, cloth: { hair: "#8E8B84" } },
];
const dice = createRandom("crowd");
const people: CrowdPerson[] = Array.from({ length: 90 }, (_, i) => ({ at: [-6 + (i % 10) * 1.3 + dice.range(`x${i}`, -0.35, 0.35), 0, 1 - Math.floor(i / 10) * 1.2 + dice.range(`z${i}`, -0.3, 0.3)], turn: dice.range(`t${i}`, -0.4, 0.4), kind: dice.int(`k${i}`, 0, 3), size: dice.range(`s${i}`, 0.9, 1.05) }));
export const FigureCrowd = () => {
  const { time } = useClock();
  return <Film3D time={time} light={filmLights.evening} area={12} middle={[0, 0, -4]} lens={{ eye: [0, 4.2, 9], look: [0, 0.6, -3], fov: 40, focus: 10, blur: 0.1 }}><Yard /><Crowd people={people} kinds={kinds} time={time} /></Film3D>;
};

/** The same place in one light. */
const Lit = ({ light, water, indoors }: { light: FilmLightName; water?: boolean; indoors?: boolean }) => {
  const { time } = useClock();
  return (
    <>
      <Film3D time={time} light={filmLights[light]} lens={indoors ? { ...wide, eye: [1.2, 1.5, 4.2], look: [-0.7, 1.15, -0.5], fov: 46, focus: 4.6 } : wide} {...(water ? { water: 0.05 } : {})} smoke={indoors ? [] : smokeColumn(time + 5, { from: [2.4, 0.2, -3], rise: [0.2, 0.9, 0], every: 0.25, life: 3, size: [0.2, 0.9], much: 0.3, light: "#EDEAE2", dark: "#8E8F90", seed: 1 })}>
        {indoors ? <Indoors /> : <Yard />}
        {water ? <Water3D height={0.05} /> : null}
        <Figure at={[-0.7, 0, 0]} turn={0.5} pose={standing} dress={{ sleeve: "long" }} />
      </Film3D>
      <Captions bare strong={[light]} />
    </>
  );
};
export const Dawn = () => <Lit light="dawn" />;
export const Morning = () => <Lit light="morning" />;
export const Overcast = () => <Lit light="overcast" />;
export const Interior = () => <Lit light="interior" indoors />;
export const Evening = () => <Lit light="evening" indoors />;
export const Gloom = () => <Lit light="gloom" />;
export const Night = () => <Lit light="night" water />;
