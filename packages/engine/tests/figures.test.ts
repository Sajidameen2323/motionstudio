import { describe, expect, it } from "vitest";
import { jointsOf, type FigurePose } from "../src/figures/design";
import { standing, valuesAt, walkAt } from "../src/figures/gait";
import { figureMoves, posesAt } from "../src/figures/moves";
import { bodyOf, move, rigOf } from "../src/figures/rig";
import { shaderFault } from "../../cli/src/renderer";

const CELL = 0.03;
/** Every point of a figure in a pose. */
const pointsOf = (rest: FigurePose, pose: FigurePose, dress = {}) => {
  const rig = rigOf(rest, dress, CELL), body = bodyOf(rig);
  move(rig, pose, body);
  return Object.fromEntries(Object.entries(body).map(([part, g]) => [part, Array.from(g.getAttribute("position").array)]));
};
const heights = (points: Record<string, number[]>) => Object.values(points).flatMap((list) => list.filter((_, i) => i % 3 === 1));

describe("walking figures", () => {
  it.each([{ step: 0.62, speed: 1.2 }, { step: 0.42, speed: 0.7 }, { step: 0.75, speed: 1.7 }])("keeps a flat foot in one place: $step m at $speed m/s", (gait) => {
    let checked = 0;
    for (const turn of [0, 1.1]) {
      for (let frame = 0; frame < 90; frame++) {
        const [a, b] = [walkAt(frame / 30, { ...gait, turn }), walkAt((frame + 1) / 30, { ...gait, turn })];
        for (const side of ["left", "right"] as const) {
          const [p, q] = [a.pose[`${side}Foot`], b.pose[`${side}Foot`]];
          if (!p || !q || a.pose[`${side}Tip`] !== 0 || b.pose[`${side}Tip`] !== 0) continue;
          const place = (w: typeof a, f: typeof p) => [w.at[0] + f[0] * Math.cos(turn) + f[2] * Math.sin(turn), w.at[2] - f[0] * Math.sin(turn) + f[2] * Math.cos(turn)] as const;
          const [[x, z], [x2, z2]] = [place(a, p), place(b, q)];
          expect(Math.hypot(x2 - x, z2 - z)).toBeLessThan(0.001);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("keeps the legs whole and the feet above the ground", () => {
    for (let t = 0; t < 1.1; t += 1 / 30) {
      const { pose } = walkAt(t, { step: 0.62, speed: 1.2 });
      for (const { top, knee, ankle } of jointsOf(pose, {}).legs) {
        expect(Math.hypot(top[0] - knee[0], top[1] - knee[1], top[2] - knee[2])).toBeCloseTo(0.39, 2);
        expect(ankle[1]).toBeGreaterThan(0.06);
      }
    }
  });
});

describe("bodies", () => {
  it("depends on the pose alone, not on the frame before", () => {
    const pose = walkAt(0.4, { step: 0.6, speed: 1.2 }).pose;
    const first = pointsOf(standing, pose);
    pointsOf(standing, walkAt(3.3, { step: 0.6, speed: 1.2 }).pose);
    expect(pointsOf(standing, pose)).toEqual(first);
  });

  it.each(["fall", "sitUp", "getUp"] as const)("%s stays on the ground and not in it", (name) => {
    const { rest, at } = figureMoves[name];
    for (let t = 0; t < 4.6; t += 0.1) {
      const lowest = Math.min(...heights(pointsOf(rest, at(t))));
      expect(lowest, `${name} at ${t} s`).toBeGreaterThan(-0.06);
      expect(lowest, `${name} at ${t} s`).toBeLessThan(0.12);
    }
  });

  it("has no arm under a long sleeve that could come through it", () => {
    const { arms } = jointsOf(standing, { sleeve: "long" });
    const { skin = [] } = pointsOf(standing, standing, { sleeve: "long" });
    for (const { elbow } of arms) {
      let near = 9;
      for (let i = 0; i < skin.length; i += 3) near = Math.min(near, Math.hypot((skin[i] ?? 0) - elbow[0], (skin[i + 1] ?? 0) - elbow[1], (skin[i + 2] ?? 0) - elbow[2]));
      expect(near).toBeGreaterThan(0.08);
    }
  });
});

describe("movements over time", () => {
  it("passes exactly through its values and rests before and after", () => {
    const keys = [[1, 0], [2, 5], [3, 1]] as const;
    expect([0, 1, 2, 3, 9].map((t) => valuesAt(t, keys))).toEqual([0, 0, 5, 1, 1]);
  });
  it("passes through whole poses", () => {
    const low: FigurePose = { ...standing, hips: [0, 0.5, 0] };
    expect(posesAt(1, [[0, standing], [1, low]]).hips?.[1]).toBeCloseTo(0.5, 5);
  });
});

it("finds a shader that did not compile, and nothing in other messages", () => {
  expect(shaderFault("THREE.WebGLProgram: Shader Error 0 - VALIDATE_STATUS false\n\nERROR: 0:67: 'x' : syntax error")).toContain("syntax error");
  expect(shaderFault("THREE.Clock: This module has been deprecated.")).toBeNull();
});
