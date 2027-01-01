import { copyFileSync, existsSync, globSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { findPack, listPacks, sheetFolder, stateOf, versionsOf, type PackVersion } from "./packs.ts";
import { listProjects, OUT, UserError, WORKSPACE } from "./paths.ts";

/**
 * `history` lists finished videos of versions that go. Their files stay as they are. `move` lists videos that are not finished and go to the newest version,
 * `stuck` those that cannot, with the reason.
 */
export interface SquashPlan {
  id: string;
  newest: number;
  keep: { version: number; why: string }[];
  remove: PackVersion[];
  history: { project: string; from: number[] }[];
  move: { project: string; from: number[]; files: string[] }[];
  stuck: { project: string; why: string }[];
}
interface Places { packs: string; projects: string; out: string; sheetOf: (pack: PackVersion) => string }
const PLACES: Places = { packs: path.join(WORKSPACE, "packs"), projects: path.join(WORKSPACE, "projects"), out: OUT, sheetOf: sheetFolder };

const SOURCE = "**/*.{ts,tsx,js,jsx,mjs,json,css,py}";
const sourcesIn = (folder: string): string[] =>
  globSync(SOURCE, { cwd: folder, exclude: ["**/node_modules/**", "**/public/**"] }).map((file) => path.join(folder, file)).filter((file) => statSync(file).isFile());
/** Everything that is written of a pack as `packs/<id>/v<n>/…`, in a video or in another pack. From inside the pack, `../v<n>/…` is the same. */
const mentions = (text: string, id: string, inside = false) =>
  [...text.matchAll(new RegExp(`(?:packs/${id}/${inside ? "|(?<![\\w.])(?:\\.\\./)+" : ""})v(\\d+)(?![\\w])((?:/[\\w.@-]+)*)`, "g"))].map(([, version, inner = ""]) => ({ version: Number(version), inner }));

const ENDINGS = ["", ".ts", ".tsx", ".js", ".json", "/index.ts", "/index.tsx"];
const fileAt = (place: string) => ENDINGS.map((ending) => `${place}${ending}`).find((file) => existsSync(file) && statSync(file).isFile());
/** What a file of a video would miss in another version of the pack. Null if nothing. */
const missingIn = (text: string, pack: PackVersion): string | null => {
  for (const { inner } of mentions(text, pack.id)) {
    if (!fileAt(path.join(pack.directory, inner)) && !existsSync(path.join(pack.directory, inner))) return `v${pack.version} has no ${inner.slice(1)}`;
  }
  for (const [, names = "", inner = ""] of text.matchAll(new RegExp(`import\\s+(?:type\\s+)?\\{([^}]*)\\}\\s*from\\s*["'][^"']*packs/${pack.id}/v\\d+([^"']*)["']`, "g"))) {
    const file = fileAt(path.join(pack.directory, inner));
    const there = file ? readFileSync(file, "utf8") : "";
    if (/export\s*\*/.test(there)) continue; // It may come from another file. The type check says.
    for (const name of names.split(",").map((one) => one.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0] ?? "").filter(Boolean)) {
      if (!new RegExp(`export\\s+(?:(?:async\\s+)?(?:const|function|class|type|interface|let|enum)\\s+${name}\\b|(?:type\\s*)?\\{[^}]*\\b${name}\\b)`).test(there)) return `${inner.slice(1) || "index.ts"} of v${pack.version} has no ${name}`;
    }
  }
  return null;
};

/** Rendered as a whole. The record stays when the film itself is delivered somewhere else. */
const isFinished = (project: string, { out }: Places) => [".mp4", ".mp4.json"].some((ending) => existsSync(path.join(out, project, `${project}${ending}`)));

