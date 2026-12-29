import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formats } from "../../engine/src/timeline/formats.ts";
import { createProject } from "../src/create.ts";
import { paceOf, samplesOf, spokenTime, tabsToTry, timeLeft, toldSeconds } from "../src/estimate.ts";
import { ROOT } from "../src/paths.ts";
import { allowTool, deliveryFindings, describeOptions, DESTINATIONS, QUALITIES, readSettings, requireTool } from "../src/settings.ts";

let root = "";
beforeEach(() => (root = mkdtempSync(path.join(os.tmpdir(), "motionstudio-settings-"))));
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("destination and quality", () => {
  it("gives the project the shape of its destination, and remembers the choice", () => {
    const directory = createProject({ id: "short", destination: "youtube-shorts", quality: "4k" }, root);
    expect(readFileSync(path.join(directory, "video.ts"), "utf8")).toContain('format: "reel"');
    expect(readSettings(directory)).toEqual({ destination: "youtube-shorts", quality: "4k" });
  });

  it("still takes a format alone, and landscape without any choice", () => {
    expect(readFileSync(path.join(createProject({ id: "a", format: "square" }, root), "video.ts"), "utf8")).toContain('format: "square"');
    const plain = createProject({ id: "b" }, root);
    expect(readFileSync(path.join(plain, "video.ts"), "utf8")).toContain('format: "landscape"');
    expect(readSettings(plain)).toEqual({});
  });

  it("refuses unknown and contradicting choices, and writes nothing", () => {
    expect(() => createProject({ id: "x", destination: "vimeo" }, root)).toThrow(/Available: youtube/);
    expect(() => createProject({ id: "x", quality: "8k" }, root)).toThrow(/Available: 720p/);
    expect(() => createProject({ id: "x", destination: "tiktok", format: "square" }, root)).toThrow(/is reel, not square/);
    expect(() => readFileSync(path.join(root, "x/project.json"))).toThrow();
  });

  it("agrees with the engine about sizes, which stay whole and even in each quality", () => {
    for (const { format } of Object.values(DESTINATIONS)) {
      const { width, height } = formats[format];
      expect(deliveryFindings({ width, height }, { destination: format === "reel" ? "tiktok" : format === "square" ? "feed-post" : "youtube" })).toEqual([]);
      for (const { scale } of Object.values(QUALITIES)) for (const side of [width, height]) expect((side * scale) % 2).toBeCloseTo(0);
      expect(describeOptions()).toContain(`${width}x${height}`);
    }
    expect(deliveryFindings({ width: 1920, height: 1080 }, { destination: "tiktok" })[0]?.message).toContain('format: "reel"');
  });

  it("offers in the skill exactly what the command knows", () => {
    const skill = readFileSync(path.join(ROOT, "skills/motion-studio/SKILL.md"), "utf8");
    expect([...skill.matchAll(/^\| [^|]+ \| `([a-z-]+)` \| \d+:\d+ \|/gm)].map(([, name]) => name)).toEqual(Object.keys(DESTINATIONS));
    expect([...skill.matchAll(/^\| `(\d+[pk])` \|/gm)].map(([, name]) => name)).toEqual(Object.keys(QUALITIES));
  });
});

describe("permission for Blender", () => {
  it("is asked for each video, and keeps what else is in project.json", () => {
    const directory = createProject({ id: "demo", destination: "tiktok" }, root);
    expect(() => requireTool(directory, "blender")).toThrow(/Ask them first/);
    allowTool(directory, "blender", true);
    expect(() => requireTool(directory, "blender")).not.toThrow();
    allowTool(directory, "blender", false);
    expect(() => requireTool(directory, "blender")).toThrow(/does not want Blender/);
    expect(JSON.parse(readFileSync(path.join(directory, "project.json"), "utf8"))).toMatchObject({ id: "demo", destination: "tiktok" });
  });

  it("counts as given where Blender was used before, unless the user takes it back", () => {
    const directory = createProject({ id: "older" }, root);
    mkdirSync(path.join(directory, "blender"));
    writeFileSync(path.join(directory, "blender/made.json"), "{}");
    expect(() => requireTool(directory, "blender")).not.toThrow();
    allowTool(directory, "blender", false);
    expect(() => requireTool(directory, "blender")).toThrow(/does not want/);
  });
});

describe("permission for other tools", () => {
  it("is given for one at a time", () => {
    const directory = createProject({ id: "painted" }, root);
    allowTool(directory, "comfyui", true);
    expect(() => requireTool(directory, "comfyui")).not.toThrow();
    expect(() => requireTool(directory, "rembg")).toThrow("art painted --allow rembg");
    expect(() => requireTool(directory, "blender")).toThrow("blender painted --allow");
  });
});

describe("the time a user was told", () => {
  const range = { from: 0, to: 900 };
  const told = { at: 1_000_000, ...range, ways: [{ scale: 1, concurrency: 6, seconds: 200 }, { scale: 1, concurrency: 12, seconds: 120 }, { scale: 0.67, concurrency: 6, seconds: 90 }] };
  const ask = (way: Partial<Parameters<typeof toldSeconds>[1]>, now = told.at) => toldSeconds(told, { range, scale: 1, concurrency: undefined, ...way }, now);

  it("counts for the ways that were offered, and for nothing else", () => {
    expect(ask({})).toBe(200);
    expect(ask({ concurrency: 12 })).toBe(120);
    expect(ask({ scale: 0.67 })).toBe(90);
    expect(ask({ scale: 2 })).toBeNull();
    expect(ask({ range: { from: 0, to: 901 } })).toBeNull();
    expect(ask({}, told.at + 25 * 3600 * 1000)).toBeNull();
    expect(toldSeconds(null, { range, scale: 1, concurrency: undefined })).toBeNull();
  });

  it("says how much is left while it goes on", () => {
    expect(timeLeft(0.5, 300)).toBe(", about 4 to 7 minutes left");
    expect(timeLeft(1, 300)).toBe("");
  });
});

describe("estimates", () => {
  it("separates opening the tabs from drawing", () => {
    const pace = paceOf([{ frames: 1, seconds: 3 }, { frames: 2, seconds: 3.1 }, { frames: 6, seconds: 5.1 }], 2);
    expect(pace.perFrame).toBeCloseTo(0.5);
    expect(pace.startup).toBeCloseTo(2.1);
    expect(paceOf([], 2)).toEqual({ startup: 0, perFrame: 0 });
  });

  it("spreads samples inside the range, and takes a short range whole", () => {
    expect(samplesOf({ from: 100, to: 500 }, 4, 10)).toEqual([{ from: 145, to: 155 }, { from: 245, to: 255 }, { from: 345, to: 355 }, { from: 445, to: 455 }]);
    expect(samplesOf({ from: 0, to: 30 }, 4, 10)).toEqual([{ from: 0, to: 30 }]);
  });

  it("tries more tabs only as far as memory and threads allow", () => {
    expect(tabsToTry(3, 0.6, 21, 12)).toEqual([3, 6, 11]);
    expect(tabsToTry(3, 0.6, 2.5, 12)).toEqual([3, 4]);
    expect(tabsToTry(1, 0.6, 0.3, 8)).toEqual([1]);
  });

  it("says a range in words", () => {
    expect(spokenTime(20)).toBe("about 15 to 30 seconds");
    expect(spokenTime(300)).toBe("about 4 to 7 minutes");
    expect(spokenTime(7200)).toBe("about 1.6 to 2.6 hours");
  });
});
