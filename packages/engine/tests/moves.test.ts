import { describe, expect, it } from "vitest";
import { performanceAt, poseAt, type Beat } from "../src/characters/acting";
import { boneOf, turnPoint } from "../src/characters/anchors";
import { resolveCharacter } from "../src/characters/design";
import { bendArm, bendLeg, limbsOf } from "../src/characters/limbs";
import { hitAt, keysOf, type Move, type Spot } from "../src/characters/moves";
import type { Point } from "../src/characters/pose";
import { createRandom } from "../src/core/random";

const arun = resolveCharacter("arun");
const FPS = 30;
/** Joints on the stage at one moment. */
const at = (time: number, acting: readonly Beat[], design = arun) => {
  const pose = performanceAt(time, { acting, design });
  const { joints, arms, legs } = limbsOf(pose, design);
  const on = (p: Point): Point => { const by = turnPoint({ x: p.x - joints.hip.x, y: p.y - joints.hip.y }, pose.spin); return { x: joints.hip.x + by.x + pose.x, y: joints.hip.y + by.y + pose.y }; };
  const feet = legs.map((leg) => ({ ...bendLeg({ ...leg, design }), hip: leg.hip }));
  const hands = arms.map((arm) => bendArm({ ...arm, reach: joints.body.reach, yaw: joints.yaw, design }));
  return { pose, joints, hip: on(joints.hip), neck: on(joints.neck), feet, ankles: feet.map(({ ankle }) => on(ankle)), knees: feet.map(({ knee }) => on(knee)), hands: hands.map(({ end }) => on(end)) };
};
const spread = (from: number, to: number) => Array.from({ length: Math.ceil((to - from) * FPS) + 1 }, (_, i) => from + i / FPS);

/** Actions that nobody listed: any limbs, any force, on the ground, in the air and turned over. */
const anyMove = (seed: number): Beat[] => {
  const rng = createRandom(`move-${seed}`);
  let turned = false;
  const some = (name: string, chance: number) => rng.range(name, 0, 1) < chance;
  const spot = (name: string, up: [number, number]): Spot => ({ ahead: rng.range(`${name}-a`, -0.8, 1), up: some(`${name}-g`, 0.35) ? 0 : rng.range(`${name}-u`, ...up) });
  const one = (i: number): Move => ({
    hands: { ...(some(`hl${i}`, 0.5) ? { left: spot(`hl${i}`, [-0.8, 0.9]) } : {}), ...(some(`hr${i}`, 0.5) ? { right: spot(`hr${i}`, [-0.8, 0.9]) } : {}) },
    feet: { ...(some(`fl${i}`, 0.4) ? { left: spot(`fl${i}`, [0.1, 0.9]) } : {}) , ...(some(`fr${i}`, 0.3) ? { right: { ahead: rng.range(`fr${i}`, -0.6, 0.6), up: 0 } } : {}) },
    ...(some(`l${i}`, 0.3) ? { lean: rng.range(`l${i}v`, -25, 40) } : {}), ...(some(`c${i}`, 0.3) ? { crouch: rng.range(`c${i}v`, 0, 1) } : {}),
    ...(!turned && some(`j${i}`, 0.25) ? { lift: rng.range(`j${i}v`, 0.2, 1.2) } : {}), ...(some(`t${i}`, 0.25) ? { travel: rng.range(`t${i}v`, -0.6, 1) } : {}),
    ...(some(`s${i}`, 0.15) && (turned = true) ? { spin: rng.range(`s${i}v`, -90, 90) } : {}), ...(some(`f${i}`, 0.4) ? { force: rng.range(`f${i}v`, 0.2, 1) } : {}),
  });
  const facing = (["front", "left", "right", "side-left", "side-right"] as const)[Math.floor(rng.range("facing", 0, 4.999))] ?? "right";
  return [{ at: 0, facing }, { at: 0.6, move: Array.from({ length: 1 + Math.floor(rng.range("n", 0, 2.999)) }, (_, i) => one(i)) }];
};

