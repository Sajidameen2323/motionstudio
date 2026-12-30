import { describe, expect, it } from "vitest";
import { extendCharacter } from "../src/characters/design";
import { definePack } from "../src/packs/pack";
import { defineVideo } from "../src/timeline/plan";

const mo = extendCharacter("juno", { id: "mo", voice: { kokoro: "am_puck" } });
const base = { id: "tales", title: "Tales", style: "whiteboard" as const, characters: { mo } };

describe("definePack", () => {
  it("hands style and voices to a video, before those of a preset", () => {
    const pack = definePack({ ...base, narrator: { kokoro: "bf_emma" }, moves: { mo: { idea: (at) => [{ at, gesture: "point-up" }] } } });
    const { plan } = defineVideo({ id: "one", ...pack.video, preset: "comedy", scenes: [{ id: "a", seconds: 2, component: () => null }] });
    expect(plan.style).toBe("whiteboard");
    expect(plan.voices).toMatchObject({ mo: { kokoro: "am_puck" }, narrator: { kokoro: "bf_emma" } });
    expect(plan.music).not.toBeNull();
    expect(pack.moves.mo.idea(3)).toEqual([{ at: 3, gesture: "point-up" }]);
  });

  it("lays the voices of the pack over those of the designs", () => {
    const { video } = definePack({ ...base, voices: { mo: { elevenlabs: "x" }, narrator: { elevenlabs: "y" } } });
    expect(video.voices).toEqual({ mo: { kokoro: "am_puck", elevenlabs: "x" }, narrator: { elevenlabs: "y" } });
    expect(() => definePack({ ...base, voices: { bo: { elevenlabs: "x" } } })).toThrow(/a voice for "bo"/);
  });

  it("leaves the narrator to the preset if it has none", () => {
    const pack = definePack(base);
    expect(pack.video.voices).toEqual({ mo: { kokoro: "am_puck" } });
    expect(pack.moves).toEqual({});
  });

  it("refuses moves of nobody, empty moves and a character called narrator", () => {
    expect(() => definePack({ ...base, moves: { bo: { idea: () => [] } } })).toThrow(/"bo", who is not one of its characters: mo/);
    expect(() => definePack({ ...base, moves: { mo: { idea: () => [] } } })).toThrow(/no beats/);
    expect(() => definePack({ ...base, characters: { narrator: mo } })).toThrow(/another name/);
  });
});
