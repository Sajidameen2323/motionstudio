import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ENGINE } from "../src/paths.ts";
import { checkProjectFiles } from "../src/validate.ts";

const library = readFileSync(path.join(ENGINE, "src/audio/library.ts"), "utf8");
const files = new Map([...library.matchAll(/import (\w+) from "\.\.\/\.\.\/(sounds\/[^"]+)"/g)].map(([, name = "", file = ""]) => [name, path.join(ENGINE, file)]));

describe("built-in effects", () => {
  it("are as long as the library says, and match the picture inside their length", () => {
    const takes = [...library.matchAll(/\[(\w+), ([\d.]+), ([\d.]+)\]/g)];
    expect(takes.length).toBeGreaterThan(50);
    for (const [, name = "", lead, seconds] of takes) {
      const file = files.get(name) ?? "";
      expect(existsSync(file), name).toBe(true);
      // 16 bits, one channel, 44100 times a second, after a header of 44 bytes.
      expect(Math.abs((statSync(file).size - 44) / 88_200 - Number(seconds)), name).toBeLessThan(0.011);
      expect(Number(lead), name).toBeLessThan(Number(seconds));
    }
  });
});

describe("a video that lives on general effects", () => {
  const warned = (scene: string) => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "motionstudio-test-"));
    try {
      mkdirSync(path.join(directory, "scenes"));
      writeFileSync(path.join(directory, "scenes/One.tsx"), scene);
      return checkProjectFiles(directory).some(({ message }) => message.includes("fit anything"));
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  };
  const play = (...names: string[]) => names.map((name) => `<Sound at={1}\n name="${name}" volume={0.4} />`).join("\n");

  it("gets a warning, and one with real things does not", () => {
    expect(warned(play("whoosh", "pop", "pop", "thud", "page"))).toBe(true);
    expect(warned(play("whoosh", "pop", "page", "drop", "message", "thud", "tap", "card", "chime"))).toBe(false);
    expect(warned(play("thud"))).toBe(false);
  });
});
