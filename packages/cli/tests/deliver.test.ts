import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callerFolder, deliver } from "../src/deliver.ts";

describe("where a finished video goes", () => {
  let folder = "";
  beforeEach(() => (folder = mkdtempSync(path.join(os.tmpdir(), "ms-deliver-"))));
  afterEach(() => { rmSync(folder, { recursive: true, force: true }); });

  it("is the folder the user called from, unless that is MotionStudio's own", () => {
    const [own, videos, similar] = ["studio", "Videos", "studio-films"].map((name) => path.join(folder, name)) as [string, string, string];
    for (const one of [path.join(own, "projects"), videos, similar]) mkdirSync(one, { recursive: true });
    expect(callerFolder(videos, [own])).toBe(videos);
    expect(callerFolder(similar, [own])).toBe(similar);
    expect(callerFolder(own, [own])).toBeNull();
    expect(callerFolder(path.join(own, "projects"), [own])).toBeNull();
    expect(callerFolder(path.join(folder, "gone"), [own])).toBeNull();
    expect(callerFolder("", [own])).toBeNull();
  });
  it("moves the video and never replaces an older one", () => {
    const file = path.join(folder, "tale.mp4");
    writeFileSync(file, "one");
    const first = deliver(file, "tale", path.join(folder, "Videos"));
    writeFileSync(file, "two");
    const second = deliver(file, "tale", path.join(folder, "Videos"));
    expect(path.basename(first)).toBe("tale.mp4");
    expect(path.basename(second)).toBe("tale-v2.mp4");
    expect([readFileSync(first, "utf8"), readFileSync(second, "utf8"), existsSync(file)]).toEqual(["one", "two", false]);
  });
});
