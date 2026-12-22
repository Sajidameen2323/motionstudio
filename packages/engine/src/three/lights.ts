import type { Vec3 as V } from "./view";

/** The light and the air of a `Film3D`, and how the picture is developed. */
export interface FilmLight {
  /** Where the sun or lamp stands, seen from the middle of the shot. */
  sun: V;
  color: string;
  power: number;
  /** Light from above and from the ground. */
  above: string;
  below: string;
  fill: number;
  /** The sky at the horizon, overhead, and around the sun. */
  horizon: string;
  zenith: string;
  halo: string;
  clouds?: number;
  /** Haze: colour, thickness per metre, and how fast it thins with height. */
  haze: string;
  thick: number;
  thin: number;
  /** Beams of light in the air. */
  beams: number;
  /** How far from the camera the air is lit, in metres. A room: up to its windows. Default 70. */
  air?: number;
  exposure: number;
  /** Tint of shadows and of light, and strength of colour. */
  shade: string;
  shine: string;
  colour: number;
  contrast?: number;
}

/**
 * Light for `Film3D`. Start from one of these and change single values: `{ ...filmLights.morning, clouds: 0.2 }`.
 * - `dawn`: low orange sun, blue shadows.
 * - `morning`: clear summer sun from the right, a little haze.
 * - `overcast`: grey sky, almost no shadows.
 * - `interior`: a dim room with hard sun through windows and dust in the air.
 * - `evening`: warm, low sun through a window.
 * - `gloom`: brown smoke in the air, for the time after a disaster.
 * - `night`: blue and dark. Bring your own lamps.
 * @capability 3d
 * @preview film-lights
 * @example <Film3D light={filmLights.overcast} ... />
 */
export const filmLights = {
  dawn: {
    sun: [9, 2.1, -9], color: "#FFB27A", power: 3.0, above: "#7F9BC0", below: "#39404C", fill: 1.9, horizon: "#B9938C", zenith: "#1E3A66", halo: "#C4662E", clouds: 0.9, haze: "#7F8AA3",
    thick: 0.0042, thin: 0.02, beams: 0.01, exposure: 1.0, shade: "#7387A6", shine: "#FFE6CC", colour: 0.95, contrast: 0.4,
  },
  morning: {
    sun: [8.6, 6.7, -3.6], color: "#FFE3BC", power: 5.8, above: "#A9C2DE", below: "#9A8870", fill: 2.75, horizon: "#DADFD9", zenith: "#5C8CB4", halo: "#7A5E40", clouds: 0.8, haze: "#BFC7C6",
    thick: 0.0045, thin: 0.035, beams: 0.004, exposure: 0.8, shade: "#8299A6", shine: "#FFF1D8", colour: 0.95, contrast: 0.42,
  },
  overcast: {
    sun: [-5, 8.5, 4.5], color: "#E9E1D2", power: 2.3, above: "#ADB5BA", below: "#6B6156", fill: 3.0, horizon: "#B6B2A8", zenith: "#8A8E90", halo: "#1A140E", clouds: 0.6, haze: "#A7A297",
    thick: 0.012, thin: 0.03, beams: 0.004, exposure: 0.82, shade: "#84919A", shine: "#FFF1DE", colour: 0.8, contrast: 0.42,
  },
  interior: {
    sun: [-7, 7.5, -8.5], color: "#FFE9C8", power: 6.5, above: "#8FA3B4", below: "#5A4632", fill: 2.7, horizon: "#F4F6F2", zenith: "#A9C8DE", halo: "#6B5236", clouds: 0.5, haze: "#DDE6E6",
    thick: 0.0015, thin: 0.012, beams: 0.16, air: 7.0, exposure: 0.8, shade: "#7C909C", shine: "#FFF0D6", colour: 0.92, contrast: 0.42,
  },
  evening: {
    sun: [-7, 3.1, -4.2], color: "#FFB877", power: 6.2, above: "#8292AE", below: "#5A4634", fill: 1.55, horizon: "#F0C79C", zenith: "#7D93B4", halo: "#8A5A2E", haze: "#E0BC98",
    thick: 0.002, thin: 0.02, beams: 0.1, air: 6, exposure: 0.86, shade: "#7C8CA0", shine: "#FFEBCF", colour: 0.95, contrast: 0.4,
  },
  gloom: {
    sun: [8.6, 6.7, -6.6], color: "#E8B98A", power: 2.7, above: "#9C958B", below: "#5E5246", fill: 3.0, horizon: "#A8957D", zenith: "#5E564E", halo: "#3A2616", clouds: 0.3, haze: "#94826D",
    thick: 0.0125, thin: 0.02, beams: 0.006, exposure: 0.84, shade: "#8A8D8E", shine: "#FFEBD2", colour: 0.72, contrast: 0.4,
  },
  night: {
    sun: [-6, 9, -7], color: "#9DBBE0", power: 2.1, above: "#6C88A8", below: "#1E2630", fill: 1.5, horizon: "#53687B", zenith: "#13233C", halo: "#000000", clouds: 0.35, haze: "#33475A",
    thick: 0.0045, thin: 0.03, beams: 0, exposure: 1.3, shade: "#7488A0", shine: "#FFF0DC", colour: 1, contrast: 0.36,
  },
} satisfies Record<string, FilmLight>;

export type FilmLightName = keyof typeof filmLights;
