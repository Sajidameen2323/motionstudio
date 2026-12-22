import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, it } from "vitest";
import { trimCache } from "../src/renderer.ts";

const folder = mkdtempSync(path.join(tmpdir(), "motionstudio-cache-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

it("deletes the oldest caches and keeps the newest that fit", () => {
  for (const [name, second] of [["old", 100], ["middle", 200], ["new", 300]] as const) {
    const cache = path.join(folder, "production", name);
    mkdirSync(cache, { recursive: true });
    writeFileSync(path.join(cache, "0.pack"), "x".repeat(40));
    utimesSync(path.join(cache, "0.pack"), second, second);
  }
  trimCache(folder, 100);
  expect(["old", "middle", "new"].map((name) => existsSync(path.join(folder, "production", name)))).toEqual([false, true, true]);
  trimCache(path.join(folder, "missing"), 1);
});
