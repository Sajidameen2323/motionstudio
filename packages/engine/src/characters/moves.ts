import { finite, MotionStudioError } from "../core/errors";
import { boneOf, jointsOf, palmOf, turnPoint } from "./anchors";
import type { CharacterDesign } from "./design";
import { bendLeg, limbsOf } from "./limbs";
import type { Point, Pose } from "./pose";
import { BODY_TURN, radians } from "./turn";

/**
 * Where a hand or a foot goes. Either a point of the stage in pixels, to touch something there, or a place from the own body, which fits every
 * character: `ahead` is the way the body is turned (seen from the front: outwards, to the side of that limb), `up` is upwards.
 * For a hand both start at the shoulder and 1 is the length of the arm. For a foot they start on the ground below the hips, 1 ahead is the length of the leg, 1 up the height of the hips.
 */
export type Spot = Point | { ahead: number; up: number };

/**
 * One extreme of a movement: the picture that has to be hit. The way there, the weight and what the rest of the body does are worked out.
 * What a later one leaves out stays as it was, and null lets go of it.
 */
export interface Move {
  hands?: { left?: Spot | null; right?: Spot | null };
  feet?: { left?: Spot | null; right?: Spot | null };
  /** Degrees that the trunk leans ahead. Left out, it balances the legs. */
  lean?: number | null;
  /** 0 stands, 1 is a deep squat. */
  crouch?: number | null;
  /** Leg lengths that the hips are pushed ahead of the feet. Left out, they stay above the foot that carries. */
  shift?: number | null;
  /** Leaves the ground: how high, in leg lengths. The take-off, the time in the air and the landing follow from it. */
  lift?: number;
  /** Degrees that the whole body is turned over, forwards. 90 lies on the belly, -90 on the back, 360 is a somersault. It always rests on the ground. */
  spin?: number | null;
  /** Leg lengths that the body travels ahead on the way here, with steps, or by itself in the air. It stays there. */
  travel?: number;
  /** 0 is calm, 1 a strike with full force: it is wound up, whips through and swings out. */
  force?: number;
  /** Seconds on the way here. Left out, as long as the way needs. */
  seconds?: number;
  /** Seconds that it is held. */
  hold?: number;
  /** For the last one: stay like this, until a beat with `move: null` or another move. */
  stay?: boolean;
}

type Side = "left" | "right";
const SIDES = ["left", "right"] as const;
const within = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = (t: number) => { const u = within(t); return u * u * u * (u * (6 * u - 15) + 10); };

interface Key { t: number; /** How the body is turned once the move has begun. */ facing: number; move: Required<Pick<Move, "hands" | "feet">> & Omit<Move, "hands" | "feet">; /** Everything is back in the hands of the acting. */ free: boolean; force: number; /** A strike starts from a wind-up this long. */ wind: number; seconds: number }
/** Seconds of a wind-up, of the swing-out behind a strike, and of the way back. */
const [WIND, OUT, BACK] = [0.34, 0.12, 0.6];
/** Seconds from the ground to the top of a jump as high as one leg. */
const AIR = 0.36;

const angleOf = (spot: Spot | null | undefined) => (spot && "ahead" in spot ? Math.atan2(spot.ahead, 1 - spot.up) : 0.9);
/** How long the way takes, from how far the limbs swing. */
const naturalSeconds = (before: Key["move"] | undefined, now: Key["move"]) => {
  const sweep = SIDES.flatMap((side) => (["feet", "hands"] as const).map((part) => (now[part][side] === undefined ? 0 : Math.abs(angleOf(now[part][side]) - (before?.[part][side] ? angleOf(before[part][side]) : 0)))));
  const body = Math.max(Math.abs((now.spin ?? 0) - (before?.spin ?? 0)) / 200, Math.abs((now.crouch ?? 0) - (before?.crouch ?? 0)) * 0.4, Math.abs((now.lean ?? 0) - (before?.lean ?? 0)) / 100, Math.abs(now.travel ?? 0) * 0.55);
  return { limbs: within(0.3 + 0.2 * Math.max(...sweep), 0.3, 0.75), body: body === 0 ? 0 : Math.min(1.1, 0.3 + body) };
};

