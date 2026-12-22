import { tint } from "../core/color";

export type TimeOfDay = "day" | "sunset" | "night";
export type WeatherName = "clear" | "rain" | "snow" | "leaves" | "fog";

interface Light {
  /** Top, middle and horizon of the sky. */
  sky: readonly [string, string, string];
  cloud: string;
  /** Colour that everything leans towards, and how much. */
  shade: string;
  amount: number;
  /** Multiplies the red, green and blue of whoever stands in the scene. */
  cast: readonly [number, number, number];
}

const lights: Record<TimeOfDay, Light> = {
  day: { sky: ["#4FB0E8", "#8FD0F2", "#DDF1F7"], cloud: "#FFFFFF", shade: "#FFFFFF", amount: 0, cast: [1, 1, 1] },
  sunset: { sky: ["#4B4A8F", "#E8798A", "#FFCB80"], cloud: "#FFC6AE", shade: "#8A3F66", amount: 0.34, cast: [1, 0.88, 0.82] },
  night: { sky: ["#0C1238", "#1C2560", "#3C4A8C"], cloud: "#37417A", shade: "#121A4A", amount: 0.66, cast: [0.74, 0.78, 0.98] },
};

export interface Tones {
  time: TimeOfDay;
  sky: Light["sky"];
  cloud: string;
  /** False when rain, snow or fog hides the sun, moon and stars. */
  clear: boolean;
  cast: Light["cast"];
  /** A daylight colour as it looks now. `far` from 0 to 1 fades it towards the horizon. */
  tone: (color: string, far?: number) => string;
}

/** One set of daylight colours per place is enough: time, weather and distance change them here. */
export const tonesOf = (time: TimeOfDay, weather: WeatherName, scenery = { shade: "#FFFFFF", amount: 0 }): Tones => {
  const { sky, cloud, shade, amount, cast } = lights[time];
  const gray = { clear: 0, leaves: 0, fog: 0.6, snow: 0.45, rain: 0.7 }[weather];
  const overcast = { day: "#A9B8C4", sunset: "#8E7F92", night: "#252C4E" }[time];
  const dull = (color: string, share = 1) => tint(color, overcast, gray * share);
  const styled = (color: string) => tint(color, scenery.shade, scenery.amount);
  const now = [styled(dull(sky[0])), styled(dull(sky[1])), styled(dull(sky[2], 0.75))] as const;
  return {
    time, sky: now, cloud: styled(dull(cloud, 0.6)), clear: gray === 0,
    cast: cast.map((value) => value * (1 - gray * 0.12)) as [number, number, number],
    tone: (color, far = 0) => tint(styled(dull(tint(color, shade, amount), 0.3)), now[2], far),
  };
};
