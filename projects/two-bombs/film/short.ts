// Short names for the parts of the engine that every shot of this film uses.
import { figureMoves, vectors } from "@motionstudio/engine";

export { breathAt as life, Builder, Crowd, Figure as Person, Film3D as Shot, posesAt as through, smokeColumn as column, standing as REST, strideAt as stride, surface, valuesAt as act, Water3D as Water } from "@motionstudio/engine";
export type { CrowdKind as Kind, CrowdPerson as Someone, FigureDress as Dress, FigurePose as Pose, FilmLens as Lens, FilmLight as Light, Frame3D as Frame, Gait, Puff, Vec3 as V } from "@motionstudio/engine";
export const { add, cross, frameOf, mix, mul, noise, sub, unit, within } = vectors;
export const { rest: DROP_REST, at: drop } = figureMoves.fall;
export const { rest: RISE_REST, at: rise } = figureMoves.sitUp;
export const getUp = figureMoves.getUp.at;
