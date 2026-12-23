import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { createProject, templates } from "../src/create.ts";
import { inspectVideo } from "../src/inspect.ts";
import { decodeAudio } from "../src/media.ts";
import { GALLERY, PROJECTS, ROOT } from "../src/paths.ts";
import { withProject } from "../src/renderer.ts";

const directory = path.join(ROOT, "out/tests");
const pixels = (file: string) =>
  execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 2 ** 27 });

const made = path.join(directory, "projects");
/** A new project from the examples of a preset, so the tests also prove that those render. */
const fresh = (preset: string) => {
  rmSync(path.join(made, `test-${preset}`), { recursive: true, force: true });
  return createProject({ id: `test-${preset}`, format: "landscape", preset }, made);
};
const largestStep = (a: Buffer, b: Buffer) => a.reduce((most, value, i) => Math.max(most, Math.abs(value - (b[i] ?? 0))), 0);

// The graphics card rounds some pixels up or down now and then, by at most 3 steps of 255 in what we measured. Nobody can see that.
it.each(templates())("renders the frames of a new %s project again exactly, whatever was rendered before them", async (preset) => {
  await withProject(fresh(preset), async (project) => {
    const id = `test-${preset}`;
    const middles = project.planOf(id).scenes.map(({ from, durationInFrames }) => from + Math.floor(durationInFrames / 2));
    const still = async (frame: number, name: string) => pixels(await project.still(id, frame, path.join(directory, `${name}.png`), 0.25));
    const first: Buffer[] = [];
    for (const frame of middles) first.push(await still(frame, "first"));
    // Backwards, so that every frame follows a different one.
    for (const [i, frame] of [...middles.entries()].reverse()) {
      expect(largestStep(await still(frame, "again"), first[i] ?? Buffer.alloc(0)), `frame ${frame}`).toBeLessThanOrEqual(4);
    }
    expect(largestStep(first[0] ?? Buffer.alloc(0), first[1] ?? Buffer.alloc(0))).toBeGreaterThan(50);
  });
});

it("joins a range across a transition, rendered in pieces, without losing a frame", async () => {
  const output = path.join(directory, "pieces.mp4");
  const id = "test-motion-graphics";
  const record = await withProject(fresh("motion-graphics"), async (project) => {
    const plan = project.planOf(id);
    const range = { from: 90, to: 170 };
    await project.render(id, { range, scale: 0.25, crf: 28, output, pieceFrames: 27 });
    return { plan, range, scale: 0.25 };
  });
  const { info, findings } = await inspectVideo(output, record);
  expect(info).toMatchObject({ width: 480, height: 270, frames: 80, fps: 30, hasAudio: true });
  expect(findings.filter(({ level }) => level === "error")).toEqual([]);
});

// These two need recorded sound, which is not in the repository. They run where the projects are.
const has = (id: string) => existsSync(path.join(PROJECTS, id, "index.ts"));

it.runIf(has("vanished-sea"))("reports what the scenes play, also when it renders in pieces", async () => {
  const id = "vanished-sea";
  const balance = await withProject(path.join(PROJECTS, id), async (project) => {
    const scene = project.planOf(id).scenes.find((entry) => entry.id === "salt");
    if (!scene) throw new Error("The scene with the wind is gone.");
    const range = { from: scene.from, to: scene.from + scene.durationInFrames };
    return (await project.render(id, { range, scale: 0.1, crf: 30, output: path.join(directory, "balance.mp4"), pieceFrames: 70 })).balance;
  });
  expect(balance.map(({ kind, name }) => `${kind} ${name}`).toSorted()).toEqual(["background wind.wav", "music score.wav"]);
  expect(balance.find(({ kind }) => kind === "background")?.below).toBeGreaterThan(20);
});

it("renders every gallery preview", async () => {
  await withProject(GALLERY, async (project) => {
    for (const id of project.ids) {
      const { durationInFrames } = project.planOf(id);
      const output = path.join(directory, "gallery", `${id}.png`);
      await project.still(id, Math.floor(durationInFrames * 0.45), output, 0.25);
      expect(readFileSync(output).length, id).toBeGreaterThan(2000);
    }
  });
});

it.runIf(has("motion-library-test"))("plays narration at the planned moment, at a safe level", async () => {
  const id = "motion-library-test";
  const output = path.join(directory, "narration.mp4");
  const project = path.join(PROJECTS, id);
  const { record, line } = await withProject(project, async (open) => {
    const plan = open.planOf(id);
    const scene = plan.scenes[1];
    const line = scene?.narration[0];
    if (!scene || !line?.file) throw new Error("The test project has no narration audio.");
    const range = { from: scene.from, to: scene.from + scene.durationInFrames };
    await open.render(id, { range, scale: 0.2, crf: 30, output });
    return { record: { plan, range, scale: 0.2 }, line };
  });
  const { loudness, findings } = await inspectVideo(output, record);
  expect(findings.filter(({ level }) => level === "error")).toEqual([]);
  expect(loudness?.peak).toBeLessThan(-0.9);
  expect(loudness?.integrated).toBeGreaterThan(-18);

  // Slide the original recording along the rendered sound: it must fit best where the plan put it.
  const rate = 4000;
  const [mix, voice] = await Promise.all([
    decodeAudio(output, rate),
    decodeAudio(path.join(project, "public", line.file ?? ""), rate),
  ]);
  const match = (offset: number) => {
    let sum = 0;
    for (let i = 0; i < voice.length; i++) sum += (voice[i] ?? 0) * (mix[i + offset] ?? 0);
    return sum;
  };
  const planned = Math.round(line.at * rate);
  let best = 0;
  let highest = -Infinity;
  for (let offset = 0; offset < planned + rate; offset++) {
    const score = match(offset);
    if (score > highest) [best, highest] = [offset, score];
  }
  expect(Math.abs(best - planned) / rate).toBeLessThan(0.05);
});
