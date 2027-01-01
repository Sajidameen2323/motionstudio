import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readSheet, writeSheet } from "../src/packs.ts";
import { findPart, groupsOf } from "../src/sheet.ts";

let root = "";
beforeEach(() => { root = mkdtempSync(path.join(os.tmpdir(), "motionstudio-sheet-")); });
afterEach(() => rmSync(root, { recursive: true, force: true }));
const sheet = (name: string, mark: string) => {
  const folder = path.join(root, name);
  mkdirSync(path.join(folder, "clips"), { recursive: true });
  for (const file of ["cast.png", "clips/cast.mp4"]) writeFileSync(path.join(folder, file), name);
  writeSheet(folder, { hash: name, parts: [{ id: "cast", mark, picture: "cast.png", clip: "clips/cast.mp4", sound: null }] });
  return folder;
};

describe("the sheet of a pack", () => {
  it("takes a part from the first sheet on which it looked the same, if all its files are still there", () => {
    const folders = [sheet("v3", "new"), sheet("v2", "old"), sheet("v1", "old")];
    expect(findPart(folders, "cast", "old")?.folder).toBe(folders[1]);
    expect(findPart(folders, "hero", "old")).toBeNull();
    expect(findPart(folders, "cast", "other")).toBeNull();
    rmSync(path.join(root, "v2/clips/cast.mp4"));
    expect(findPart(folders, "cast", "old")?.folder).toBe(folders[2]);
  });

  it("uses nothing of a sheet without parts, of a damaged one, or of none", () => {
    const old = path.join(root, "v1");
    mkdirSync(old);
    writeFileSync(path.join(old, "sheet.json"), '{"hash":"a"}');
    expect(readSheet(old)).toEqual({ hash: "a" });
    expect(findPart([old, path.join(root, "v9")], "cast", "old")).toBeNull();
    writeFileSync(path.join(old, "sheet.json"), '{"hash":');
    expect(readSheet(old)).toBeNull();
  });

  it("renders neighbours together, up to a length, and never across a gap", () => {
    const parts = [[0, 60], [60, 120], [180, 240], [240, 400], [400, 420], [420, 900]].map(([from = 0, to = 0]) => ({ from, to }));
    expect(groupsOf(parts, 200).map((group) => group.map(({ from }) => from))).toEqual([[0, 60], [180], [240, 400], [420]]);
  });
});