/** Every extreme of a whole performance, in order. */
export const keysOf = (acting: readonly { at: number; move?: Move | readonly Move[] | null }[], facingAt: (t: number) => number = () => 0): Key[] => {
  const keys: Key[] = [];
  const none: Key["move"] = { hands: {}, feet: {} };
  const free = (t: number) => keys.push({ t, facing: 0, move: none, free: true, force: 0, wind: 0, seconds: 0 });
  let stays = false;
  for (const beat of acting) {
    if (beat.move === undefined) continue;
    const last = keys.at(-1);
    if (last && beat.at < last.t) throw new MotionStudioError(`The move at ${beat.at}s starts before the last one is done, at ${last.t.toFixed(2)}s.`);
    // On its way back a body goes straight on into the next move.
    if (last && !last.free && !stays && beat.at >= last.t + BACK) { free(last.t + BACK); free(beat.at); }
    else if (last && !last.free) keys.push({ ...last, move: { ...last.move, travel: 0, lift: 0 }, t: beat.at, force: 0, wind: 0, seconds: 0 });
    else free(beat.at);
    stays = false;
    if (beat.move === null) {
      // Nobody gets up like a plank: first onto the feet with the knees bent, then up.
      const lies = last && !last.free && Math.abs(Math.sin(radians((last.move.spin ?? 0) / 2))) > 0.4;
      if (lies) keys.push({ t: beat.at + 0.75, facing: last.facing, move: { ...none, crouch: 0.95, lean: 32, spin: 0 }, free: false, force: 0, wind: 0, seconds: 0.75 });
      free(beat.at + (lies ? 0.75 : 0) + BACK);
      continue;
    }
    const facing = facingAt(beat.at);
    let before: Key["move"] | undefined;
    let t = beat.at;
    for (const asked of [beat.move].flat() as Move[]) {
      for (const name of ["lean", "crouch", "shift", "lift", "spin", "travel", "force", "seconds", "hold"] as const) if (asked[name] !== undefined && asked[name] !== null) finite(asked[name], `move \`${name}\``);
      if (asked.seconds !== undefined && asked.seconds <= 0) throw new MotionStudioError(`move \`seconds\` must be above 0, got ${asked.seconds}.`);
      if ((asked.lift ?? 0) < 0) throw new MotionStudioError(`move \`lift\` must not be below 0, got ${asked.lift}. To go down use \`crouch\`.`);
      const kept = Object.fromEntries((["lean", "crouch", "shift", "spin"] as const).flatMap((name) => (before?.[name] === undefined ? [] : [[name, before[name]]])));
      const move: Key["move"] = { ...kept, ...asked, hands: { ...before?.hands, ...asked.hands }, feet: { ...before?.feet, ...asked.feet } };
      if (asked.lift && Math.abs(Math.sin(radians((before?.spin ?? 0) / 2))) > 0.4) throw new MotionStudioError("Nobody jumps while lying down. Put an extreme with `spin: 0` before the one with `lift`.");
      const force = within(asked.force ?? 0);
      const own = naturalSeconds(before, move);
      // Before a strike the body draws back, unless the picture before this one already did.
      const wind = force > 0 && !before ? WIND * (0.6 + 0.4 * force) : 0;
      const rises = asked.lift ? 0.3 + AIR * Math.sqrt(asked.lift) : 0;
      const seconds = asked.seconds ?? Math.max(before?.lift && asked.lift ? 0.2 : rises, before?.lift && !asked.lift ? AIR * Math.sqrt(before.lift) + 0.16 : 0, own.limbs * (1 - 0.62 * force), own.body * (1 - 0.3 * force));
      t += wind + seconds;
      keys.push({ t, facing, move, free: false, force, wind, seconds });
      if (asked.hold) { t += asked.hold; keys.push({ t, facing, move: { ...move, travel: 0, lift: 0 }, free: false, force: 0, wind: 0, seconds: asked.hold }); }
      before = move;
      stays = asked.stay ?? false;
    }
    if (!stays && before?.lift) { t += AIR * Math.sqrt(before.lift) + 0.16; free(t + 0.3); }
  }
  const last = keys.at(-1);
  if (last && !last.free && !stays) free(last.t + BACK);
  return keys;
};

