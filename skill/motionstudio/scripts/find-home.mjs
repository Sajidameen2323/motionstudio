import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const isHome = (folder) => {
  const file = path.join(folder, "package.json");
  return existsSync(file) && JSON.parse(readFileSync(file, "utf8")).name === "motionstudio";
};

const above = (start) => {
  for (let folder = path.resolve(start); ; folder = path.dirname(folder)) {
    if (isHome(folder)) return folder;
    if (folder === path.dirname(folder)) return undefined;
  }
};

/** The MotionStudio folder: MOTIONSTUDIO_HOME, else above the current folder, else above this skill. */
export const findHome = () => {
  const chosen = process.env.MOTIONSTUDIO_HOME;
  if (chosen && !isHome(chosen)) {
    console.error(`MOTIONSTUDIO_HOME is "${chosen}", which is not the MotionStudio folder.`);
    process.exit(1);
  }
  const home = chosen ?? above(process.cwd()) ?? above(import.meta.dirname);
  if (!home) {
    console.error("Cannot find MotionStudio. Set MOTIONSTUDIO_HOME to its folder, the one that contains packages/engine.");
    process.exit(1);
  }
  return home;
};
