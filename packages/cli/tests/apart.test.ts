import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runApart } from "../src/apart.ts";

describe("runApart", () => {
  let folder = "";
  beforeEach(() => (folder = mkdtempSync(path.join(os.tmpdir(), "ms-apart-"))));
  afterEach(() => { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  const script = (body: string) => {
    const file = path.join(folder, "work.mjs");
    writeFileSync(file, `import { reportDone } from ${JSON.stringify(pathToFileURL(path.resolve(import.meta.dirname, "../src/apart.ts")).href)};\n${body}`);
    return file;
  };

  it("ends a process that would never end, and keeps its exit code", async () => {
    // The timer stands for a shutdown that hangs.
    expect(await runApart(script("setInterval(() => {}, 1000); await reportDone();"), [])).toBe(0);
    expect(await runApart(script("process.exitCode = Number(process.argv[2]); await reportDone();"), ["3"])).toBe(3);
  });
  it("passes on a crash", async () => {
    expect(await runApart(script("process.exit(7);"), [])).toBe(7);
  });
});