/**
 * Seconds of the scene at which every extreme of the moves is reached, in order: when the foot meets the ball or the fist lands. Start there what answers it: the ball, the sound, the other person.
 * @capability characters
 * @example const [kicked = 0] = hitAt(acting); const ball = time < kicked ? 0 : (time - kicked) * 900;
 */
export const hitAt = (acting: readonly { at: number; move?: Move | readonly Move[] | null }[]): number[] => {
  const keys = keysOf(acting);
  // What only repeats the last extreme, to hold it, is none of its own.
  return keys.filter(({ free, seconds, move }, i) => !free && seconds > 0 && !(move.hold && keys[i - 1]?.move.hold === move.hold && Math.abs(seconds - move.hold) < 1e-9)).map(({ t }) => t);
};

/** From when to when each move carries the body on: in the air from take-off to landing, on the ground all the way. */
const ridesOf = (keys: readonly Key[]) => keys.flatMap(({ t, move: { travel = 0 }, seconds }, i) => {
  if (!travel) return [];
  const flight = flightsOf(keys).find(({ first, last }) => i >= first && i <= last);
  const [from, to] = flight ? [i === flight.first ? flight.off : t - seconds, i === flight.last ? flight.down : t] : [t - seconds, t];
  return [{ far: travel, from, to, air: flight !== undefined }];
});
const ridden = ({ from, to, air }: { from: number; to: number; air: boolean }, time: number) => { const u = within((time - from) / (to - from)); return air ? u + 0.6 * (smooth(u) - u) : smooth(u); };
/** How far moves have carried the body until `time`, in drawing units. `wayAt` tells which way it is turned. */
export const travelled = (keys: readonly Key[], time: number, design: CharacterDesign, wayAt: (t: number) => number): number =>
  ridesOf(keys).reduce((sum, ride) => sum + ride.far * ridden(ride, time) * wayAt(ride.from), 0) * boneOf(design) * 2;

