import { Box, Circle, Polygon, RevoluteJoint, Vec2, World, type Body } from "planck";
import { finite, MotionStudioError } from "../core/errors";

export interface PhysicsBody {
  /** Unique name, used to ask where the body is. */
  id: string;
  /** Outline that collides. Polygons are convex, have 3 to 8 corners, and are given round the body's centre. */
  shape: { circle: number } | { box: readonly [width: number, height: number] } | { polygon: readonly (readonly [x: number, y: number])[] };
  /** Centre at the start, in pixels. */
  x: number;
  y: number;
  /** Degrees at the start. Default 0. */
  angle?: number;
  /** Speed when it is let go, in pixels per second. Default 0. */
  vx?: number;
  vy?: number;
  /** Degrees per second when it is let go. Default 0. */
  spin?: number;
  /** Seconds at which it is let go. Until then it hangs still, and others bump into it. Default 0. */
  at?: number;
  /** True for floors, tables and walls, which never move. Default false. */
  fixed?: boolean;
  /** 0 lands dead, 1 keeps all its speed. Default 0.25. */
  bounce?: number;
  /** 0 is ice, 1 is rubber. Default 0.5. */
  friction?: number;
  /** Weight for its size, compared to others. Default 1. */
  density?: number;
}

export interface PhysicsPin {
  /** Body that swings. */
  body: string;
  /** Body it hangs from. Default: a fixed point in the world. */
  to?: string;
  /** The hinge, in pixels, where the bodies are at the start. */
  x: number;
  y: number;
}

export interface PhysicsSetup {
  bodies: readonly PhysicsBody[];
  /** Hinges: pendulums, chains, hanging signs. */
  pins?: readonly PhysicsPin[];
  /** Length of the simulation. Afterwards everything stays where it is. */
  seconds: number;
  /** Pull downwards in pixels per second squared. Default 2600, which suits a person about 600 pixels tall. */
  gravity?: number;
}

export interface BodyState {
  x: number;
  y: number;
  /** Degrees. */
  angle: number;
}

export interface Impact {
  /** Seconds. */
  at: number;
  /** The two bodies that met. */
  bodies: readonly [string, string];
  /** Speed at which they met, in pixels per second. 300 is a tap, 1500 a crash. */
  speed: number;
  x: number;
  y: number;
}

export interface Bake {
  /** Where a body is at a time in seconds. */
  stateAt: (id: string, time: number) => BodyState;
  /** Every collision in time order. Use them for sounds, dust and camera shake. */
  impacts: (minimumSpeed?: number) => readonly Impact[];
}

const SCALE = 100;
/** The solver keeps shapes about this far apart, in pixels. Shapes shrink by it, so they look like they touch. */
const SKIN = 0.6;
const STEPS = 120;
/** Every second step is kept. */
const KEEP = 2;

const shapeOf = ({ id, shape }: PhysicsBody) => {
  const size = (value: number) => {
    if (finite(value, `size of body "${id}"`) > 0) return value / SCALE;
    throw new MotionStudioError(`Physics body "${id}" needs a size above 0.`);
  };
  if ("circle" in shape) return new Circle(Math.max(1, size(shape.circle) * SCALE - SKIN) / SCALE);
  if ("box" in shape) {
    const half = (side: number) => Math.max(0.5, (size(side) * SCALE) / 2 - SKIN) / SCALE;
    return new Box(half(shape.box[0]), half(shape.box[1]));
  }
  if (shape.polygon.length < 3 || shape.polygon.length > 8) {
    throw new MotionStudioError(`Physics body "${id}" needs 3 to 8 corners, got ${shape.polygon.length}.`);
  }
  return new Polygon(shape.polygon.map(([x, y]) => new Vec2(x / SCALE, y / SCALE)));
};

const validate = ({ bodies, pins = [], seconds }: PhysicsSetup) => {
  if (!(finite(seconds, "physics `seconds`") > 0 && seconds <= 60)) {
    throw new MotionStudioError(`Physics \`seconds\` must be above 0 and at most 60, got ${seconds}.`);
  }
  const ids = new Set<string>();
  for (const body of bodies) {
    if (ids.has(body.id)) throw new MotionStudioError(`Two physics bodies are called "${body.id}".`);
    ids.add(body.id);
    for (const key of ["x", "y", "angle", "vx", "vy", "spin", "at", "bounce", "friction", "density"] as const) {
      if (body[key] !== undefined) finite(body[key], `${key} of body "${body.id}"`);
    }
  }
  for (const id of pins.flatMap(({ body, to }) => (to === undefined ? [body] : [body, to]))) {
    if (!ids.has(id)) throw new MotionStudioError(`A pin names "${id}", which is not a body. Bodies: ${[...ids].join(", ")}.`);
  }
};