/** What stays of a pack: the newest saved version, and what cannot be missed. A finished video is history and holds on to nothing. Changes nothing. */
export const planSquash = (name: string, places: Places = PLACES): SquashPlan => {
  if (name.includes("@")) throw new UserError("Squash a whole pack, without a version.");
  const { id } = findPack(name, places.packs);
  const versions = versionsOf(id, places.packs);
  const changed = versions.filter((pack) => stateOf(pack) === "changed");
  const newest = versions.findLast((pack) => stateOf(pack) === "approved");
  if (!newest) throw new UserError(`No version of ${id} is saved yet. Save one first: pack ${id} save`);
  const reasons = new Map<number, string[]>();
  const because = (version: number, why: string) => reasons.set(version, [...new Set([...(reasons.get(version) ?? []), why])]);
  because(newest.version, "newest saved");
  for (const { version } of versions) if (version > newest.version) because(version, "draft");
  // Nobody has said yes to these changes, and no copy of them may be left anywhere else.
  for (const { version } of changed) because(version, "changed after it was saved");

  const plan: SquashPlan = { id, newest: newest.version, keep: [], remove: [], history: [], move: [], stuck: [] };
  for (const project of listProjects(places.projects)) {
    const files = sourcesIn(path.join(places.projects, project)).map((file) => ({ file, text: readFileSync(file, "utf8") }));
    const older = files.filter(({ text }) => mentions(text, id).some(({ version }) => version < newest.version));
    const used = new Set(files.flatMap(({ text }) => mentions(text, id).map(({ version }) => version)));
    if (older.length === 0) continue;
    const from = [...used].filter((version) => version < newest.version).toSorted((a, b) => a - b);
    if (isFinished(project, places)) plan.history.push({ project, from });
    else {
      const why = older.map(({ text }) => missingIn(text, newest)).find((fault) => fault !== null);
      if (why === undefined) {
        plan.move.push({ project, from, files: older.map(({ file }) => file) });
        continue;
      }
      plan.stuck.push({ project, why: why ?? "" });
      for (const version of from) because(version, project);
    }
  }
  // Other packs, and then the versions that stay, may draw with parts of one.
  for (const other of listPacks(places.packs).filter((one) => one !== id)) {
    for (const pack of versionsOf(other, places.packs)) {
      for (const file of sourcesIn(pack.directory)) for (const { version } of mentions(readFileSync(file, "utf8"), id)) because(version, `${other}@${pack.version}`);
    }
  }
  for (const seen = new Set<number>(); ;) {
    const next = versions.find(({ version }) => reasons.has(version) && !seen.has(version));
    if (!next) break;
    seen.add(next.version);
    for (const file of sourcesIn(next.directory)) for (const { version } of mentions(readFileSync(file, "utf8"), id, true)) if (version !== next.version) because(version, `${id}@${next.version}`);
  }
  plan.keep = versions.flatMap(({ version }) => { const why = reasons.get(version); return why ? [{ version, why: why.join(", ") }] : []; });
  plan.remove = versions.filter(({ version }) => !reasons.has(version));
  const going = new Set(plan.remove.map(({ version }) => version));
  plan.history = plan.history.map(({ project, from }) => ({ project, from: from.filter((version) => going.has(version)) })).filter(({ from }) => from.length > 0);
  return plan;
};

/** Where squashed versions go. Not a pack's name, so nothing lists them and no video finds them. */
const asideOf = (id: string, places: Places) => path.join(places.packs, ".squashed", id);

/** Does what the plan says. Versions are put aside with their sheets, not deleted, and the others keep their numbers. So are the files of moved videos as they were. Returns the folder they are in. */
export const squash = (plan: SquashPlan, places: Places = PLACES): string => {
  const aside = asideOf(plan.id, places);
  const taken = plan.remove.find(({ version }) => existsSync(path.join(aside, `v${version}`)));
  if (taken) throw new UserError(`${path.join(aside, `v${taken.version}`)} is there already, from an earlier squash. Move it away first.`);
  for (const { files } of plan.move) {
    for (const file of files) {
      // Videos are not under version control, so there has to be a way back.
      const before = path.join(aside, "videos", path.relative(places.projects, file));
      mkdirSync(path.dirname(before), { recursive: true });
      if (!existsSync(before)) copyFileSync(file, before);
      writeFileSync(file, readFileSync(file, "utf8").replaceAll(new RegExp(`(packs/${plan.id}/v)(\\d+)(?![\\w])`, "g"), (_, before: string, version: string) => `${before}${Math.max(Number(version), plan.newest)}`));
    }
  }
  if (plan.remove.length > 0) mkdirSync(aside, { recursive: true });
  for (const pack of plan.remove) {
    renameSync(pack.directory, path.join(aside, `v${pack.version}`));
    const sheet = places.sheetOf(pack);
    if (existsSync(sheet) && !existsSync(path.join(aside, `v${pack.version}-sheet`))) renameSync(sheet, path.join(aside, `v${pack.version}-sheet`));
  }
  return aside;
};

/** The plan in words, for the user to agree to. */
export const describeSquash = ({ id, newest, keep, remove, history, move, stuck }: SquashPlan): string[] => [
  ...keep.map(({ version, why }) => `  v${version} stays: ${why}`),
  ...remove.map(({ version }) => `  v${version} goes`),
  ...(history.length > 0 ? [`  Finished videos, not touched: ${history.map(({ project }) => project).join(", ")}`] : []),
  ...move.map(({ project, from }) => `  ${project} is not rendered yet, and moves from ${from.map((version) => `v${version}`).join(" and ")} to v${newest}`),
  ...stuck.map(({ project, why }) => `  ${project} stays as it is: ${why}`),
  ...(remove.length === 0 && move.length === 0 ? [`  Nothing to squash in ${id}.`] : []),
];
