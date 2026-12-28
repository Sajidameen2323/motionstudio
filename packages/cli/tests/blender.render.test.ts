import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { checkBlenderFiles, findBlender, runBlender } from "../src/blender.ts";
import { createProject } from "../src/create.ts";
import { probe } from "../src/media.ts";
import { ROOT } from "../src/paths.ts";
import { withProject } from "../src/renderer.ts";
import { allowTool } from "../src/settings.ts";

const out = path.join(ROOT, "out/tests");
const id = "test-blender";
/** Average colour of a part of a picture. */
const colorOf = (file: string, crop: string) => [...execFileSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `crop=${crop},scale=1:1`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])];

// Runs the examples of the guide as they are printed there, so the guide cannot go stale.
it.runIf(findBlender())("builds and renders the examples of the guide in Blender, and shows them", async () => {
  const guide = readFileSync(path.join(ROOT, "skills/motion-studio/references/blender.md"), "utf8").replaceAll("\r\n", "\n");
  const blocks = (language: string) => [...guide.matchAll(new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\`\`\``, "g"))].map(([, code = ""]) => code);
  const [model = "", shot = "", exploded = ""] = blocks("python");
  const [Chest = "", Drop = "", Speaker = ""] = blocks("tsx");
  rmSync(path.join(out, "projects", id), { recursive: true, force: true });
  const directory = createProject({ id, format: "landscape", preset: "science" }, path.join(out, "projects"));
  mkdirSync(path.join(directory, "blender"));
  for (const [file, text] of Object.entries({
    "blender/chest.py": model, "blender/drop.py": shot, "scenes/Chest.tsx": Chest, "scenes/Drop.tsx": Drop, "blender/speaker.py": exploded, "scenes/Speaker.tsx": Speaker,
    "video.ts": `import { defineVideo } from "@motionstudio/engine";
import { Chest } from "./scenes/Chest";
import { Drop } from "./scenes/Drop";
import { Speaker } from "./scenes/Speaker";
export const video = defineVideo({ id: "${id}", format: "landscape", style: "minimal-vector", music: false, scenes: [
  { id: "chest", seconds: 1.6, component: Chest, narration: "It opens." },
  { id: "drop", seconds: 1.2, component: Drop, narration: "Then it lands." },
  { id: "speaker", seconds: 4, component: Speaker, narration: "It opens. A driver, a board and a battery." },
] });
`,
  })) writeFileSync(path.join(directory, file), text);

  const plan = await withProject(directory, (project) => Promise.resolve(project.planOf(id)));
  await expect(runBlender(plan, directory, { script: "chest", draft: true, at: [] })).rejects.toThrow("needs the user's permission");
  allowTool(directory, "blender", true);
  await expect(runBlender(plan, directory, { script: "nothing", draft: true, at: [] })).rejects.toThrow("chest, drop, speaker");
  expect((await runBlender(plan, directory, { script: "chest", draft: false, at: [] })).made).toHaveLength(1);
  expect((await runBlender(plan, directory, { script: "speaker", draft: false, at: [] })).made).toHaveLength(1);
  const [film = ""] = (await runBlender(plan, directory, { script: "drop", draft: true, at: [] })).made;
  expect(await probe(film)).toMatchObject({ width: 960, height: 540, frames: 36, fps: 30 });
  expect(checkBlenderFiles(plan, directory).map(({ message }) => message)).toEqual([expect.stringContaining("only a draft")]);

  await withProject(directory, async (project) => {
    const [closed, open, drop] = [await project.still(id, 2, path.join(out, "chest-closed.png")), await project.still(id, 45, path.join(out, "chest-open.png")), await project.still(id, 70, path.join(out, "drop.png"))];
    // Behind the closed lid is the background. When it is open, gold is there.
    const [red = 0, , blue = 0] = colorOf(open, "60:40:900:330");
    const [, , before = 0] = colorOf(closed, "60:40:900:330");
    expect(red - blue).toBeGreaterThan(40);
    expect(before).toBeGreaterThan(200);
    expect(Math.max(...colorOf(drop, "400:200:700:800"))).toBeGreaterThan(60);
    const start = plan.scenes[2]?.from ?? 0;
    const [whole, apart] = [await project.still(id, start, path.join(out, "speaker-whole.png")), await project.still(id, start + 110, path.join(out, "speaker-apart.png"))];
    await project.still(id, start + 30, path.join(out, "speaker-opening.png"));
    // The dark grille has left the middle of the frame for the top, where only background was.
    expect(Math.max(...colorOf(whole, "60:20:930:200"))).toBeGreaterThan(200);
    expect(Math.max(...colorOf(apart, "60:20:930:200"))).toBeLessThan(150);
  });
});