const simulate = (setup: PhysicsSetup) => {
  const world = new World(new Vec2(0, (setup.gravity ?? 2600) / SCALE));
  const bodies = new Map<string, Body>();
  for (const body of setup.bodies) {
    const made = world.createBody({
      type: "static", position: new Vec2(body.x / SCALE, body.y / SCALE), angle: ((body.angle ?? 0) * Math.PI) / 180, userData: body.id,
    });
    made.createFixture({
      shape: shapeOf(body), density: body.density ?? 1, friction: body.friction ?? 0.5, restitution: body.bounce ?? 0.25,
    });
    bodies.set(body.id, made);
  }
  const bodyOf = (id: string) => bodies.get(id) as Body;
  for (const { body, to, x, y } of setup.pins ?? []) {
    const anchor = to === undefined ? world.createBody() : bodyOf(to);
    world.createJoint(new RevoluteJoint({}, anchor, bodyOf(body), new Vec2(x / SCALE, y / SCALE)));
  }

  const impacts: Impact[] = [];
  let step = 0;
  world.on("begin-contact", (contact) => {
    const manifold = contact.getWorldManifold(null);
    const point = manifold?.points[0];
    if (!manifold || !point) return;
    const [a, b] = [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()];
    const speed = Math.abs(
      Vec2.dot(Vec2.sub(a.getLinearVelocityFromWorldPoint(point), b.getLinearVelocityFromWorldPoint(point)), manifold.normal),
    ) * SCALE;
    impacts.push({
      at: step / STEPS, bodies: [String(a.getUserData()), String(b.getUserData())], speed, x: point.x * SCALE, y: point.y * SCALE,
    });
  });

  const steps = Math.ceil(setup.seconds * STEPS);
  const frames = Math.floor(steps / KEEP) + 1;
  const tracks = new Map(setup.bodies.map(({ id }) => [id, new Float32Array(frames * 3)]));
  for (; step <= steps; step++) {
    if (step % KEEP === 0) {
      for (const [id, track] of tracks) {
        const body = bodyOf(id);
        const { x, y } = body.getPosition();
        track.set([x * SCALE, y * SCALE, (body.getAngle() * 180) / Math.PI], (step / KEEP) * 3);
      }
    }
    for (const body of setup.bodies) {
      if (body.fixed || Math.round((body.at ?? 0) * STEPS) !== step) continue;
      const made = bodyOf(body.id);
      made.setDynamic();
      made.setLinearVelocity(new Vec2((body.vx ?? 0) / SCALE, (body.vy ?? 0) / SCALE));
      made.setAngularVelocity(((body.spin ?? 0) * Math.PI) / 180);
    }
    world.step(1 / STEPS, 10, 8);
  }
  return { tracks, impacts, frames };
};

/**
 * Real falling, bouncing, stacking and swinging. The whole simulation runs once, the first time it
 * is needed, and is then only looked up, so frames can render in any order. Call it outside the
 * component. The same setup always gives the same result.
 * @capability physics
 * @preview physics
 * @example const fall = bakePhysics({ seconds: 4, bodies: [{ id: "floor", shape: { box: [1920, 80] }, x: 960, y: 1000, fixed: true }, { id: "ball", shape: { circle: 60 }, x: 900, y: 100, bounce: 0.6 }] })
 */
export const bakePhysics = (setup: PhysicsSetup): Bake => {
  validate(setup);
  let result: ReturnType<typeof simulate> | undefined;
  const baked = () => (result ??= simulate(setup));
  return {
    stateAt: (id, time) => {
      const { tracks, frames } = baked();
      const track = tracks.get(id);
      if (!track) throw new MotionStudioError(`No physics body "${id}". Bodies: ${[...tracks.keys()].join(", ")}.`);
      const place = Math.min(frames - 1, Math.max(0, (finite(time, "physics time") * STEPS) / KEEP));
      const before = Math.floor(place);
      const after = Math.min(frames - 1, before + 1);
      const value = (part: number) => {
        const [a, b] = [track[before * 3 + part] ?? 0, track[after * 3 + part] ?? 0];
        return a + (b - a) * (place - before);
      };
      return { x: value(0), y: value(1), angle: value(2) };
    },
    impacts: (minimumSpeed = 200) => baked().impacts.filter(({ speed }) => speed >= minimumSpeed),
  };
};
