import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { characters, extendCharacter, performanceAt, seatHeight, type CharacterChanges, type CharacterDesign } from "../src/index";
import { jointsOf } from "../src/characters/anchors";
import { viewOf } from "../src/characters/natural/views";
import { Rig } from "../src/characters/rig";

const draw = (design: CharacterDesign, facing = 0, extra = {}) => {
  const pose = performanceAt(1, { acting: [{ at: 0, facing, ...extra }], design });
  return renderToStaticMarkup(createElement("svg", null, createElement(Rig, { design, pose, hair: 2, press: 0, outline: 10, id: "a", holding: {} })));
};

describe("natural build", () => {
  it.each([-2, -1.6, -1, -0.45, 0, 0.45, 1, 1.6, 2])("draws all hair, clothes, hats and shoes from the side %d, with sound numbers", (facing) => {
    const hair = ["quiff", "short", "bob", "curls", "bun", "tufts", "waves", "parted", "fade", "puff", "locs", "none", "braid", "topknot", "long"] as const;
    const outfits: CharacterChanges["outfit"][] = [
      ...(["plain", "stripe", "buttons", "tie", "apron", "camo", "hoodie", "suit", "print", "varsity", "shawl", "kurta", "coat"] as const).map((pattern) => ({ pattern })),
      { pattern: "sari", bottom: "gown", shoes: "barefoot", flowers: true, chain: true }, { pattern: "kurta", drape: "stole", sash: "belt", hat: "crown", brocade: true, sleeves: "long", bottom: "dhoti" },
      { pattern: "coat", drape: "across", sash: "cloth", straps: true, bag: true, hat: "turban", plume: true, shoes: "juttis", chain: "beads" }, { hat: "cap", bottom: "skirt", shoes: "high-tops" }, { bottom: "cropped", shoes: "sandals", bangles: true },
    ];
    const facial = ["none", "moustache", "beard", "boxed", "goatee"] as const;
    for (let i = 0; i < Math.max(hair.length, outfits.length); i++) {
      const design = extendCharacter(i % 2 ? "mira" : "arun", { hair: hair[i % hair.length] ?? "none", outfit: outfits[i % outfits.length] ?? {}, face: { facialHair: facial[i % 5] ?? "none", mark: "ash", wrinkles: i % 3 === 0 } });
      const svg = draw(design, facing);
      expect(svg, String(i)).not.toMatch(/NaN|undefined|Infinity/);
      if (facing === 0.45) expect(svg).toBe(draw(design, facing));
    }
  });

  it("shows a cloth on the shoulder from the side where it hangs, and not through the body", () => {
    const design = extendCharacter("arun", { outfit: { pattern: "kurta", drape: "stole" } });
    expect(draw(design, -0.85)).toContain("a-tail");
    expect(draw(design, 0.85)).not.toContain("a-tail");
  });

  it("shows no face from behind, and turns round without wrong numbers", () => {
    const design = extendCharacter("arun", { outfit: { pattern: "kurta", straps: true, bag: true } });
    expect(draw(design, 2)).not.toBe(draw(design, 0));
    for (let facing = -2; facing <= 2; facing += 0.1) expect(draw(design, facing), String(facing)).not.toMatch(/NaN|undefined|Infinity/);
    expect(performanceAt(3, { acting: [{ at: 0, facing: "back" }], design }).facing).toBeCloseTo(2);
    expect(performanceAt(3, { acting: [{ at: 0, facing: "left" }, { at: 1, facing: "back" }], design }).facing).toBeCloseTo(-2);
  });

  it("sits down with the hips at the height of the seat, from every side", () => {
    for (const design of [characters.arun, characters.mira]) {
      const chin = (sit: boolean) => jointsOf(performanceAt(3, { acting: [{ at: 0, sit }], design }), design).place("chin", 1).y;
      const [up, down] = [chin(false), chin(true)];
      expect(down, "lower than standing").toBeGreaterThan(up + 50);
      expect(seatHeight(design)).toBeGreaterThan(80);
      for (const facing of [-2, -1, -0.45, 0, 0.45, 1, 2]) expect(draw(design, facing, { sit: true })).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it("says that the classic build can neither sit nor be seen from behind", () => {
    const design = characters.juno;
    expect(() => performanceAt(1, { acting: [{ at: 0, facing: "back" }], design })).toThrow(/natural/);
    expect(() => performanceAt(1, { acting: [{ at: 0, sit: true }], design })).toThrow(/natural/);
  });

  it("turns the face without a jump between its three views", () => {
    let last = viewOf(0).number(0, 50, 100);
    for (let degrees = 1; degrees <= 90; degrees++) {
      const now = viewOf((degrees * Math.PI) / 180).number(0, 50, 100);
      expect(Math.abs(now - last)).toBeLessThan(1.5);
      last = now;
    }
  });

  it("has the proportions of a drawn person, not of a mascot", () => {
    for (const design of [characters.arun, characters.mira]) {
      const pose = performanceAt(1, { acting: [{ at: 0 }], design });
      const { body, place } = jointsOf(pose, design);
      const face = place("chin", 1).y - body.crown;
      expect(-body.crown / face).toBeGreaterThan(4);
      expect(-body.crown / face).toBeLessThan(5.6);
    }
  });
});
