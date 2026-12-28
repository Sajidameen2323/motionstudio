import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { engineVersion, ID, PROJECTS, prepareWorkspace, UserError } from "./paths.ts";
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

/** Writes a minimal project that already renders. A folder may exist if it holds only notes, such as the storyboard, which is written first. */
export const createProject = (
  { id, format: shape, destination: goal, quality: level, style, preset }: CreateOptions,
  root: string = PROJECTS,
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
  const format = shape ?? fitting ?? "landscape";
  if (root === PROJECTS) prepareWorkspace();
  const directory = path.join(root, id);
  const there = existsSync(directory) ? readdirSync(directory) : [];
  if (there.some((name) => !name.endsWith(".md"))) {
    throw new UserError(`${directory} already exists and holds more than notes. Nothing was changed.`);
  }

  const head = {
    "project.json": `${JSON.stringify({ id, engineVersion: engineVersion(), destination, quality }, null, 2)}\n`,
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
      .replace(/preset: (".+"),/, (line) => (style === undefined ? line : `${line}\n  style: ${JSON.stringify(style)},`));
    write(directory, { ...head, "video.ts": video });
    return directory;
  }
  write(directory, {
    ...head,
    "video.ts": `import { defineVideo } from "@motionstudio/engine";
import { Opening } from "./scenes/Opening";
import voice from "./voice.json";

export const video = defineVideo({
  id: ${JSON.stringify(id)},
  format: ${JSON.stringify(format)},
  style: ${JSON.stringify(style ?? "minimal-vector")},
  voice,
  scenes: [{ id: "opening", seconds: 3, component: Opening }],
});
`,
    "scenes/Opening.tsx": `import { oscillate, Stage, useClock, useFormat, useMotion, useStyle } from "@motionstudio/engine";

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
