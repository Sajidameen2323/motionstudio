import { describe, expect, it } from "vitest";
import { bakePhysics, type PhysicsBody } from "../src/index";
import { particleAt, particles } from "../src/effects/particles";

const floor: PhysicsBody = { id: "floor", shape: { box: [2000, 100] }, x: 500, y: 1050, fixed: true };
const ball: PhysicsBody = { id: "ball", shape: { circle: 50 }, x: 500, y: 100, bounce: 0.6 };

describe("bakePhysics", () => {
  it("falls as gravity says, bounces lower, and comes to rest on the floor", () => {
    const world = bakePhysics({ seconds: 5, bodies: [floor, ball] });
    expect(world.stateAt("ball", 0.4).y).toBeCloseTo(100 + (2600 * 0.4 ** 2) / 2, -1);
    const landing = world.impacts()[0];
    expect(landing?.bodies).toContain("ball");
    expect(landing?.at).toBeCloseTo(Math.sqrt((2 * 850) / 2600), 1);
    expect(landing?.speed).toBeGreaterThan(1900);
    const after = Array.from({ length: 60 }, (_, i) => world.stateAt("ball", (landing?.at ?? 0) + 0.05 + i / 60).y);
    expect(Math.min(...after)).toBeGreaterThan(400);
    expect(world.stateAt("ball", 5).y).toBeCloseTo(950, -0.5);
  });

  it("gives the same result in any order, and from a second bake", () => {
    const setup = { seconds: 3, bodies: [floor, { ...ball, vx: 333, spin: 90 }, { ...ball, id: "other", x: 560, y: -100 }] };
    const [a, b] = [bakePhysics(setup), bakePhysics(setup)];
    const late = a.stateAt("ball", 2.5);
    a.stateAt("ball", 0.2);
    expect(a.stateAt("ball", 2.5)).toEqual(late);
    expect(b.stateAt("ball", 2.5)).toEqual(late);
  });

  it("holds a stack still", () => {
    const boxes = [0, 1, 2, 3].map((i): PhysicsBody => ({ id: `box-${i}`, shape: { box: [100, 100] }, x: 500, y: 950 - i * 100 }));
    const world = bakePhysics({ seconds: 4, bodies: [floor, ...boxes] });
    const top = world.stateAt("box-3", 4);
    expect(Math.abs(top.x - 500)).toBeLessThan(2);
    expect(Math.abs(top.y - 650)).toBeLessThan(4);
    expect(Math.abs(top.angle)).toBeLessThan(0.5);
  });

  it("waits until a body is let go, and keeps a pin together", () => {
    const world = bakePhysics({
      seconds: 3, bodies: [{ ...ball, at: 1 }, { id: "rod", shape: { box: [200, 10] }, x: 900, y: 300 }], pins: [{ body: "rod", x: 800, y: 300 }],
    });
    expect(world.stateAt("ball", 0.99).y).toBeCloseTo(100, 0);
    expect(world.stateAt("ball", 1.5).y).toBeGreaterThan(300);
    const { x, y } = world.stateAt("rod", 1.3);
    expect(Math.hypot(x - 800, y - 300)).toBeCloseTo(100, 0);
  });

  it("explains mistakes", () => {
    expect(() => bakePhysics({ seconds: 1, bodies: [ball, ball] })).toThrow('Two physics bodies are called "ball"');
    expect(() => bakePhysics({ seconds: 1, bodies: [ball], pins: [{ body: "bell", x: 0, y: 0 }] })).toThrow("Bodies: ball");
    expect(() => bakePhysics({ seconds: 1, bodies: [ball] }).stateAt("bal", 0)).toThrow('No physics body "bal"');
  });
});

describe("particles", () => {
  it("are alive only between birth and death, and move without jumps", () => {
    for (const kind of Object.values(particles)) {
      expect(particleAt(kind, 0, -0.1, {})).toBeNull();
      expect(particleAt(kind, 0, 9, {})).toBeNull();
      const [a, b] = [particleAt(kind, 3, 0.2, {}), particleAt(kind, 3, 0.2 + 1 / 60, {})];
      if (!a || !b) throw new Error("should be alive");
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(40);
    }
  });
});
