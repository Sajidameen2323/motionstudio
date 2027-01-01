import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { decodeAudio, probe } from "../src/media.ts";
import { ROOT } from "../src/paths.ts";
import { drawSheet } from "../src/sheet.ts";

const directory = path.join(ROOT, "out/tests/sheet");
const project = path.join(directory, "project");
const frameAt = (file: string, frame: number) =>
  execFileSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `select=eq(n\\,${frame}),scale=96:54`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);

/** A pack of three pictures. The second one also makes a sound, after half a second. */
const write = (colours: readonly [string, string, string]) => writeFileSync(path.join(project, "index.ts"), `import { createElement as h } from "react";
import { createRoot, definePack, extendStyle, Sound, Stage } from "@motionstudio/engine";
import { registerRoot } from "remotion";
import { sheetOf } from ${JSON.stringify(path.relative(project, path.join(ROOT, "packages/cli/pack/sheet")).replaceAll("\\", "/"))};
const filled = (fill: string, sound = false) => () => h(Stage, null, h("rect", { width: 1920, height: 1080, fill }), sound ? h(Sound, { name: "chime", at: 0.5 }) : null);
const pack = definePack({ id: "test", title: "Test", style: extendStyle("cartoon", {}), characters: {}, moves: {}, voices: {}, pictures: {
  a: { component: filled("${colours[0]}"), seconds: 1 }, b: { component: filled("${colours[1]}", true), seconds: 1 }, c: { component: filled("${colours[2]}"), seconds: 1 },
} });
registerRoot(createRoot(sheetOf(pack)));
`);

it("draws only the parts of a pack that look different, and joins them with the earlier ones at the right place", async () => {
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(path.join(project, "public"), { recursive: true });
  const [v1, v2] = [path.join(directory, "v1"), path.join(directory, "v2")];
  const draw = (folder: string, hash: string, others: string[] = []) => drawSheet({ folder, others, hash, makeProject: (use) => use(project) }, () => undefined);
  const names = (files: readonly string[]) => files.map((file) => path.basename(file));

  write(["#ff0000", "#00ff00", "#0000ff"]);
  expect(names((await draw(v1, "one")).drawn)).toEqual(["picture-a.png", "picture-b.png", "picture-c.png"]);
  const made = statSync(path.join(v1, "sheet.mp4")).mtimeMs;
  expect(await draw(v1, "one")).toMatchObject({ drawn: [], reused: 3 });
  expect(statSync(path.join(v1, "sheet.mp4")).mtimeMs).toBe(made);

  write(["#ff0000", "#00ff00", "#ffff00"]);
  const second = await draw(v2, "two", [v1]);
  expect(names(second.drawn)).toEqual(["picture-c.png"]);
  expect(second.reused).toBe(2);
  const film = path.join(v2, "sheet.mp4");
  expect(await probe(film)).toMatchObject({ frames: 90, width: 960, height: 540, hasAudio: true });
  // The last frame of a part and the first of the next: nothing is lost or shifted where they are joined.
  for (const [frame, colour] of [[0, [1, 0, 0]], [29, [1, 0, 0]], [30, [0, 1, 0]], [59, [0, 1, 0]], [60, [1, 1, 0]], [89, [1, 1, 0]]] as const) {
    const at = (27 * 96 + 48) * 3;
    expect([...frameAt(film, frame).subarray(at, at + 3)].map((value) => (value > 128 ? 1 : 0)), `frame ${frame}`).toEqual(colour);
  }
  const begins = (await decodeAudio(film, 16_000)).findIndex((value) => Math.abs(value) > 0.01) / 16_000;
  expect(begins).toBeGreaterThan(1.45);
  expect(begins).toBeLessThan(1.6);

  // Other files and the same pictures: nothing is drawn, and the sheet counts for the new state.
  appendFileSync(path.join(project, "index.ts"), "// A note.\n");
  expect(await draw(v2, "three", [v1])).toMatchObject({ drawn: [], reused: 3 });
  expect(JSON.parse(readFileSync(path.join(v2, "sheet.json"), "utf8"))).toMatchObject({ hash: "three" });
});