describe("moves", () => {
  it("hit what they are sent to at that moment", () => {
    const acting: Beat[] = [{ at: 0, facing: "right" }, { at: 0.5, move: { feet: { left: { x: 120, y: -40 } }, hands: { right: { x: 150, y: -330 } }, force: 1 } }];
    const hit = keysOf(acting).find(({ force }) => force > 0)?.t ?? 0;
    const { ankles, hands } = at(hit, acting);
    expect(Math.abs((ankles[0]?.x ?? 0) + 44 - 120)).toBeLessThan(6);
    expect(Math.hypot((hands[1]?.x ?? 0) - 150, (hands[1]?.y ?? 0) + 330)).toBeLessThan(45);
  });
  it("tell when every extreme is reached", () => {
    const hits = hitAt([{ at: 1, move: [{ crouch: 1, seconds: 0.5, hold: 0.4 }, { lean: 20, seconds: 0.6 }] }, { at: 5, move: { lean: 10, seconds: 0.5, stay: true } }, { at: 8, move: null }]);
    expect(hits.map((t) => t.toFixed(1))).toEqual(["1.5", "2.5", "5.5"]);
  });
  it("wind up a strike the other way, and a calm one not", () => {
    const back = (force: number) => {
      const acting: Beat[] = [{ at: 0, facing: "side-right" }, { at: 0.5, move: { feet: { left: { ahead: 0.8, up: 0.5 } }, force } }];
      const start = at(0.5, acting).ankles[0]?.x ?? 0;
      return start - Math.min(...spread(0.5, 1.2).map((t) => at(t, acting).ankles[0]?.x ?? 0));
    };
    expect(back(1)).toBeGreaterThan(20);
    expect(back(0)).toBeLessThan(6);
  });
  it("jump as a throw does: down as quick as up, and bend the knees before and after", () => {
    const acting: Beat[] = [{ at: 0 }, { at: 0.5, move: { lift: 1 } }];
    const top = keysOf(acting).find(({ move }) => move.lift)?.t ?? 0;
    const [up, high, down] = [-0.2, 0, 0.2].map((by) => -poseAt(top + by, { acting, design: arun }).y);
    expect(high).toBeCloseTo(boneOf(arun) * 2, 0);
    expect(up).toBeCloseTo(down ?? 0, 3);
    const hips = (t: number) => at(t, acting).pose.bodyY;
    expect(hips(top - 0.45)).toBeGreaterThan(hips(0.4) + 15);
    expect(hips(top + 0.46)).toBeGreaterThan(hips(0.4) + 15);
  });
  it("shift the weight over the foot that carries", () => {
    const acting: Beat[] = [{ at: 0, facing: "front" }, { at: 0.5, move: { feet: { left: { ahead: 0.6, up: 0.5 } }, hold: 1 } }];
    expect(at(1.6, acting).joints.hip.x).toBeGreaterThan(20);
  });
  it("stay when asked to and get up again", () => {
    const acting: Beat[] = [{ at: 0, facing: "side-right" }, { at: 0.5, move: { spin: -90, stay: true } }, { at: 4, move: null }];
    expect(at(3.9, acting).pose.spin).toBeCloseTo(-90, 0);
    expect(at(6, acting).pose.spin).toBeCloseTo(0, 5);
    // On the way up the knees are bent.
    expect(at(4.75, acting).pose.bodyY).toBeGreaterThan(100);
  });
  it("carry the body on, and a later walk goes to the right place", () => {
    const acting: Beat[] = [{ at: 0, facing: "side-right" }, { at: 0.5, move: { travel: 1, lift: 0.5 } }, { at: 3, walkTo: 400 }];
    expect(at(2.8, acting).pose.x).toBeCloseTo(boneOf(arun) * 2, 0);
    expect(at(9, acting).pose.x).toBeCloseTo(400, 0);
  });
  it("say what is wrong with them", () => {
    expect(() => keysOf([{ at: 0, move: { lift: -1 } }])).toThrow(/crouch/);
    expect(() => keysOf([{ at: 0, move: [{ spin: -90 }, { lift: 1 }] }])).toThrow(/lying down/);
    expect(() => keysOf([{ at: 0, move: { crouch: 1 } }, { at: 0.1, move: { crouch: 0 } }])).toThrow(/before the last one/);
  });

  it("keep any action whole: nothing jumps, sinks, slides or stretches", () => {
    const faults: string[] = [];
    for (let seed = 0; seed < 240; seed++) {
      const design = resolveCharacter(seed % 3 === 0 ? "juno" : seed % 3 === 1 ? "arun" : "mira");
      const acting = anyMove(seed);
      const end = Math.min(5, (keysOf(acting).at(-1)?.t ?? 2) + 0.4);
      let before: ReturnType<typeof at> | null = null;
      for (const t of spread(0.5, end)) {
        const now = at(t, acting, design);
        const say = (what: string, by: number) => faults.push(`${seed} ${design.id} ${t.toFixed(2)} ${what} ${by.toFixed(0)}`);
        for (const [i, p] of [now.hip, now.neck, ...now.ankles, ...now.knees, ...now.hands].entries()) {
          if (!Number.isFinite(p.x + p.y)) say(`part ${i} is lost`, 0);
          if (p.y > 14 && i < 6) say(`part ${i} is under the ground`, p.y);
        }
        for (const { hip, knee, ankle } of now.feet) if (Math.hypot(hip.x - ankle.x, hip.y - ankle.y) > boneOf(design) * 2 * 1.16 + 6) say(`leg stretched (knee ${knee.x.toFixed(0)})`, Math.hypot(hip.x - ankle.x, hip.y - ankle.y) - boneOf(design) * 2);
        if (before) {
          for (const [i, p] of [now.hip, now.neck].entries()) { const q = [before.hip, before.neck][i] ?? p; const by = Math.hypot(p.x - q.x, p.y - q.y); if (by > Math.max(60, boneOf(design) * 0.74)) say(`trunk ${i} jumps`, by); }
          for (const [i, p] of now.ankles.entries()) {
            const q = before.ankles[i] ?? p;
            const by = Math.hypot(p.x - q.x, p.y - q.y);
            if (by > Math.max(80, boneOf(design) * 1.1)) say(`foot ${i} jumps`, by);
            const [f, g] = i === 0 ? [now.pose.footL, before.pose.footL] : [now.pose.footR, before.pose.footR];
            if (now.pose.spin === 0 && before.pose.spin === 0 && now.pose.y > -1 && before.pose.y > -1 && now.pose.moving > 0.99 && before.pose.moving > 0.99 && f.y > -0.5 && g.y > -0.5 && Math.abs(f.x + now.pose.x - g.x - before.pose.x) > 6) say(`foot ${i} slides`, Math.abs(f.x + now.pose.x - g.x - before.pose.x));
          }
          for (const [i, p] of now.hands.entries()) { const q = before.hands[i] ?? p; const by = Math.hypot(p.x - q.x, p.y - q.y); if (by > 170) say(`hand ${i} jumps`, by); }
        }
        before = now;
      }
    }
    expect(faults).toEqual([]);
  }, 60_000);
});
