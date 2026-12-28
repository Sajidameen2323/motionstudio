import { expect, it } from "vitest";
import { shapesAt } from "../src/objects/artwork";

it("puts shapes at their place, with the centre where it was asked for", () => {
  const art = { width: 1000, height: 500, shapes: [{ d: "M 0 0 L 1000 0 C 1000 0 1000 250.5 1000 500 Z", fill: "red" }] };
  expect(shapesAt(art, { x: 300, y: 200, height: 100 })).toEqual([{ d: "M 200 150 L 400 150 C 400 150 400 200.1 400 250 Z", fill: "red" }]);
  expect(() => shapesAt(art, { x: 0, y: 0, height: 0 })).toThrow("above 0");
});
