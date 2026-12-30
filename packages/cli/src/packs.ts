import { createHash } from "node:crypto";
import { cpSync, existsSync, globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { VoiceChoice } from "@motionstudio/engine";
import type { Finding } from "./analyse.ts";
import { CACHE, engineVersion, ID, listProjects, OUT, prepareWorkspace, PROJECTS, UserError, WORKSPACE } from "./paths.ts";

const PACKS = path.join(WORKSPACE, "packs");
const PARTS = path.resolve(import.meta.dirname, "../pack");

/** One version of a pack. Its folder is `packs/<id>/v<version>`. */
export interface PackVersion { id: string; version: number; directory: string }
interface PackRecord {
  id: string;
  title: string;
  version: number;
  engineVersion: string;
  /** Hash of the files that the user agreed to. Missing: still a draft. */
  approved?: string;
}

const recordFile = ({ directory }: PackVersion) => path.join(directory, "pack.json");
const readRecord = (pack: PackVersion) => JSON.parse(readFileSync(recordFile(pack), "utf8")) as PackRecord;
const writeRecord = (pack: PackVersion, record: PackRecord) => writeFileSync(recordFile(pack), `${JSON.stringify(record, null, 2)}\n`);
const nameOf = ({ id, version }: PackVersion) => `${id}@${version}`;

export const listPacks = (root: string = PACKS): string[] =>
  existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory() && ID.test(entry.name)).map(({ name }) => name) : [];

const versionsOf = (id: string, root: string): PackVersion[] => {
  const folder = path.join(root, id);
  const names = existsSync(folder) ? readdirSync(folder) : [];
  return names.flatMap((name) => {
    const version = Number(/^v([1-9]\d*)$/.exec(name)?.[1]);
    const directory = path.join(folder, name);
    return version && existsSync(path.join(directory, "pack.json")) ? [{ id, version, directory }] : [];
  }).toSorted((a, b) => a.version - b.version);
};

