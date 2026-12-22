import { Color, DoubleSide, FrontSide, MeshStandardMaterial } from "three";

const cache = new Map<string, MeshStandardMaterial>();
export interface SurfaceLook {
  rough?: number;
  metal?: number;
  /** Size of the grain in metres, and how strongly it changes colour and surface. */
  grain?: number;
  stain?: number;
  bump?: number;
  /** Colours come from the mesh. */
  painted?: boolean;
  glow?: string;
  glowing?: number;
  /** Light that goes round the edge: skin and paper 0.5, stone 0. */
  soft?: number;
  double?: boolean;
  /** What colour and grain hold on to. Things that move need "rest" (figures) or "self" (everything else), or their surface swims. */
  hold?: "place" | "rest" | "self";
  /** Dark patches of soot, 0 to 1. */
  soot?: number;
}
/**
 * A hand-made surface for meshes in `Film3D`: uneven colour, small dents, soft light at the edges. Things that move need `hold: "self"`, or the grain swims over them.
 * With `painted: true` the colours come from the mesh (a `Builder` makes such meshes) and the name is only a label.
 * @capability 3d
 * @preview figures
 * @example <mesh geometry={wall} material={surface("#A79B82", { stain: 0.2 })} castShadow receiveShadow />
 */
export const surface = (color: string, look: SurfaceLook = {}): MeshStandardMaterial => {
  const key = color + JSON.stringify(look);
  const known = cache.get(key);
  if (known) return known;
  const { rough = 0.86, metal = 0, grain = 0.02, stain = 0.16, bump = 0.25, painted = false, glow, glowing = 1, soft = 0.25, double = false, hold = "place", soot = 0 } = look;
  const material = new MeshStandardMaterial({ color: painted ? "#ffffff" : color, roughness: rough, metalness: metal, vertexColors: painted, side: double ? DoubleSide : FrontSide, ...(glow ? { emissive: new Color(glow), emissiveIntensity: glowing } : {}) });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace;${hold === "rest" ? " attribute vec3 rest;" : ""}`).replace("#include <project_vertex>", `#include <project_vertex>
      vec4 place_ = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      place_ = instanceMatrix * place_;
      #endif
      vPlace = ${hold === "rest" ? "rest" : hold === "self" ? "place_.xyz" : "(modelMatrix * place_).xyz"};`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vPlace;
      float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float rough3(vec3 p) { return n3(p) * 0.6 + n3(p * 2.7 + 5.0) * 0.4; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { float step_ = length(fwidth(vPlace)) / ${grain.toFixed(4)}; // grain finer than a pixel would flicker when the camera moves
        float big = rough3(vPlace * 1.7), small = mix(rough3(vPlace / ${grain.toFixed(4)}), 0.5, smoothstep(0.35, 1.1, step_));
        diffuseColor.rgb *= 1.0 + ${stain.toFixed(3)} * ((big - 0.5) * 1.5 + (small - 0.5) * 0.9);
        ${soot > 0 ? `float dirt = smoothstep(0.62 - 0.4 * ${soot.toFixed(2)}, 0.86 - 0.3 * ${soot.toFixed(2)}, rough3(vPlace * 6.0 + 2.0) * 0.75 + rough3(vPlace * 23.0) * 0.25); diffuseColor.rgb *= mix(vec3(1.0 - 0.3 * ${soot.toFixed(2)}), vec3(0.2, 0.175, 0.155), dirt * 0.85);` : ""} }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { float s_ = ${grain.toFixed(4)}, away = clamp(1.0 - length(vViewPosition) * ${(0.02 / grain / 10).toFixed(4)}, 0.0, 1.0) * (1.0 - smoothstep(0.35, 1.1, length(fwidth(vPlace)) / s_));
        vec3 q_ = vPlace / s_; float c_ = rough3(q_);
        vec3 g_ = vec3(rough3(q_ + vec3(0.25,0,0)) - c_, rough3(q_ + vec3(0,0.25,0)) - c_, rough3(q_ + vec3(0,0,0.25)) - c_);
        normal = normalize(normal - (viewMatrix * vec4(g_, 0.0)).xyz * ${(bump * 3).toFixed(3)} * away); }`)
      .replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
      { float wrap = dot(geometryNormal, directionalLights[0].direction);
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * ${soft.toFixed(3)} * 0.22 * smoothstep(-0.55, 0.05, wrap) * (1.0 - smoothstep(0.05, 0.6, wrap)); }
      #endif`);
  };
  const shape = JSON.stringify(look);
  material.customProgramCacheKey = () => shape; // the colour is only a value, so it needs no program of its own
  cache.set(key, material);
  return material;
};
