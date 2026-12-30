import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../../..");
export const ENGINE = path.join(ROOT, "packages/engine");
export const GALLERY = path.join(ENGINE, "gallery");

/**
 * The user's own work: projects, characters, renders and downloaded models. Apart from the engine, because an update
 * of the skill replaces the engine's folder. A checkout that already holds `projects/` goes on using it.
 */
export const WORKSPACE = process.env.MOTIONSTUDIO_WORKSPACE
  ? path.resolve(process.env.MOTIONSTUDIO_WORKSPACE)
  : existsSync(path.join(ROOT, "projects")) ? ROOT : path.join(homedir(), "motion-studio");
export const PROJECTS = path.join(WORKSPACE, "projects");
export const OUT = path.join(WORKSPACE, "out");
export const CACHE = path.join(WORKSPACE, ".cache");

/** An expected problem with a clear message. Printed without a stack trace. */
export class UserError extends Error {}

/** Makes the workspace usable: its folders, the shipped characters, and a link through which projects find the engine. */
export const prepareWorkspace = (): void => {
  if (WORKSPACE === ROOT) return;
  mkdirSync(PROJECTS, { recursive: true });
  const characters = path.join(WORKSPACE, "cast");
  if (!existsSync(characters)) cpSync(path.join(ROOT, "cast"), characters, { recursive: true });
  const about = path.join(WORKSPACE, "package.json");
  if (!existsSync(about)) writeFileSync(about, `${JSON.stringify({ name: "motion-studio-workspace", private: true, type: "module" }, null, 2)}\n`);

  const modules = path.join(ROOT, "node_modules");
  const link = path.join(WORKSPACE, "node_modules");
  const there = lstatSync(link, { throwIfNoEntry: false });
  if (there && !there.isSymbolicLink()) throw new UserError(`${link} is a real folder, but has to be a link to the engine's. Move it away, or set MOTIONSTUDIO_WORKSPACE to another folder.`);
  // After an update of the skill the link leads to the old version.
  if (there && existsSync(link) && realpathSync(link) === realpathSync(modules)) return;
  if (there) unlinkSync(link); // Not rmSync: on Windows that leaves a link whose target is gone.
  symlinkSync(modules, link, "junction");
};

export const engineVersion = (): string =>
  (JSON.parse(readFileSync(path.join(ENGINE, "package.json"), "utf8")) as { version: string })
    .version;

export const listProjects = (root: string = PROJECTS): string[] =>
  existsSync(root)
    ? readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];

export const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const projectDir = (id: string | undefined): string => {
  const available = listProjects().join(", ") || "none yet";
  if (!id) throw new UserError(`Name a project. Available: ${available}.`);
  const dir = path.join(PROJECTS, id);
  if (!ID.test(id) || !existsSync(path.join(dir, "index.ts"))) {
    throw new UserError(`No project "${id}". Available: ${available}.`);
  }
  return dir;
};
