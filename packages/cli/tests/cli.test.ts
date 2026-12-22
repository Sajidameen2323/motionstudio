import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { analyseFrames } from "../src/analyse.ts";
import { createProject, templates } from "../src/create.ts";
import { resolveRange, segmentsIn, splitRange } from "../src/plan.ts";
import { defaultConcurrency } from "../src/renderer.ts";
import { checkProjectFiles } from "../src/validate.ts";

const GB = 1024 ** 3;
const whole = [{ id: "a", from: 0, to: 60 }];
/** A 10x10 picture with one bright block, whose position depends on `step`. */
const picture = (step: number, base = 40) => {
  const frame = new Uint8Array(100).fill(base);
  frame[step % 100] = 200;
  return frame;
};
const messages = async (frames: Uint8Array[]) =>
  (await analyseFrames(frames, 30, whole)).findings.map(({ level, message }) => `${level}: ${message}`);

describe("analyseFrames", () => {
  it("finds stretches in which almost nothing can be seen, but accepts dark pictures with detail", async () => {
    const width = 16;
    const picture = (value: (i: number) => number) => Uint8Array.from({ length: width * 16 }, (_, i) => value(i));
    const clear = (n: number) => picture((i) => (i * 37 + n * 5) % 200);
    const grey = (n: number) => picture((i) => 60 + Math.floor(i / 64) * 4 + (n % 2) * 5);
    const dark = (n: number) => picture((i) => ((i * 7 + n) % 5) * 6);
    const film = (middle: (n: number) => Uint8Array) => Array.from({ length: 60 }, (_, n) => (n >= 20 && n < 40 ? middle(n) : clear(n)));
    const faint = async (middle: (n: number) => Uint8Array) => (await analyseFrames(film(middle), 30, whole, width)).findings.filter(({ message }) => message.includes("Almost nothing"));
    expect((await faint(grey))[0]?.message).toMatch(/for 0\.7s from 0\.67s/);
    expect(await faint(dark)).toEqual([]);
  });

  it("accepts continuous motion", async () => {
    expect(await messages(Array.from({ length: 60 }, (_, i) => picture(i)))).toEqual([]);
  });

  it("reports an empty scene as an error and a partly empty one as a warning", async () => {
    const empty = new Uint8Array(100).fill(0);
    expect(await messages(Array.from({ length: 60 }, () => empty))).toContain(
      'error: Scene "a" is completely empty.',
    );
    const partly = Array.from({ length: 60 }, (_, i) => (i < 2 ? empty : picture(i)));
    expect(await messages(partly)).toEqual(['warning: Scene "a" has 2 empty frames.']);
  });

  it("reports a freeze with its position", async () => {
    const frames = Array.from({ length: 60 }, (_, i) => picture(Math.min(i, 20)));
    expect(await messages(frames)).toEqual(["warning: Nothing moves for 1.3s from 0.67s (a)."]);
  });

  it("reports a single odd frame but not a normal cut", async () => {
    const flash = Array.from({ length: 60 }, (_, i) => picture(i, i === 30 ? 180 : 40));
    expect(await messages(flash)).toEqual(["warning: One-frame flash at 1.00s (a)."]);
    const cut = Array.from({ length: 60 }, (_, i) => picture(i, i >= 30 ? 180 : 40));
    expect(await messages(cut)).toEqual([]);
  });
});

describe("ranges", () => {
  const plan = {
    fps: 30, durationInFrames: 135,
    scenes: [{ id: "a", from: 0, durationInFrames: 60 }, { id: "b", from: 45, durationInFrames: 90 }],
  } as VideoPlan;

  it("selects a scene, a time range or everything", () => {
    expect(resolveRange(plan, { scene: "b" })).toEqual({ from: 45, to: 135 });
    expect(resolveRange(plan, { from: 1, to: 2 })).toEqual({ from: 30, to: 60 });
    expect(resolveRange(plan, {})).toEqual({ from: 0, to: 135 });
  });

  it("rejects unknown scenes and ranges outside the video", () => {
    expect(() => resolveRange(plan, { scene: "z" })).toThrow(/Available: a, b/);
    expect(() => resolveRange(plan, { to: 99 })).toThrow(/0 to 4\.50 seconds/);
    expect(() => resolveRange(plan, { scene: "a", from: 1 })).toThrow(/not both/);
  });

  it("cuts pieces that cover every frame once, without a tiny last one", () => {
    const pieces = splitRange({ from: 10, to: 1915 }, 900);
    expect(pieces).toEqual([{ from: 10, to: 963 }, { from: 963, to: 1915 }]);
    expect(splitRange({ from: 0, to: 5 }, 900)).toEqual([{ from: 0, to: 5 }]);
  });

  it("re-times scenes to a slice", () => {
    expect(segmentsIn(plan, { from: 50, to: 100 })).toEqual([
      { id: "a", from: 0, to: 10 },
      { id: "b", from: 0, to: 50 },
    ]);
  });
});

describe("defaultConcurrency", () => {
  it("is limited by memory, then by threads, and is never zero", () => {
    expect(defaultConcurrency(1.3 * GB, 16)).toBe(2);
    expect(defaultConcurrency(32 * GB, 16)).toBe(4);
    expect(defaultConcurrency(0.1 * GB, 8)).toBe(1);
  });
});

describe("projects", () => {
  let root = "";
  beforeEach(() => (root = mkdtempSync(path.join(os.tmpdir(), "motionstudio-"))));
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const create = (id: string) => createProject({ id, format: "reel", style: "cartoon" }, root);

  it("creates a project from every preset's starter, in the chosen format and style", () => {
    for (const preset of templates()) {
      const directory = createProject({ id: `from-${preset}`, format: "reel", style: "cinematic", preset }, root);
      expect(checkProjectFiles(directory)).toEqual([]);
      const video = readFileSync(path.join(directory, "video.ts"), "utf8");
      for (const part of [`id: "from-${preset}"`, 'format: "reel"', `preset: "${preset}"`, 'style: "cinematic"']) expect(video).toContain(part);
    }
    expect(() => createProject({ id: "x", format: "reel", preset: "horror" }, root)).toThrow(/Available: comedy/);
  });

  it("creates a clean project and refuses to overwrite it", () => {
    expect(checkProjectFiles(create("demo"))).toEqual([]);
    expect(() => create("demo")).toThrow(/already exists/);
    mkdirSync(path.join(root, "planned"));
    writeFileSync(path.join(root, "planned/STORYBOARD.md"), "# Plan");
    expect(checkProjectFiles(create("planned"))).toEqual([]);
    expect(readFileSync(path.join(root, "planned/STORYBOARD.md"), "utf8")).toBe("# Plan");
    expect(() => create("../escape")).toThrow(/kebab-case/);
  });

  it("finds missing assets and engine version changes", () => {
    const directory = create("demo");
    writeFileSync(path.join(directory, "scenes/Extra.tsx"), 'asset("logo.svg"); asset(name);');
    writeFileSync(path.join(directory, "project.json"), '{"engineVersion":"0.0.1"}');
    const found = checkProjectFiles(directory).map(({ level, message }) => `${level} ${message}`);
    expect(found).toHaveLength(3);
    expect(found[0]).toMatch(/^error .*public\/logo\.svg does not exist/);
    expect(found[1]).toMatch(/^warning .*cannot check asset\(name\)/);
    expect(found[2]).toMatch(/^warning Made with engine 0\.0\.1/);
  });
});
