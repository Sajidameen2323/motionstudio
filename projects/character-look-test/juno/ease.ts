import { eases, type EaseName } from "@motionstudio/engine";

export type Ease = EaseName;
export const resolve = (ease: Ease): ((t: number) => number) => eases[ease];
