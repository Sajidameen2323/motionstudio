import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { inspectVideo } from "../src/inspect.ts";
import { decodeAudio } from "../src/media.ts";
import { GALLERY, OUT, PROJECTS } from "../src/paths.ts";
import { withProject } from "../src/renderer.ts";

const directory = path.join(OUT, "tests");
const hash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const pixels = (file: string) =>
  execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 2 ** 27 });

it("renders the same frame identically, whatever was rendered before it", async () => {
  await withProject(path.join(PROJECTS, "foundation-test"), async (project) => {
    const still = (frame: number, name: string) =>
      project.still("foundation-test", frame, path.join(directory, `${name}.png`), 0.5);
    const first = hash(await still(40, "first"));
    await still(250, "other");
    expect(hash(await still(40, "second"))).toBe(first);
  });
});

// The graphics card may round a pixel up or down by one step of 255, which nobody can see.
it("renders the same 3D, physics and weather frame again, whatever was rendered before it", async () => {
  await withProject(path.join(PROJECTS, "night-sky-test"), async (project) => {
    for (const frame of [90, 480, 720]) {
      const still = (at: number, name: string) =>
        project.still("night-sky-test", at, path.join(directory, `${name}.png`), 0.5);
      const first = pixels(await still(frame, "first"));
      const other = pixels(await still(frame + 60, "other"));
      const second = pixels(await still(frame, "second"));
      const largest = (a: Buffer, b: Buffer) => a.reduce((most, value, i) => Math.max(most, Math.abs(value - (b[i] ?? 0))), 0);
      expect(second.length).toBe(first.length);
      expect(largest(first, second), `frame ${frame}`).toBeLessThanOrEqual(2);
      expect(largest(first, other), `frame ${frame} against another`).toBeGreaterThan(50);
    }
  });
});

it("renders every style's frame again exactly, whatever was rendered before it", async () => {
  await withProject(path.join(PROJECTS, "style-test"), async (project) => {
    const { scenes } = project.planOf("style-test");
    const middles = scenes.map(({ from, durationInFrames }) => from + Math.floor(durationInFrames / 2));
    const still = async (frame: number, name: string) => pixels(await project.still("style-test", frame, path.join(directory, `${name}.png`), 0.25));
    const first: Buffer[] = [];
    for (const frame of middles) first.push(await still(frame, "style-first"));
    // Backwards, so that every frame follows a different one.
    for (const [i, frame] of [...middles.entries()].reverse()) {
      const again = await still(frame, "style-again");
      const largest = again.reduce((most, value, at) => Math.max(most, Math.abs(value - (first[i]?.[at] ?? 0))), 0);
      expect(largest, `style ${scenes[i]?.id}`).toBeLessThanOrEqual(2);
    }
  });
});

it("joins a video rendered in pieces without losing a frame", async () => {
  const output = path.join(directory, "pieces.mp4");
  const id = "night-sky-test";
  const record = await withProject(path.join(PROJECTS, id), async (project) => {
    const range = { from: 560, to: 640 };
    await project.render(id, { range, scale: 0.25, crf: 28, output, pieceFrames: 27 });
    return { plan: project.planOf(id), range, scale: 0.25 };
  });
  const { info, findings } = await inspectVideo(output, record);
  expect(info).toMatchObject({ frames: 80, fps: 30, hasAudio: true });
  expect(findings.filter(({ level }) => level === "error")).toEqual([]);
});

it("renders a range across a transition that passes inspection", async () => {
  const output = path.join(directory, "range.mp4");
  const record = await withProject(path.join(PROJECTS, "foundation-test"), async (project) => {
    const plan = project.planOf("foundation-test");
    const range = { from: 180, to: 225 };
    await project.render("foundation-test", { range, scale: 0.25, crf: 28, output });
    return { plan, range, scale: 0.25 };
  });
  const { info, findings } = await inspectVideo(output, record);
  expect(info).toMatchObject({ width: 480, height: 270, fps: 30, frames: 45 });
  expect(findings.filter(({ level }) => level === "error")).toEqual([]);
});

it("reports what the scenes play, also when it renders in pieces", async () => {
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

it("plays narration at the planned moment, at a safe level", async () => {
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
