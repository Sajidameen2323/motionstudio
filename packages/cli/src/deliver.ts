import { copyFileSync, existsSync, mkdirSync, realpathSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { ROOT, WORKSPACE } from "./paths.ts";

const real = (folder: string) => { try { return realpathSync.native(folder); } catch { return path.resolve(folder); } };
const inside = (folder: string, parent: string) => {
  const way = path.relative(real(parent), real(folder));
  return way === "" || (way !== ".." && !way.startsWith(`..${path.sep}`) && !path.isAbsolute(way));
};

/** The folder that the user works in, if it is their own and not one of MotionStudio. `motionstudio.mjs` passes it on, because it starts this tool elsewhere. */
export const callerFolder = (caller = process.env.MOTIONSTUDIO_CALLER, own: readonly string[] = [ROOT, WORKSPACE]): string | null =>
  caller === undefined || caller === "" || !existsSync(caller) || own.some((folder) => inside(caller, folder)) ? null : path.resolve(caller);

/** Brings a finished video to `<folder>/<name>/`. A video that is there already is the user's and stays: the new one gets the next number. */
export const deliver = (file: string, name: string, folder: string): string => {
  const to = path.join(folder, name);
  mkdirSync(to, { recursive: true });
  let target = path.join(to, `${name}.mp4`);
  for (let version = 2; existsSync(target); version++) target = path.join(to, `${name}-v${version}.mp4`);
  try {
    renameSync(file, target);
  } catch {
    // Another drive.
    copyFileSync(file, target);
    rmSync(file);
  }
  return target;
};
