import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { engineVersion, ID, PROJECTS, prepareWorkspace, UserError } from "./paths.ts";
import { packForVideo, packLink } from "./packs.ts";
import { DESTINATIONS, destinationOf, qualityOf } from "./settings.ts";

export interface CreateOptions {
  id: string | undefined;
  /** Default: the shape for the destination, or landscape. */
  format?: string | undefined;
  /** Where it will be watched, one of `DESTINATIONS`. */
  destination?: string | undefined;
  /** Quality of `ms render`, one of `QUALITIES`. */
  quality?: string | undefined;
  /** Default: the preset's, or minimal-vector. */
  style?: string | undefined;
  /** Start from the example scenes of this kind of video. */
  preset?: string | undefined;
  /** Characters, style and voices from `packs/`: "raman" or "raman@2". */
  pack?: string | undefined;
}

const TEMPLATES = path.join(import.meta.dirname, "../templates");
export const templates = (): string[] => readdirSync(TEMPLATES);

const write = (directory: string, files: Record<string, string>) => {
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(directory, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
};

/** The first character of the pack, whoever that is. A pack without one shows its colours. */
const PACK_OPENING = `import { Character, Stage, useFormat } from "@motionstudio/engine";
import { pack } from "../pack";

export const Opening = () => {
  const { width, height } = useFormat();
  const size = Math.min(width, height) / 1080;
  const [hero] = Object.values(pack.characters);
  return (
    <Stage>
      {hero ? <Character design={hero} x={width / 2} y={height * 0.86} scale={0.9 * size} acting={[{ at: 0.3, expression: "happy" }, { at: 0.9, action: "wave" }]} /> : null}
    </Stage>
  );
};
`;

/** Writes a minimal project that already renders. A folder may exist if it holds only notes, such as the storyboard, which is written first. */
export const createProject = (
  { id, format: shape, destination: goal, quality: level, style, preset, pack: packName }: CreateOptions,
  root: string = PROJECTS,
  packs?: string,
): string => {
  if (!id || !ID.test(id)) {
    throw new UserError('Give a kebab-case name, for example "gravity-explained".');
  }
  const destination = goal === undefined ? undefined : destinationOf(goal);
  const quality = level === undefined ? undefined : qualityOf(level);
  const fitting = destination && DESTINATIONS[destination].format;
  if (shape !== undefined && fitting !== undefined && shape !== fitting) {
    throw new UserError(`--for ${goal} is ${fitting}, not ${shape}. Leave out --format or --for.`);
  }
  if (packName !== undefined && style !== undefined) {
    throw new UserError("A pack brings its own style. Leave out --style. For its characters in another style, write `style` after `...pack.video` in video.ts.");
  }
  const pack = packName === undefined ? undefined : packForVideo(packName, packs);
  const format = shape ?? fitting ?? "landscape";
  if (root === PROJECTS) prepareWorkspace();
  const directory = path.join(root, id);
  const there = existsSync(directory) ? readdirSync(directory) : [];
  if (there.some((name) => !name.endsWith(".md"))) {
    throw new UserError(`${directory} already exists and holds more than notes. Nothing was changed.`);
  }

  const head = {
    "project.json": `${JSON.stringify({ id, engineVersion: engineVersion(), destination, quality }, null, 2)}\n`,
    ...(pack ? { "pack.ts": packLink(pack) } : {}),
    "public/.gitkeep": "",
    // Filled in by `ms voice` once a scene has narration.
    "voice.json": `${JSON.stringify({ lines: {} }, null, 2)}\n`,
    "index.ts": `import { createRoot } from "@motionstudio/engine";
import { registerRoot } from "remotion";
import { video } from "./video";

registerRoot(createRoot(video));
`,
  };
  if (preset !== undefined) {
    if (!templates().includes(preset)) throw new UserError(`Unknown preset "${preset}". Available: ${templates().join(", ")}.`);
    cpSync(path.join(TEMPLATES, preset), directory, { recursive: true });
    const file = path.join(directory, "video.ts");
    const video = readFileSync(file, "utf8")
      .replace('id: "starter"', `id: ${JSON.stringify(id)}`)
      .replace('format: "landscape"', `format: ${JSON.stringify(format)}`)
      .replace(/^import .*"@motionstudio\/engine";\n/m, (line) => (pack ? `${line}import { pack } from "./pack";\n` : line))
      .replace("  voices: { ", (line) => (pack ? `${line}...pack.video.voices, ` : line))
      .replace(/preset: (".+"),/, (line) => (pack ? `...pack.video,\n  ${line}` : line))
      .replace(/preset: (".+"),/, (line) => (style === undefined ? line : `${line}\n  style: ${JSON.stringify(style)},`));
    write(directory, { ...head, "video.ts": video });
    return directory;
  }
  write(directory, {
    ...head,
    "video.ts": `import { defineVideo } from "@motionstudio/engine";
${pack ? `import { pack } from "./pack";\n` : ""}import { Opening } from "./scenes/Opening";
import voice from "./voice.json";

export const video = defineVideo({
  id: ${JSON.stringify(id)},
  format: ${JSON.stringify(format)},
  ${pack ? "...pack.video" : `style: ${JSON.stringify(style ?? "minimal-vector")}`},
  voice,
  scenes: [{ id: "opening", seconds: 3, component: Opening }],
});
`,
    "scenes/Opening.tsx": pack ? PACK_OPENING : `import { oscillate, Stage, useClock, useFormat, useMotion, useStyle } from "@motionstudio/engine";

export const Opening = () => {
  const { palette } = useStyle();
  const { width, height } = useFormat();
  const { time } = useClock();
  const radius = useMotion({ from: 40, to: 180, duration: "slow", ease: "overshoot" });
  const breath = oscillate(time, { period: 2.5, amplitude: 10 });
  return (
    <Stage>
      <circle cx={width / 2} cy={height / 2} r={radius + breath} fill={palette.accent} />
    </Stage>
  );
};
`,
  });
  return directory;
};
