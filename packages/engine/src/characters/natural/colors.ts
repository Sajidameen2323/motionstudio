import { tint } from "../../core/color";

export const WARM = "#5A1E0C";
export const GOLD = "#E3A62E";
/** The colour of something where no light falls on it: warmer and darker. */
export const shadow = (color: string, amount = 0.3) =>
  `#${[0.46, 0.62, 0.72].map((loss, i) => Math.round(parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) * Math.max(0, 1 - amount * loss)).toString(16).padStart(2, "0")).join("")}`;
export const light = (color: string, amount = 0.3) => tint(color, "#FFF1D0", amount);