interface Knot { t: number; value: number; /** It stands still there, such as a foot on the ground. */ still?: boolean }
/** A curve through all knots that never runs past one and never stops at one that lies on the way. */
export const through = (knots: readonly Knot[], time: number): number => {
  const next = knots.findIndex(({ t }) => t > time);
  if (next === 0) return knots[0]?.value ?? 0;
  if (next < 0) return knots.at(-1)?.value ?? 0;
  const slope = (i: number): number => {
    const [a, b, c] = [knots[i - 1], knots[i], knots[i + 1]];
    if (!a || !b || !c || b.still) return 0;
    const [before, after] = [(b.value - a.value) / Math.max(0.001, b.t - a.t), (c.value - b.value) / Math.max(0.001, c.t - b.t)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const [a, b] = [knots[next - 1], knots[next]];
  if (!a || !b) return 0;
  const long = b.t - a.t;
  const u = (time - a.t) / long;
  return a.value * (1 + 2 * u) * (1 - u) ** 2 + slope(next - 1) * long * u * (1 - u) ** 2 + b.value * u * u * (3 - 2 * u) + slope(next) * long * u * u * (u - 1);
};

/** Puts the wind-up before a strike and the swing-out behind it. `most` is the furthest it draws back. */
const played = (keys: readonly Key[], values: readonly (number | null)[], base: number, most: number, { back = 0.35, round = false, still = () => false }: { back?: number; round?: boolean; still?: (i: number) => boolean } = {}): Knot[] => {
  const knots: Knot[] = [];
  let before = base;
  keys.forEach(({ t, force, wind, seconds }, i) => {
    const asked = values[i] ?? null;
    let value = asked ?? base;
    // The shorter way round, and after a somersault upright is where the body is again.
    if (round) value += 360 * Math.round((before - value) / 360) * (asked === null ? 1 : 0);
    const far = value - before;
    if (wind > 0 && far !== 0) knots.push({ t: t - seconds - wind * 0.15, value: before - Math.sign(far) * Math.min(most, Math.abs(far) * back) * force });
    knots.push({ t, value, ...(still(i) ? { still: true } : {}) });
    const next = keys[i + 1];
    if (force > 0 && far !== 0 && next && next.t - t > OUT * 3) knots.push({ t: t + OUT, value: value + Math.sign(far) * Math.min(most * 0.4, Math.abs(far) * 0.1) * force });
    before = value;
  });
  return knots.sort((a, b) => a.t - b.t);
};

/** The part of the timeline around now: what is before the last rest and behind the next has no say. */
const around = (keys: readonly Key[], time: number): readonly Key[] => {
  const next = keys.findIndex(({ t }) => t > time);
  if (next < 1) return [];
  let [from, to] = [next - 1, next];
  while (from > 0 && !keys[from]?.free) from--;
  while (to < keys.length - 1 && !keys[to]?.free) to++;
  return keys.slice(from, to + 1).some(({ free }) => !free) ? keys.slice(from, to + 1) : [];
};
/** What is done now: the keys, or the last one if it stays. */
const activeAt = (keys: readonly Key[], time: number): readonly Key[] => {
  const last = keys.at(-1);
  if (!last || last.free || time < last.t) return around(keys, time);
  return [...around(keys, last.t - 0.0001), { ...last, t: time + 1000, force: 0, wind: 0, move: { ...last.move, travel: 0 } }];
};

/** Which way "ahead" is: where the body is turned to, and from the front outwards. */
const wayOf = (facing: number, side: number) => (Math.abs(facing) < 0.15 ? side : Math.abs(facing) > 1 ? Math.sign(facing) * (Math.abs(facing) < 1.9 ? 1 : 0) || side : Math.sign(facing));
/** The way does not change while a move goes on, even if the body is still turning. */
const facedOf = (keys: readonly Key[]) => keys.find(({ free }) => !free)?.facing ?? 0;
const share = (keys: readonly Key[], time: number, uses: (key: Key) => boolean) => through(keys.map((key) => ({ t: key.t - (key.wind > 0 && uses(key) ? key.seconds : 0), value: uses(key) ? 1 : 0 })), time);
interface Flight { first: number; last: number; most: number; off: number; down: number }
/** Extremes in the air that follow each other are one flight, from take-off to landing. */
const flightsOf = (keys: readonly Key[]): Flight[] => {
  const flights: Flight[] = [];
  keys.forEach(({ t, move: { lift = 0 } }, i) => {
    if (lift <= 0) return;
    const open = flights.at(-1);
    if (open?.last === i - 1) { open.last = i; open.most = Math.max(open.most, lift); open.down = t; } else flights.push({ first: i, last: i, most: lift, off: t, down: t });
  });
  // The ground is left no earlier than the extreme before, and the next one waits for the landing.
  return flights.map((one) => { const rise = AIR * Math.sqrt(one.most); return { ...one, off: Math.max(one.off - rise, keys[one.first - 1]?.t ?? -Infinity), down: Math.min(one.down + rise, keys[one.last + 1]?.t ?? Infinity) }; });
};
/** How high above the ground, in leg lengths. In the air only gravity works, so it is a throw and not a curve through the knots. */
const liftAt = (keys: readonly Key[], time: number): { lift: number; dip: number } => {
  let [lift, dip] = [0, 0];
  for (const { most, off, down } of flightsOf(keys)) {
    const u = (time - off) / (down - off);
    if (u > 0 && u < 1) lift = most * 4 * u * (1 - u);
    // The knees bend before the take-off and take up the landing.
    const bump = (from: number, top: number, to: number) => (time < top ? smooth((time - from) / (top - from)) : 1 - smooth((time - top) / (to - top)));
    dip = Math.max(dip, 0.42 * bump(off - 0.34, off - 0.09, off + 0.05), 0.5 * Math.min(1, 0.4 + most) * bump(down - 0.02, down + 0.1, down + 0.45));
  }
  return { lift, dip };
};

/**
 * Feet, hips and trunk of a move. The feet are placed first. Then the hips go over the foot that carries and only so high that the legs reach
 * the ground, and the trunk leans against what is stretched out.
 */
export const moveBody = (pose: Pose, time: number, all: readonly Key[], design: CharacterDesign, { x: stageX, y: stageY, scale }: { x: number; y?: number; scale: number }): Pose => {
  const keys = activeAt(all, time);
  if (keys.length === 0) return pose;
  const moving = share(keys, time, ({ free }) => !free);
  const { lift, dip } = liftAt(keys, time);
  const flights = flightsOf(keys);
  const riding = ridesOf(keys).find(({ from, to, air }) => !air && time > from && time < to);
  const step = riding ? { far: riding.far, u: (time - riding.from) / (riding.to - riding.from) } : null;
  const { body } = jointsOf({ ...pose, bodyX: 0, bodyY: 0, lean: 0, sit: 0 }, design);
  const long = boneOf(design) * 2;
  const high = -body.hip;
  const turned = within((Math.abs(pose.facing) - 0.15) / 0.2) * (Math.abs(pose.facing) > 1 ? 0 : 1);
  const across = Math.cos(pose.facing * BODY_TURN);
  const faced = facedOf(keys);
  const main = wayOf(faced, 1);
  /** From the hips, down is 0 and ahead of the drawing's right is positive. */
  const swing = (foot: Point) => ({ angle: Math.atan2(foot.x, foot.y + high - 36), far: Math.hypot(foot.x, foot.y + high - 36) });
  /** Feet stay on the ground until the body takes off, and are back under it as it lands. */
  const steps = keys.flatMap((key, i): Key[] => {
    const flight = flights.find(({ first, last }) => i >= first && i <= last);
    if (!flight) return [key];
    const calm = { force: 0, wind: 0, seconds: 0 };
    const [before, after] = [keys[i - 1], keys[i + 1]];
    return [
      ...(before && !before.move.lift && flight.off > before.t ? [{ ...before, ...calm, t: flight.off }] : []), { ...key, wind: 0 },
      ...(after && !after.move.lift && flight.down < after.t ? [{ ...after, ...calm, t: flight.down }] : []),
    ];
  });
  const footOf = (side: -1 | 1): Point => {
    const keys = steps;
    const base = side < 0 ? pose.footL : pose.footR;
    // The same foot as it is seen when the body is turned.
    const seen = { x: base.x * (Math.abs(pose.heading) + (1 - Math.abs(pose.heading)) * (0.3 + 0.7 * across)), y: base.y };
    const name: Side = side < 0 ? "left" : "right";
    const spots = keys.map(({ move }): Point | null => {
      const spot = move.feet[name];
      if (!spot) return null;
      if ("ahead" in spot) return { x: wayOf(faced, side) * spot.ahead * long, y: Math.min(0, -spot.up * high) };
      // What is hit meets the instep, not the ankle.
      return { x: (spot.x - stageX) / scale - pose.x - main * 44, y: Math.min(0, (spot.y - (stageY ?? 0)) / scale - pose.y + 20) };
    });
    const grounded = (i: number) => (spots[i] ?? seen).y > -4;
    let place: Point = seen;
    const next = keys.findIndex(({ t }) => t > time);
    const [a, b] = [keys[next - 1], keys[next]];
    if (a && b && grounded(next - 1) && grounded(next)) {
      // From one place on the ground to another a foot steps, it does not slide. Drawn back for a strike with it, it does not either.
      const [p, q] = [spots[next - 1] ?? seen, spots[next] ?? seen];
      const u = within((time - a.t) / (b.t - a.t));
      place = { x: p.x + (q.x - p.x) * smooth(u), y: -Math.sin(Math.PI * smooth(u)) * Math.min(26, high * 0.14, Math.abs(q.x - p.x) * 0.4) };
    } else if (spots.some((spot) => spot !== null)) {
      const from = swing(seen);
      const polar = spots.map((spot) => (spot ? swing(spot) : null));
      const still = grounded;
      const angle = through(played(keys, polar.map((one) => one?.angle ?? null), from.angle, 0.75, { back: 0.4, still }), time);
      const far = through(played(keys, polar.map((one, i) => {
        if (!one) return null;
        // A leg that strikes is stretched as it hits.
        const spot = keys[i]?.move.feet[name];
        const force = spot && "ahead" in spot && !grounded(i) ? keys[i]?.force ?? 0 : 0;
        return Math.min(long * 0.995, one.far > long * 0.6 ? one.far + (long * 0.995 - one.far) * Math.min(1, force * 1.5) : one.far);
      }), from.far, 0, { still }), time);
      // Drawn back, the knee folds and the foot comes off the ground.
      const fold = keys.reduce((sum, { t, wind, seconds, force }, i) => (wind > 0 && polar[i] && !grounded(i) ? sum + force * 0.3 * Math.max(0, 1 - Math.abs(time - (t - seconds)) / (time < t - seconds ? wind : seconds * 0.8)) : sum), 0);
      const reach = far * (1 - smooth(Math.min(1, fold / 0.3)) * Math.min(0.3, fold));
      // Swinging past the other leg it stays clear of the ground.
      const u = a && b ? (time - a.t) / (b.t - a.t) : 0;
      place = { x: Math.sin(angle) * reach, y: Math.min(-16 * within(5 * Math.min(u, 1 - u)), Math.cos(angle) * reach - high + 36) };
    }
    if (step) {
      const ahead = side * main * Math.sign(step.far) > 0;
      const own = smooth(ahead ? step.u / 0.62 : (step.u - 0.38) / 0.62);
      place = { x: place.x + main * step.far * long * (own - smooth(step.u)), y: Math.min(place.y, -Math.sin(Math.PI * own) * Math.min(26, high * 0.14)) };
    }
    return place;
  };
  const [footL, footR] = [footOf(-1), footOf(1)];
  const curve = (name: "lean" | "crouch" | "shift", base: number, most: number, by: number, lead = 0.04) =>
    through(played(keys, keys.map(({ move }) => { const value = move[name]; return value === undefined || value === null ? null : value * by; }), base, most), time + lead);
  /** Turned over in the air, a body turns between take-off and landing, not while it stands. */
  const spin = (() => {
    const calm = { force: 0, wind: 0, seconds: 0 };
    const turning = keys.flatMap((key, i): Key[] => {
      const flight = flights.find(({ first, last }) => i >= first && i <= last);
      if (!flight) return [key];
      const [before, last] = [keys[flight.first - 1], keys[flight.last]];
      return i > flight.first || !before || !last ? [] : [{ ...before, ...calm, t: Math.max(before.t, flight.off) }, { ...last, ...calm, t: flight.down }];
    });
    return through(played(turning, turning.map(({ move: { spin: by } }) => (by === undefined || by === null ? null : by * main)), 0, 24, { round: true, back: 0.06 }), time);
  })();
  const uses = (name: "lean" | "shift") => keys.some(({ move }) => move[name] !== undefined && move[name] !== null);

  const air = smooth(lift / 0.45);
  const carries = [footL, footR].map(({ y }) => (1 - smooth(-y / (high * 0.28))) * (1 - air));
  const total = carries.reduce((sum, one) => sum + one, 0);
  /** Even the foot that steps has some say, or the hips would swing to and fro with every step. */
  const weights = carries.map((one) => one + 0.12);
  const turnedHips = Math.min(1 - (0.6 - 0.42 * moving) * turned * moving, 0.35 + 0.65 * across) * body.hipX;
  const feet = [footL, footR];
  const middle = feet.reduce((sum, { x }, i) => sum + x * (weights[i] ?? 0), 0) / ((weights[0] ?? 1) + (weights[1] ?? 1));
  const strikes = keys.reduce((sum, { t, wind, seconds, force }) => Math.max(sum, wind > 0 ? force * (1 - within(Math.abs(time - (t - seconds)) / wind)) : 0), 0);
  const crouch = Math.max(curve("crouch", 0, 0.2, 1), dip) + 0.12 * smooth(strikes);
  const bodyX = pose.bodyX + (uses("shift") ? curve("shift", middle, 40, 1) * (keys.some(({ move }) => move.shift) ? long * main : 1) : middle * 0.72 * Math.min(1, total)) * moving;
  const stretched = feet.reduce((sum, { x }, i) => sum + ((x - middle) / long) * smooth((-(feet[i]?.y ?? 0) / high - 0.1) / 0.3), 0);
  const lean = uses("lean") ? curve("lean", pose.lean, 14, main) : pose.lean + (-stretched * 15 * (1 - air) + main * crouch * 16 * turned) * moving;
  let bodyY = pose.bodyY + crouch * long * 0.62;
  // A leg does not grow: with the feet far apart the hips go down.
  for (const [i, foot] of feet.entries()) {
    const room = Math.sqrt(Math.max(0, (long * 0.985) ** 2 - (foot.x - bodyX - (i === 0 ? -1 : 1) * turnedHips) ** 2));
    const needs = foot.y - 44 - (body.hip + bodyY - 8) - room;
    bodyY += Math.max(0, needs) * (carries[i] ?? 0) * moving;
  }
  /** A foot in the air goes along when the hips move away from it. One on the ground stays, and its heel comes up. */
  const along = (foot: Point, carry: number, side: number): Point => {
    const hip = { x: bodyX + side * turnedHips, y: body.hip + bodyY - 8 };
    const [dx, dy] = [foot.x - hip.x, foot.y - 44 - hip.y];
    const far = Math.hypot(dx, dy);
    const by = far > long ? 1 - (1 - long / far) * (1 - carry) * moving : 1;
    return { x: hip.x + dx * by, y: Math.min(0, hip.y + dy * by + 44) };
  };
  return {
    ...pose, footL: along(footL, carries[0] ?? 0, -1), footR: along(footR, carries[1] ?? 0, 1), bodyX, bodyY, lean, y: pose.y - lift * long, moving, spin, sit: pose.sit * (1 - moving),
    heading: pose.heading + (main * turned - pose.heading) * moving,
  };
};

/** Hands of a move, placed when the body is. What a leg does, a free arm on the other side answers. Last, the body is laid on the ground. */
export const moveHands = (pose: Pose, time: number, all: readonly Key[], design: CharacterDesign, { x: stageX, y: stageY, scale }: { x: number; y?: number; scale: number }): Pose => {
  const keys = activeAt(all, time);
  const moving = pose.moving;
  if (keys.length === 0 || moving <= 0) return pose;
  const { joints, arms } = limbsOf(pose, design);
  const { reach } = joints.body;
  const whole = reach + palmOf(design);
  const faced = facedOf(keys);
  const main = wayOf(faced, 1);
  const { lift } = liftAt(keys, time);
  let result = pose;
  for (const arm of arms) {
    const { side, shoulder } = arm;
    const name: Side = side < 0 ? "left" : "right";
    const base = { x: arm.hand.x - shoulder.x, y: arm.hand.y - shoulder.y };
    const has = ({ move }: Key) => Boolean(move.hands[name]);
    let [place, given] = [base, 0];
    if (keys.some(has)) {
      const polar = (p: Point) => ({ angle: Math.atan2(p.x, p.y), far: Math.hypot(p.x, p.y) });
      const from = polar(base);
      const way = wayOf(faced, side);
      // A shoulder does not go round behind the back: what is behind and above is reached over the top. Across the chest an arm goes lower.
      const least = Math.abs(faced) < 0.15 ? -2.5 : -1.75;
      const seen = (angle: number) => { const by = angle * way; return (by < least ? by + 2 * Math.PI : by) * way; };
      from.angle = seen(from.angle);
      const spots = keys.map(({ move }) => {
        const spot = move.hands[name];
        if (!spot) return null;
        const on = "ahead" in spot ? { x: way * spot.ahead * whole, y: -spot.up * whole } : (() => {
          const p = turnPoint({ x: (spot.x - stageX) / scale - pose.x - joints.hip.x, y: (spot.y - (stageY ?? 0)) / scale - pose.y - joints.hip.y }, -pose.spin);
          return { x: p.x + joints.hip.x - shoulder.x, y: p.y + joints.hip.y - shoulder.y };
        })();
        const found = polar(on);
        return { angle: seen(found.angle), far: Math.min(whole * 0.99, found.far) };
      });
      const angle = through(played(keys, spots.map((one) => one?.angle ?? null), from.angle, 0.9, { back: 0.45 }), time);
      const wound = keys.reduce((sum, { t, wind, seconds, force }, i) => (wind > 0 && spots[i] ? Math.max(sum, force * (1 - within(Math.abs(time - (t - seconds)) / (time < t - seconds ? wind : seconds)))) : sum), 0);
      const far = through(played(keys, spots.map((one) => one?.far ?? null), from.far, 0), time) * (1 - 0.42 * smooth(wound));
      place = { x: Math.sin(angle) * far, y: Math.cos(angle) * far };
      given = share(keys, time, has);
    } else if (arm.exact < 0.5 && base.y > reach * 0.4) {
      const loose = moving * within((base.y / reach - 0.4) / 0.25) * (1 - 2 * arm.exact);
      // Free arms keep the balance: against the legs, and up and out in the air.
      const other = side < 0 ? pose.footR : pose.footL;
      const own = side < 0 ? pose.footL : pose.footR;
      const against = within((other.x - own.x) / (boneOf(design) * 2) * 0.55, -0.8, 0.8);
      const angle = against * within((Math.abs(pose.facing) - 0.15) / 0.2) + side * (0.5 * Math.min(1, lift * 1.6) + 0.18 * moving) * (Math.abs(pose.facing) < 0.3 ? 1 : 0.35) + main * Math.min(1, lift) * 0.5;
      // Placed exactly, the middle of the palm counts and not the wrist.
      const long = reach * (0.98 - 0.12 * Math.min(1, Math.abs(angle))) + palmOf(design) * loose;
      const seen = { x: Math.sin(angle) * long, y: Math.cos(angle) * long };
      place = { x: base.x + (seen.x - base.x) * loose, y: base.y + (seen.y - base.y) * loose };
      given = loose;
    }
    if (given <= 0.001) continue;
    // Both the place and its share start from nothing together, so the hand leaves without a jerk.
    const target = { x: arm.hand.x + (place.x - base.x) / given, y: arm.hand.y + (place.y - base.y) / given };
    const now = side < 0 ? pose.reachL : pose.reachR;
    const kept = now + (1 - now) * given;
    const free = arm.hand;
    const to = { x: free.x + ((target.x - free.x) * given) / kept, y: free.y + ((target.y - free.y) * given) / kept };
    result = side < 0 ? { ...result, reachL: kept, targetL: now > 0 ? mixed(pose.targetL, to, given) : to } : { ...result, reachR: kept, targetR: now > 0 ? mixed(pose.targetR, to, given) : to };
  }
  // Who lands lying down gets down to the ground during the whole flight. Who lands on the feet is carried by them only close to the ground.
  const flight = flightsOf(keys).find(({ off, down }) => time > off && time < down);
  const lands = flight && Math.abs(Math.sin(radians((keys[flight.last]?.move.spin ?? 0) / 2))) > 0.1;
  const laid = flight && lands ? smooth((time - flight.off) / (flight.down - flight.off)) : 1 - smooth(lift / 0.7);
  return { ...result, y: result.y - restsOn(result, design) * laid };
};
const mixed = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** How far the lowest part of a body that is turned over is below its ground. */
export const restsOn = (pose: Pose, design: CharacterDesign): number => {
  if (Math.abs(Math.sin(radians(pose.spin / 2))) < 0.001) return 0;
  const { joints, arms, legs } = limbsOf(pose, design);
  const { hip, neck, body } = joints;
  const { head, headHeight } = design.proportions;
  const parts: [Point, number][] = [
    ...legs.flatMap((leg): [Point, number][] => { const { knee, ankle } = bendLeg({ ...leg, design }); return [[knee, 24], [ankle, 20], [{ x: leg.foot.x, y: leg.foot.y - 22 }, 22]]; }), [hip, 40],
    ...arms.map(({ shoulder }): [Point, number] => [shoulder, 26]), [{ x: (hip.x + neck.x) / 2, y: (hip.y + neck.y) / 2 }, body.shoulderX * 0.62],
    [joints.place("forehead", 1), 0], [{ x: neck.x, y: neck.y - 124 * headHeight * head }, (design.build === "natural" ? 118 : 150) * head],
  ];
  return Math.max(...parts.map(([p, thick]) => turnPoint({ x: p.x - hip.x, y: p.y - hip.y }, pose.spin).y + hip.y + thick));
};
