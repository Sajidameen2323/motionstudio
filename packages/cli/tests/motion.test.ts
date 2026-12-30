import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { marksOf, motionFindings, readMotion } from "../src/motion.ts";

const good = { seconds: 1, way: -1 as const, missing: 0, frames: 60, crossed: 0, hidden: 0, busy: "left" as const, steep: 30, tall: 300 };
let folder = "";
beforeEach(() => { folder = mkdtempSync(path.join(tmpdir(), "ms-motion-")); });
afterEach(() => { vi.unstubAllEnvs(); rmSync(folder, { recursive: true, force: true }); });

describe("reading a clip", () => {
  it("says nothing about a good reading, and what to look at in others", () => {
    expect(motionFindings(good)).toEqual([]);
    expect(motionFindings({ ...good, missing: 20 }).join()).toContain("20 of 60");
    expect(motionFindings({ ...good, crossed: 3 }).join()).toContain("mixed up");
    expect(motionFindings({ ...good, hidden: 0.4 }).join()).toContain("40%");
    expect(motionFindings({ ...good, steep: 90 }).join()).toContain("`spin`");
    expect(motionFindings({ ...good, tall: 60 }).join()).toContain("60 pixels");
  });
  it("takes marks for an arm that is not seen, and says what is wrong with them", () => {
    const file = path.join(folder, "arm.json");
    expect(() => marksOf(file)).toThrow("does not exist");
    const from = (value: unknown) => { writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value)); return () => marksOf(file); };
    const mark = (at: number) => ({ at, elbow: [410, 300], wrist: [380, 210] });
    expect(from({ right: [mark(0), mark(1.2)] })()).toEqual({ right: [mark(0), mark(1.2)] });
    expect(from("{")).toThrow("not valid JSON");
    expect(from({})).toThrow("no arm");
    expect(from({ middle: [mark(0), mark(1)] })).toThrow("middle");
    expect(from({ left: [mark(0)] })).toThrow("two marks");
    expect(from({ left: [mark(1), mark(1)] })).toThrow("go up");
    expect(from({ left: [mark(0), null] })).toThrow("elbow and a wrist");
    expect(from({ left: [mark(0), { at: 1, elbow: [1, 2] }] })).toThrow("elbow and a wrist");
  });
  it("checks what it is asked for before it starts", () => {
    const clip = path.join(folder, "clip.mp4");
    const ask = { clip, name: "kick", from: 0, swap: false };
    expect(() => readMotion(folder, { ...ask, name: "My Kick" })).toThrow("lower-case");
    expect(() => readMotion(folder, ask)).toThrow("does not exist");
    writeFileSync(clip, "");
    expect(() => readMotion(folder, { ...ask, facing: "up" })).toThrow("--facing");
    expect(() => readMotion(folder, { ...ask, who: 0 })).toThrow("--who");
    vi.stubEnv("MEDIAPIPE_PYTHON", path.join(folder, "nothing.exe"));
    expect(() => readMotion(folder, ask)).toThrow("MEDIAPIPE_PYTHON");
  });
});
