import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../../..");
export const ENGINE = path.join(ROOT, "packages/engine");
export const GALLERY = path.join(ENGINE, "gallery");
export const PROJECTS = path.join(ROOT, "projects");
export const OUT = path.join(ROOT, "out");

/** An expected problem with a clear message. Printed without a stack trace. */
export class UserError extends Error {}

export const engineVersion = (): string =>
  (JSON.parse(readFileSync(path.join(ENGINE, "package.json"), "utf8")) as { version: string })
    .version;

export const listProjects = (): string[] =>
  existsSync(PROJECTS)
    ? readdirSync(PROJECTS, { withFileTypes: true })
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
