import { createHash } from "node:crypto";
import { copyFileSync, existsSync, globSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { joinClips, stillSheet } from "./media.ts";
import { assetFindings, hashOf, packLink, PARTS, readSheet, sheetFolder, versionsOf, writeSheet, type PackVersion, type SheetPart } from "./packs.ts";
import { CACHE, ENGINE, engineVersion, prepareWorkspace, ROOT, UserError } from "./paths.ts";
import { withProject } from "./renderer.ts";

/** Put into every mark. Raise the number when parts are drawn, cut or compressed differently, so that old ones are not used again. */
const RECIPE = `1, ${(JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { dependencies: Record<string, string> }).dependencies.remotion}`;
const SETTING = { scale: 0.5, crf: 26 };
/** Starting a render takes some seconds, so neighbours are rendered together, but not so many that an interrupted run loses much. */
const SECONDS_TOGETHER = 30;
/** A move has to be seen on its way, the rest only once it stands. */
const momentsOf = (id: string) => (id.startsWith("move-") ? [0.15, 0.3, 0.45, 0.6, 0.75, 0.9] : [0.7]);

/** Of everything but the pack that decides how a sheet looks. */
const codeHash = (): string => {
  const hash = createHash("sha256").update(RECIPE);
  for (const root of [ENGINE, PARTS]) {
    const files = globSync("**/*", { cwd: root, exclude: (name) => /^(node_modules|tests|gallery|manifest\.json)$/.test(path.basename(typeof name === "string" ? name : (name as { name: string }).name)), withFileTypes: true })
      .filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
    for (const file of files.toSorted()) hash.update(path.relative(root, file)).update(readFileSync(file));
  }
  return hash.digest("hex").slice(0, 16);
};

const filesOf = ({ picture, clip, sound }: SheetPart) => [picture, clip, ...(sound === null ? [] : [sound])];
const whole = (folder: string, part: SheetPart) => filesOf(part).every((file) => existsSync(path.join(folder, file)));

/** The same part, drawn before, in any of these folders. */
export const findPart = (folders: readonly string[], id: string, mark: string): { folder: string; part: SheetPart } | null => {
  for (const folder of folders) {
    const part = readSheet(folder)?.parts?.find((one) => one.id === id && one.mark === mark);
    if (part && whole(folder, part)) return { folder, part };
  }
  return null;
};

/** The same file under two names takes its room only once. Nothing here is ever changed in place. */
const share = (from: string, to: string) => {
  if (path.resolve(from) === path.resolve(to)) return;
  rmSync(to, { force: true });
  try { linkSync(from, to); } catch { copyFileSync(from, to); }
};

/** Parts that follow each other, in groups of at most `most` frames. A longer part stands alone. */
export const groupsOf = <T extends { from: number; to: number }>(parts: readonly T[], most: number): T[][] => {
  const groups: T[][] = [];
  for (const part of parts) {
    const group = groups.at(-1);
    const [first, last] = [group?.[0], group?.at(-1)];
    if (group && first && last?.to === part.from && part.to - first.from <= most) group.push(part);
    else groups.push([part]);
  }
  return groups;
};

/** Whether this sheet already shows these files, drawn by this code. */
const upToDate = (folder: string, hash: string, code: string): boolean => {
  const record = readSheet(folder);
  return record?.hash === hash && record.code === code && existsSync(path.join(folder, "sheet.mp4")) && (record.parts ?? []).every((part) => whole(folder, part));
};

export interface SheetResult { /** Pictures of the parts that were drawn now. */ drawn: string[]; /** Parts that look as they did on an earlier sheet. */ reused: number; film: string }

/**
 * Draws a pack. Only what looks or sounds different from every earlier sheet of this pack is rendered, the rest is taken from there.
 * `folder` holds the result, `others` the sheets of the other versions. `project` is the folder of a project that shows the pack.
 */
export const drawSheet = async ({ folder, others, hash, makeProject }: {
  folder: string; others: readonly string[]; hash: string; makeProject: <T>(use: (project: string) => Promise<T>) => Promise<T>;
}, say: (line: string) => void = console.log): Promise<SheetResult> => {
  const film = path.join(folder, "sheet.mp4");
  const code = codeHash();
  if (upToDate(folder, hash, code)) return { drawn: [], reused: readSheet(folder)?.parts?.length ?? 0, film };
  // Made beside the old one, which stays until the new one is finished. What an interrupted run has drawn is used.
  const fresh = path.join(path.dirname(folder), `.${path.basename(folder)}-new`);
  const sources = [fresh, folder, ...others];
  mkdirSync(path.join(fresh, "clips"), { recursive: true });
  return makeProject((project) => withProject(project, async (made) => {
    const { scenes, durationInFrames: end, fps, width, height } = made.planOf("sheet");
    const marks = await made.marks("sheet");
    const wanted = scenes.map(({ id, from, durationInFrames }, i) => {
      const to = scenes[i + 1]?.from ?? end;
      return { id, from, to, frames: durationInFrames, mark: createHash("sha256").update(`${RECIPE} ${to - from} ${marks.get(id)}`).digest("hex").slice(0, 16) };
    });
    const done = new Map<string, SheetPart>();
    const drawn: string[] = [];
    /** Without a hash it is not a sheet of any state, so `save` does not take it for one. */
    const keep = (finished = false) => writeSheet(fresh, { hash: finished ? hash : "", ...(finished ? { code } : {}), parts: wanted.flatMap(({ id }) => done.get(id) ?? []) });
    for (const { id, mark } of wanted) {
      const found = findPart(sources, id, mark);
      if (!found) continue;
      for (const file of filesOf(found.part)) share(path.join(found.folder, file), path.join(fresh, file));
      done.set(id, found.part);
    }
    keep();
    const missing = wanted.filter(({ id }) => !done.has(id));
    if (missing.length > 0) say(`  Drawing ${missing.length} of ${wanted.length} parts${done.size > 0 ? `. The other ${done.size} look as they did on an earlier sheet` : ""}`);
    for (const group of groupsOf(missing, fps * SECONDS_TOGETHER)) {
      const clipOf = (id: string) => `clips/${id}.mp4`;
      for (const { id } of group) for (const ending of ["mp4", "pcm"]) rmSync(path.join(fresh, "clips", `${id}.${ending}`), { force: true });
      await made.clips("sheet", group.map(({ id, from, to }) => ({ from, to, output: path.join(fresh, clipOf(id)) })), SETTING);
      for (const { id, from, frames, mark } of group) {
        const picture = `${id}.png`;
        rmSync(path.join(fresh, picture), { force: true });
        const moments = momentsOf(id);
        const stills: { file: string; at: number }[] = [];
        for (const [i, share] of moments.entries()) {
          const frame = Math.floor(frames * share);
          stills.push({ at: frame / fps, file: await made.still("sheet", from + frame, path.join(fresh, moments.length > 1 ? `${id}-${i + 1}.png` : picture)) });
        }
        if (stills.length > 1) {
          await stillSheet(stills, height > width, path.join(fresh, picture));
          for (const { file } of stills) rmSync(file);
        }
        const sound = `clips/${id}.pcm`;
        done.set(id, { id, mark, picture, clip: clipOf(id), sound: existsSync(path.join(fresh, sound)) ? sound : null });
        drawn.push(path.join(folder, picture));
      }
      keep();
      if (drawn.length < missing.length) say(`  ${drawn.length} of ${missing.length}`);
    }
    const parts = wanted.flatMap(({ id, from, to }) => { const part = done.get(id); return part ? [{ ...part, frames: to - from }] : []; });
    await joinClips(parts.map(({ clip, sound, frames }) => ({ file: path.join(fresh, clip), frames, sound: sound === null ? null : path.join(fresh, sound) })), fps, path.join(fresh, "sheet.mp4"), `MotionStudio engine ${engineVersion()}`);
    // Pictures of parts that are gone would be taken for current ones.
    const current = new Set(["sheet.json", "sheet.mp4", ...parts.flatMap(filesOf)]);
    for (const file of readdirSync(fresh, { recursive: true, encoding: "utf8" })) {
      const name = file.replaceAll("\\", "/");
      if (name !== "clips" && !current.has(name)) rmSync(path.join(fresh, file), { recursive: true, force: true });
    }
    keep(true);
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    renameSync(fresh, folder);
    return { drawn, reused: wanted.length - missing.length, film };
  }));
};

/** Everything in the pack in pictures and a film, for the user to look at. */
export const makeSheet = async (pack: PackVersion): Promise<SheetResult> => {
  const [fault] = assetFindings(pack);
  if (fault) throw new UserError(fault.message);
  prepareWorkspace();
  mkdirSync(CACHE, { recursive: true });
  const makeProject = async <T>(use: (project: string) => Promise<T>): Promise<T> => {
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
      return await use(project);
    } finally {
      rmSync(project, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  };
  const others = versionsOf(pack.id).filter(({ version }) => version !== pack.version).toReversed().map(sheetFolder);
  return drawSheet({ folder: sheetFolder(pack), others, hash: hashOf(pack), makeProject });
};
