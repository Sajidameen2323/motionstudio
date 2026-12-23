import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, it } from "vitest";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { checkBlenderFiles } from "../src/blender.ts";

const directory = mkdtempSync(path.join(tmpdir(), "motionstudio-blender-"));
afterAll(() => rmSync(directory, { recursive: true, force: true }));

const plan = { width: 1080, height: 1920, fps: 30, scenes: [{ id: "drop", durationInFrames: 60, narration: [] }] } as unknown as VideoPlan;
const record = (entry: object) => {
  for (const folder of ["blender", "public/blender"]) mkdirSync(path.join(directory, folder), { recursive: true });
  writeFileSync(path.join(directory, "public/blender/drop.webm"), "");
  writeFileSync(path.join(directory, "blender/made.json"), JSON.stringify({ "blender/drop.webm": { script: "shots", draft: false, scenes: {}, ...entry } }));
};
const messages = () => checkBlenderFiles(plan, directory).map(({ message }) => message);

it("has nothing to say about a project without Blender files", () => {
  expect(messages()).toEqual([]);
});

it("names a draft, and shots that no longer fit, with the command that helps", () => {
  record({ draft: true });
  expect(messages()).toEqual([expect.stringMatching(/only a draft.*blender motionstudio-blender-\S+ shots$/)]);
  record({ scenes: { drop: "older" } });
  expect(messages()).toEqual([expect.stringContaining("scene drop changed")]);
  record({ format: "older" });
  expect(messages()).toEqual([expect.stringContaining("another size or frame rate")]);
  record({});
  expect(messages()).toEqual([]);
});

it("forgets files that were deleted", () => {
  record({ draft: true });
  rmSync(path.join(directory, "public/blender/drop.webm"));
  expect(messages()).toEqual([]);
});
