import { extendStyle } from "@motionstudio/engine";

/**
 * The look of every video of this pack. Name only what differs from the style it starts from.
 * `motion` and `medium.rate` are the animation style: how quick, how bouncy, how many poses a second.
 */
export const style = extendStyle("cartoon", {
  id: "pack-id",
  description: "One sentence on the look.",
  palette: {},
  motion: {},
});
