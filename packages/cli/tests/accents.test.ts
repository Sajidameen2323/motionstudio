import { describe, expect, it } from "vitest";
import { pronounce } from "../src/voice/accents.ts";
import { kokoro } from "../src/voice/providers.ts";

describe("accents", () => {
  it("changes the sounds that carry each accent, and keeps punctuation", async () => {
    expect(await pronounce("It is broken, aye.", "scottish")).toMatch(/ɾ.*,.*\.$/);
    expect(await pronounce("The third day", "nigerian")).not.toMatch(/[θðɹ]|eɪ/);
    expect(await pronounce("The cup of water", "english-upper")).toContain("wˈɔːtɐ");
    expect(await pronounce("We think of the bread", "german")).toMatch(/^v.*s.*z.*t$/);
    expect(await pronounce("a nice day", "australian")).toMatch(/ɒɪ.*æɪ$/);
    expect(await pronounce("my pen", "southern")).toMatch(/aː.*ɪn$/);
    // "-ing" changes, the "ing" of "thing" does not.
    expect(await pronounce("running", "african-american")).toMatch(/ɪn$/);
    expect(await pronounce("thing", "african-american")).toMatch(/ɪŋ$/);
  });

  it("only uses sounds the voice model knows", async () => {
    const text = "Good morning! The girl heard about their third boat, a nice house, and thirty cups of pure water.";
    for (const accent of ["scottish", "english-upper", "nigerian", "african-american", "southern", "australian", "german"] as const) {
      expect(await pronounce(text, accent)).not.toMatch(/ʉ|[0-9]/);
    }
  });

  it("names the valid accents, and leaves voices without one unchanged", async () => {
    await expect(pronounce("Hi", "welsh" as never)).rejects.toThrow(/scottish/);
    expect(kokoro().settings({ kokoro: "af_heart" })).not.toHaveProperty("accent");
  });
});
