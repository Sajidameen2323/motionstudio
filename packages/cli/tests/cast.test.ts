import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { characters, type CharacterDesign } from "../../engine/src/characters/design.ts";
import { castDesigns, jobOf } from "../src/cast.ts";
import { chooseProvider } from "../src/voice/providers.ts";

const NAMES = ["adaeze", "dave", "dave-cap", "dave-casual", "isla", "marcus", "percival"];
let cast: CharacterDesign[] = [];

beforeAll(async () => {
  cast = (await castDesigns()).filter(({ id }) => NAMES.includes(id));
}, 60_000);

describe("the cast", () => {
  it("has a model for every character, with the parts that move", () => {
    expect(cast.map(({ id }) => id).toSorted()).toEqual(NAMES);
    for (const { id, model } of cast) {
      const file = fileURLToPath(model?.src ?? "");
      expect(existsSync(file), id).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.toString("latin1", 0, 4)).toBe("glTF");
      const { nodes } = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))) as { nodes: { name: string }[] };
      const parts = nodes.map(({ name }) => name);
      for (const part of ["head_skull", "eye_white", "brow", "arm_skin", "hand_relaxed", "hand_hold_front"]) expect(parts, `${id} ${part}`).toContain(part);
    }
  });

  it("speaks with an ElevenLabs voice of its own as soon as there is a key", () => {
    const provider = chooseProvider(undefined, "test-key");
    const people = [...cast.filter(({ id }) => !id.startsWith("dave-")), ...Object.values(characters)];
    const voices = people.map(({ voice }) => provider.settings(voice ?? {}).voice);
    expect(provider.name).toBe("elevenlabs");
    for (const [i, { id, voice }] of people.entries()) {
      expect(voice?.elevenlabs, id).toMatch(/^[A-Za-z0-9]{20}$/);
      expect(voices[i], id).toBe(voice?.elevenlabs);
    }
    expect(new Set(voices).size).toBe(people.length);
  });
});

describe("jobOf", () => {
  it("names the sculpted hair, and refuses hair that is only drawn", () => {
    const dave = cast.find(({ id }) => id === "dave");
    if (!dave) throw new Error("dave is missing");
    expect(jobOf(dave, "dave.glb")).toMatchObject({ file: "dave.glb", design: { id: "dave", hair: "swept" }, extras: { iris: "#5B3419" } });
    expect(() => jobOf({ ...dave, model: { src: "x.glb" } }, "x.glb")).toThrow("hair of its own drawing");
    expect(jobOf(characters.juno, "juno.glb").design.hair).toBe("quiff");
    expect(() => jobOf(characters.arun, "arun.glb")).toThrow(/only drawn/);
  });
});
