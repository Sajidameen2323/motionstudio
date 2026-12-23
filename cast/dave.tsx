import { extendCharacter, type HairDrawing } from "@motionstudio/engine";

/** Short at the sides, longer on top and swept up to one side. */
const swept: HairDrawing = ({ hair, light, ink, line }) => {
  const outline = { stroke: ink, strokeWidth: line, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return {
    back: <path d="M -148 34 C -172 -60 -140 -150 0 -158 C 140 -150 172 -60 148 34 Z" fill={hair} {...outline} />,
    front: (
      <>
        <path
          d="M -150 14 C -170 -70 -158 -134 -116 -164 C -100 -190 -66 -204 -40 -202 C -20 -220 20 -226 44 -216 C 58 -232 86 -236 98 -226 C 96 -218 100 -210 108 -206 C 136 -196 152 -176 152 -154 C 166 -110 160 -40 150 14 C 142 -14 138 -44 126 -76 C 112 -96 92 -106 66 -106 C 22 -122 -40 -116 -92 -94 C -120 -76 -136 -40 -150 14 Z"
          fill={hair} {...outline}
        />
        <path d="M -96 -142 C -66 -172 -22 -184 24 -184 M -44 -134 C -8 -156 40 -164 84 -158" fill="none" stroke={light} strokeWidth={9} strokeLinecap="round" />
      </>
    ),
  };
};

/** Dave, a software engineer drawn after photos, dressed for work. */
export const dave = extendCharacter("juno", {
  id: "dave",
  description: "Easy-going software engineer in a blue zip hoodie, dark tee, jeans and clear aviator glasses.",
  voice: { kokoro: "am_michael", elevenlabs: "ZRwrL4id6j1HPGFkeCzO", speed: 1.02 },
  model: { src: new URL("./models/dave.glb", import.meta.url).href, hair: "swept", iris: "#5B3419" },
  manner: { energy: 1.1, pace: 1.1, posture: {} },
  colors: {
    skin: "#BC7C50", hair: "#1D1926", top: "#4F7CB8", trim: "#2A2A38", bottom: "#39425F", shoes: "#F3EFE6", hat: "#262733", ink: "#231A30",
  },
  proportions: { head: 0.84, headWidth: 0.97, headHeight: 1.07, bodyWidth: 1.04, bodyHeight: 1.1, legs: 1.6, arms: 1.1, limbs: 0.98, belly: 0.12 },
  hair: swept,
  face: { eyes: 0.86, spacing: 1, brows: 1.05, nose: "broad", freckles: false, glasses: "aviator", lenses: "clear", facialHair: "boxed" },
  outfit: { pattern: "hoodie", sleeves: "long", collar: "crew", bottom: "trousers", shoes: "sneakers", hat: "none", badge: "</>", pencil: false },
});

/** The same work clothes with the black cap. */
export const daveCap = extendCharacter(dave, { id: "dave-cap", model: { src: new URL("./models/dave-cap.glb", import.meta.url).href, hair: "swept", iris: "#5B3419" }, outfit: { hat: "cap" } });

/** Day off, as in the photos: camo tee, rolled joggers, sandals, cap and dark glasses. */
export const daveCasual = extendCharacter(dave, {
  id: "dave-casual",
  model: { src: new URL("./models/dave-casual.glb", import.meta.url).href, hair: "swept", iris: "#5B3419" },
  colors: { top: "#7E879A", bottom: "#5A636E", shoes: "#23222C" },
  face: { lenses: "dark" },
  outfit: { pattern: "camo", sleeves: "short", bottom: "cropped", shoes: "sandals", hat: "cap" },
});
