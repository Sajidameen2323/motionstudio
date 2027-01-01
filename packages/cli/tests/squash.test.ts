import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { describePacks, findPack, packFindings } from "../src/packs.ts";
import { describeSquash, planSquash, squash } from "../src/squash.ts";

let root = "";
const places = () => ({ packs: path.join(root, "packs"), projects: path.join(root, "projects"), out: path.join(root, "out"), sheetOf: ({ version }: { version: number }) => path.join(root, "sheets", `v${version}`) });
beforeEach(() => { root = mkdtempSync(path.join(os.tmpdir(), "motionstudio-squash-")); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

const write = (file: string, text: string) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
/** One version with an `index.ts` and an `ink.ts`, saved unless it is a draft. */
const version = (n: number, { ink = "export const dark = 1;\n", index = "export const pack = 1;\n", saved = true, id = "tales" } = {}) => {
  const hash = createHash("sha256").update("index.ts").update(index).update("ink.ts").update(ink).digest("hex").slice(0, 16);
  write(`packs/${id}/v${n}/index.ts`, index);
  write(`packs/${id}/v${n}/ink.ts`, ink);
  write(`packs/${id}/v${n}/pack.json`, JSON.stringify({ id, title: "Tales", version: n, engineVersion: "1", ...(saved ? { approved: hash } : {}) }));
  write(`sheets/v${n}/sheet.json`, "{}");
};
const video = (name: string, n: number, scene = "") => {
  write(`projects/${name}/pack.ts`, `export * from "../../packs/tales/v${n}";\n`);
  if (scene) write(`projects/${name}/scene.tsx`, scene);
};
const kept = (plan: ReturnType<typeof planSquash>) => plan.keep.map(({ version: n }) => n);
const gone = (plan: ReturnType<typeof planSquash>) => plan.remove.map(({ version: n }) => n);

describe("squashing the versions of a pack", () => {
  it("keeps the newest saved one, a draft after it, and all that a pack or a kept version needs", () => {
    version(1);
    version(2);
    version(3);
    version(4);
    version(5);
    version(6, { index: 'export * from "../v3/index";\nexport const pack = 1;\n' });
    version(7, { saved: false });
    video("trial", 7); // Tries out the draft.
    version(1, { id: "woods", ink: 'export { dark } from "../../tales/v1/ink"; // packs/tales/v1/ink\n' });
    const plan = planSquash("tales", places());
    expect(kept(plan)).toEqual([1, 3, 6, 7]);
    expect(gone(plan)).toEqual([2, 4, 5]);
    expect(plan.move).toEqual([]);
    expect(describeSquash(plan).join("\n")).toMatch(/v3 stays: tales@6\n[^]*v6 stays: newest saved\n[^]*v7 stays: draft\n[^]*v5 goes/);
    expect(existsSync(path.join(root, "packs/tales/v5"))).toBe(true);
  });

  it("leaves finished videos as they are, and says how to bring their version back", () => {
    for (const n of [1, 2, 3]) version(n);
    // Its scenes draw with an older version than the one that pack.ts names.
    video("one", 2, 'import { dark } from "../../packs/tales/v1/ink";\n');
    video("sent", 2);
    write("out/one/one.mp4", "film");
    write("out/sent/sent.mp4.json", "{}"); // Delivered: only the record is left.
    const plan = planSquash("tales", places());
    expect([plan.history, plan.move, plan.stuck]).toEqual([[{ project: "one", from: [1, 2] }, { project: "sent", from: [2] }], [], []]);
    expect(describeSquash(plan).join("\n")).toMatch(/Finished videos, not touched: one, sent/);
    const aside = squash(planSquash("tales", places()), places());
    expect(existsSync(path.join(aside, "v1/index.ts")) && existsSync(path.join(aside, "v1-sheet/sheet.json"))).toBe(true);
    expect(existsSync(path.join(aside, "videos"))).toBe(false);
    expect(packFindings(path.join(root, "projects/one"), places().packs)).toMatchObject([{ level: "error", message: expect.stringMatching(/put aside by squash[^]*move .*v2 back/) as string }]);
    expect(existsSync(path.join(root, "packs/tales/v1")) || existsSync(path.join(root, "sheets/v1"))).toBe(false);
    expect(findPack("tales", places().packs).version).toBe(3);
    expect(describePacks(places().packs, places().projects).join("\n")).toMatch(/\(tales\), v3 saved\n/);
    expect(read("projects/one/pack.ts")).toContain("tales/v2");
    expect(gone(planSquash("tales", places()))).toEqual([]);
    expect(describeSquash(planSquash("tales", places())).join("\n")).toContain("Nothing to squash");
  });

  it("moves unfinished videos to the newest version, keeps their files, and leaves those that would break", () => {
    version(1, { ink: "export const dark = 1;\nexport const old = 1;\n" });
    version(2);
    version(3);
    video("fits", 1, 'import { dark, type Shade as S } from "../../packs/tales/v2/ink";\n'.replace(", type Shade as S", ""));
    // A preview does not make a video finished.
    write("out/fits/fits-preview.mp4", "film");
    video("breaks", 1, 'import { dark, old } from "../../packs/tales/v1/ink";\n');
    write("projects/other/pack.ts", 'export * from "../../packs/tales-two/v1";\n');
    const plan = planSquash("tales", places());
    expect(plan.move).toMatchObject([{ project: "fits", from: [1, 2] }]);
    expect(plan.stuck).toEqual([{ project: "breaks", why: "ink of v3 has no old" }]);
    expect(gone(plan)).toEqual([2]);
    const aside = squash(plan, places());
    expect(read("projects/fits/pack.ts") + read("projects/fits/scene.tsx")).toBe('export * from "../../packs/tales/v3";\nimport { dark } from "../../packs/tales/v3/ink";\n');
    expect(readFileSync(path.join(aside, "videos/fits/pack.ts"), "utf8")).toContain("tales/v1");
    expect(read("projects/breaks/pack.ts")).toContain("tales/v1");
    expect(read("projects/other/pack.ts")).toContain("tales-two/v1");
  });

  it("keeps a version that was changed after it was saved, and needs a saved one", () => {
    version(1);
    version(2);
    write("packs/tales/v1/ink.ts", "export const dark = 2;\n");
    expect(gone(planSquash("tales", places()))).toEqual([]);
    expect(() => planSquash("tales@1", places())).toThrow(/without a version/);
    version(1, { id: "new", saved: false });
    expect(() => planSquash("new", places())).toThrow(/Save one first/);
  });
});