/** What decides the picture and the sound. The notes may change at any time. */
const hashOf = ({ directory }: PackVersion): string => {
  const hash = createHash("sha256");
  const files = globSync("**/*", { cwd: directory, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
  for (const file of files.toSorted()) {
    const name = path.relative(directory, file).replaceAll("\\", "/");
    if (name !== "pack.json" && !name.endsWith(".md")) hash.update(name).update(readFileSync(file));
  }
  return hash.digest("hex").slice(0, 16);
};

type State = "draft" | "approved" | "changed";
export const stateOf = (pack: PackVersion): State => {
  const { approved } = readRecord(pack);
  return approved === undefined ? "draft" : approved === hashOf(pack) ? "approved" : "changed";
};

/** `raman` is the newest version, `raman@2` a certain one. */
export const findPack = (name: string | undefined, root: string = PACKS): PackVersion => {
  const [, id = "", wanted] = /^([^@]*)(?:@v?(\d+))?$/.exec(name ?? "") ?? [];
  const versions = versionsOf(id, root);
  if (!ID.test(id) || versions.length === 0) throw new UserError(`No pack "${name ?? ""}". Available: ${listPacks(root).join(", ") || "none yet"}. Make one: pack <name> new.`);
  const found = wanted === undefined ? versions.at(-1) : versions.find(({ version }) => version === Number(wanted));
  if (!found) throw new UserError(`Pack "${id}" has no version ${wanted}. It has: ${versions.map(({ version }) => version).join(", ")}.`);
  return found;
};

/** For a new video: the newest version that the user agreed to, unless one is named. */
export const packForVideo = (name: string, root: string = PACKS): PackVersion => {
  const newest = findPack(name, root);
  if (name.includes("@")) return newest;
  return versionsOf(newest.id, root).findLast((pack) => stateOf(pack) === "approved") ?? newest;
};

/** The one file of a project that says which pack it uses. Scenes import from it, so that another version is a change of one line. */
export const packLink = ({ id, version }: PackVersion): string => `// Which pack this video uses. Change it with: ms pack ${id} use <project>\nexport * from "../../packs/${id}/v${version}";\n`;

const linkedPack = (project: string): { id: string; version: number } | null => {
  const file = path.join(project, "pack.ts");
  const [, id, version] = (existsSync(file) ? /packs\/([a-z0-9-]+)\/v(\d+)/.exec(readFileSync(file, "utf8")) : null) ?? [];
  return id === undefined ? null : { id, version: Number(version) };
};

/** The folder of the pack that a project uses. Null if it uses none, or one that is gone. */
export const packFolderOf = (project: string, root: string = PACKS): string | null => {
  const linked = linkedPack(project);
  const folder = linked && path.join(root, linked.id, `v${linked.version}`);
  return folder && existsSync(folder) ? folder : null;
};

/** `asset` looks into the project's `public/`, where nothing of a pack is. */
const assetFindings = (pack: PackVersion): Finding[] =>
  globSync("**/*.{ts,tsx}", { cwd: pack.directory }).filter((file) => /\basset\(|\bstaticFile\(/.test(readFileSync(path.join(pack.directory, file), "utf8"))).map((file) => ({
    level: "error", message: `Pack ${nameOf(pack)}: ${file} uses asset(), which looks in the project. Use new URL("./art/name.png", import.meta.url).href.`,
  }));

/** What `validate` and `render` say about the pack of a project. */
export const packFindings = (project: string, root: string = PACKS): Finding[] => {
  const linked = linkedPack(project);
  if (!linked) return [];
  const pack = versionsOf(linked.id, root).find(({ version }) => version === linked.version);
  if (!pack) return [{ level: "error", message: `Pack ${linked.id}@${linked.version} is not in ${root}. pack.ts of this project needs it.` }];
  const state = stateOf(pack);
  return [
    ...assetFindings(pack),
    ...(state === "draft" ? [{ level: "warning" as const, message: `Pack ${nameOf(pack)} is a draft. Show the user its sheet, then: pack ${nameOf(pack)} save.` }] : []),
    ...(state === "changed" ? [{ level: "warning" as const, message: `Pack ${nameOf(pack)} was changed after the user approved it, so older videos would look different. Undo that, and make changes in a new version: pack ${pack.id} update.` }] : []),
  ];
};

/** One line for `validate`: the version in use, and whether there is a newer one. */
export const packLine = (project: string, root: string = PACKS): string | null => {
  const linked = linkedPack(project);
  if (!linked) return null;
  const newer = versionsOf(linked.id, root).findLast((pack) => pack.version > linked.version && stateOf(pack) === "approved");
  return `Pack ${linked.id}@${linked.version}${newer ? `. Version ${newer.version} is newer: pack ${linked.id} use ${path.basename(project)}` : ""}`;
};

/** Said when a video is finished, because corrections are forgotten after a long job. */
export const packReminder = (project: string): string | null => {
  const linked = linkedPack(project);
  return linked && `Made with pack ${linked.id}@${linked.version}. Suggest to the user which corrections of this video belong in the pack, if any (style-pack skill, "After a video").`;
};

const titleOf = (id: string) => id.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

export const newPack = (id: string | undefined, { title, style }: { title?: string | undefined; style?: string | undefined } = {}, root: string = PACKS): PackVersion => {
  if (!id || !ID.test(id)) throw new UserError('Give a kebab-case name, for example "thenali-raman".');
  if (existsSync(path.join(root, id))) throw new UserError(`Pack "${id}" already exists. To change it: pack ${id} update.`);
  if (root === PACKS) prepareWorkspace();
  const pack: PackVersion = { id, version: 1, directory: path.join(root, id, "v1") };
  const called = title ?? titleOf(id);
  mkdirSync(pack.directory, { recursive: true });
  for (const file of readdirSync(path.join(PARTS, "template"))) {
    const text = readFileSync(path.join(PARTS, "template", file), "utf8")
      .replaceAll('"pack-id"', () => JSON.stringify(id)).replaceAll('"Pack title"', () => JSON.stringify(called)).replaceAll("# Pack title", () => `# ${called}`)
      .replace('extendStyle("cartoon"', () => `extendStyle(${JSON.stringify(style ?? "cartoon")}`);
    writeFileSync(path.join(pack.directory, file), text);
  }
  writeRecord(pack, { id, title: called, version: 1, engineVersion: engineVersion() });
  return pack;
};

/** A copy to change. Videos that use the version before it stay as they are. */
export const updatePack = (name: string | undefined, note: string | undefined, root: string = PACKS): PackVersion => {
  const from = findPack(name, root);
  const newest = findPack(from.id, root);
  if (stateOf(newest) === "draft") throw new UserError(`${nameOf(newest)} is still a draft. Change it directly: ${newest.directory}`);
  if (stateOf(from) === "changed") throw new UserError(`${nameOf(from)} was changed after it was approved. Undo that first, or approve it again if no finished video uses it.`);
  if (!note?.trim()) throw new UserError('Say what changes: --note "a calmer walk, a darker turban".');
  const version = newest.version + 1;
  const pack: PackVersion = { id: from.id, version, directory: path.join(root, from.id, `v${version}`) };
  const { id, title } = readRecord(from);
  cpSync(from.directory, pack.directory, { recursive: true });
  writeRecord(pack, { id, title, version, engineVersion: engineVersion() });
  const notes = path.join(pack.directory, "PACK.md");
  if (existsSync(notes)) {
    const text = readFileSync(notes, "utf8").trimEnd();
    writeFileSync(notes, `${text}${/^## Changes$/m.test(text) ? "" : "\n\n## Changes\n"}\n- v${version}${from.version === newest.version ? "" : `, from v${from.version}`}: ${note.trim()}\n`);
  }
  return pack;
};

const sheetFolder = ({ id, version }: PackVersion) => path.join(OUT, "packs", id, `v${version}`);
const seenFile = (pack: PackVersion) => path.join(sheetFolder(pack), "sheet.json");

/** A project for one run, which shows everything in the pack. Returns the folder for its pictures. */
export const withSheet = async (pack: PackVersion, show: (project: string, output: string) => Promise<void>): Promise<void> => {
  const [fault] = assetFindings(pack);
  if (fault) throw new UserError(fault.message);
  prepareWorkspace();
  mkdirSync(CACHE, { recursive: true });
  const hash = hashOf(pack);
  const project = mkdtempSync(path.join(CACHE, "sheet-"));
  const from = (file: string) => JSON.stringify(path.relative(project, file).replaceAll("\\", "/"));
  try {
    mkdirSync(path.join(project, "public"));
    writeFileSync(path.join(project, "pack.ts"), packLink(pack));
    writeFileSync(path.join(project, "index.ts"), `import { createRoot } from "@motionstudio/engine";
import { registerRoot } from "remotion";
import { sheetOf } from ${from(path.join(PARTS, "sheet"))};
import { pack } from "./pack";

registerRoot(createRoot(sheetOf(pack)));
`);
    const output = sheetFolder(pack);
    // Pictures of parts that are gone would be taken for current ones.
    rmSync(output, { recursive: true, force: true });
    mkdirSync(output, { recursive: true });
    await show(project, output);
    writeFileSync(seenFile(pack), JSON.stringify({ hash }));
  } finally {
    rmSync(project, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
};

/** Records the user's yes. It counts for the files as they were on the last sheet. */
export const approvePack = (pack: PackVersion): void => {
  const hash = hashOf(pack);
  const seen = existsSync(seenFile(pack)) ? (JSON.parse(readFileSync(seenFile(pack), "utf8")) as { hash: string }).hash : null;
  if (seen !== hash) throw new UserError(`${nameOf(pack)} has no sheet of its present state, so the user cannot have seen it. Run: pack ${nameOf(pack)} sheet`);
  writeRecord(pack, { ...readRecord(pack), approved: hash });
};

type PackVoices = Record<string, VoiceChoice>;
const voicesFile = ({ directory }: PackVersion) => path.join(directory, "voices.json");
export const packVoices = (pack: PackVersion): PackVoices => {
  if (!existsSync(voicesFile(pack))) return {};
  try {
    return JSON.parse(readFileSync(voicesFile(pack), "utf8")) as PackVoices;
  } catch {
    throw new UserError(`${voicesFile(pack)} is not valid JSON.`);
  }
};

/** Gives a character or the narrator an ElevenLabs voice. "none" takes it back, so that the voice in the design counts again. */
export const setPackVoice = (pack: PackVersion, who: string, voice: string | undefined): void => {
  if (voice !== "none" && !/^[A-Za-z0-9]{20}$/.test(voice ?? "")) {
    throw new UserError("Give the voice id from ElevenLabs: 20 letters and digits, from \"Copy voice ID\" there or from `ms voices`. Not the voice's name, and never the API key. \"none\" takes it back.");
  }
  if (stateOf(pack) !== "draft") throw new UserError(`${nameOf(pack)} is approved, and videos may speak with its voices. Start a new version first: pack ${pack.id} update --note "a new voice for ${who}"`);
  const index = readFileSync(path.join(pack.directory, "index.ts"), "utf8");
  if (!index.includes("voices.json")) throw new UserError('index.ts of this pack does not read voices.json. Add: import voices from "./voices.json"; and `voices,` in definePack.');
  if (!/^[\w-]+$/.test(who) || (who !== "narrator" && !new RegExp(`(?<![\\w-])${who}(?![\\w-])`).test(index))) throw new UserError(`"${who}" is not in index.ts of ${nameOf(pack)}. Use a name from \`characters\` there, or narrator.`);
  const before = hashOf(pack);
  const now = packVoices(pack);
  const voices = Object.fromEntries(Object.entries(now).filter(([name]) => name !== who));
  const own = { ...now[who] };
  delete own.elevenlabs;
  if (voice !== undefined && voice !== "none") own.elevenlabs = voice;
  if (Object.keys(own).length > 0) voices[who] = own;
  writeFileSync(voicesFile(pack), `${JSON.stringify(voices, null, 2)}\n`);
  // A voice is not on the sheet, so a sheet that was up to date still is.
  if (existsSync(seenFile(pack)) && (JSON.parse(readFileSync(seenFile(pack), "utf8")) as { hash: string }).hash === before) writeFileSync(seenFile(pack), JSON.stringify({ hash: hashOf(pack) }));
};

/** Points a project to a version. Its scenes stay as they are. */
export const usePack = (pack: PackVersion, project: string): string | null => {
  const before = linkedPack(project);
  writeFileSync(path.join(project, "pack.ts"), packLink(pack));
  return before && `${before.id}@${before.version}`;
};

const STATES: Record<State, string> = { draft: "draft, not saved yet", approved: "saved", changed: "changed after it was saved" };
const notesOf = ({ directory }: PackVersion): string => {
  const file = path.join(directory, "PACK.md");
  return existsSync(file) ? readFileSync(file, "utf8").replaceAll("\r\n", "\n") : "";
};
const sectionOf = (text: string, title: string): string => text.split(/^## /m).find((part) => part.startsWith(`${title}\n`))?.slice(title.length).trim() ?? "";
/** The first paragraph under "Who and what", unless it is still the hint of the template. */
const aboutOf = (pack: PackVersion): string => {
  const [first = ""] = sectionOf(notesOf(pack), "Who and what").split(/\n\s*\n/);
  return first === "" || first.startsWith("One paragraph:") ? "not described yet" : first.replaceAll("\n", " ");
};
/** Names of the characters as `index.ts` lists them. */
const peopleOf = ({ directory }: PackVersion): string[] => {
  const file = path.join(directory, "index.ts");
  const [, inside = ""] = (existsSync(file) ? /\bcharacters:\s*\{([^{}]*)\}/.exec(readFileSync(file, "utf8")) : null) ?? [];
  return [...inside.matchAll(/(?:^|,)\s*["']?([\w-]+)/g)].map(([, name = ""]) => name);
};
const videosWith = (id: string, projects: string): string[] => listProjects(projects).flatMap((name) => {
  const linked = linkedPack(path.join(projects, name));
  return linked?.id === id ? [`${name} (v${linked.version})`] : [];
});
const linesOf = (pack: PackVersion, projects: string): string[] => {
  const videos = videosWith(pack.id, projects);
  return [
    `About: ${aboutOf(pack)}`,
    `Characters: ${peopleOf(pack).join(", ") || "none"}`,
    `Used by: ${videos.join(", ") || "no video yet"}`,
  ];
};

/** All packs, numbered, so that the user can choose one. */
export const describePacks = (root: string = PACKS, projects: string = PROJECTS): string[] =>
  listPacks(root).flatMap((id) => versionsOf(id, root).at(-1) ?? []).flatMap((newest, i) => [
    `${i + 1}. ${readRecord(newest).title} (${newest.id}), ${versionsOf(newest.id, root).map((pack) => `v${pack.version} ${STATES[stateOf(pack)]}`).join("; ")}`,
    ...linesOf(newest, projects).map((line) => `   ${line}`),
  ]);

/** One pack, for the user to read. */
export const describePack = (pack: PackVersion, projects: string = PROJECTS): string[] => {
  const voices = Object.entries(packVoices(pack)).flatMap(([who, { elevenlabs }]) => (elevenlabs ? [who] : []));
  const film = path.join(sheetFolder(pack), "sheet.mp4");
  return [
    `${readRecord(pack).title} (${nameOf(pack)}), ${STATES[stateOf(pack)]}`,
    ...linesOf(pack, projects).map((line) => `  ${line}`),
    `  ElevenLabs voices: ${voices.join(", ") || "none set"}`,
    ...sectionOf(notesOf(pack), "Changes").split("\n").filter((line) => line.startsWith("- ")).map((line) => `  ${line}`),
    `  Sheet: ${existsSync(film) ? film : `none yet. Make it: pack ${nameOf(pack)} sheet`}`,
    `  Folder: ${pack.directory}`,
    `  Everything about it: ${path.join(pack.directory, "PACK.md")}`,
  ];
};
