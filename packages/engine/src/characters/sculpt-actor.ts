import {
  AlwaysStencilFunc, Color, DirectionalLight, DoubleSide, EqualStencilFunc, Group, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  NeutralToneMapping, OrthographicCamera, PCFShadowMap, PMREMGenerator, ReplaceStencilOp, Scene, Vector3, WebGLRenderer, type BufferGeometry, type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { tint } from "../core/color";
import { lipsOf, yawOf } from "./anchors";
import type { CharacterDesign } from "./design";
import { bendArm, bendLeg, limbsOf } from "./limbs";
import type { Point, Pose } from "./pose";
import { sheet, type SculptedModel } from "./sculpt-model";
import { radians } from "./turn";

/** Every sculpted character of a picture is drawn by this one, one after the other. A browser allows only a few of them. */
let studio: { gl: WebGLRenderer; room: Texture } | undefined;
const studioOf = () => {
  if (studio) return studio;
  const gl = new WebGLRenderer({ antialias: true, alpha: true, stencil: true });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  gl.toneMapping = NeutralToneMapping;
  gl.setPixelRatio(1);
  const maker = new PMREMGenerator(gl);
  const room = maker.fromScene(new RoomEnvironment(), 0.04).texture;
  maker.dispose();
  studio = { gl, room };
  return studio;
};

const within = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const soft = (value: number) => { const t = within(value); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The part of the drawing that the picture covers, in drawing units from the feet. Up is negative, as everywhere on a stage. */
export interface Frame { left: number; top: number; width: number; height: number }
export const frameOf = (design: CharacterDesign, { body }: ReturnType<typeof limbsOf>["joints"]): Frame => {
  const half = body.reach + body.shoulderX + 150;
  const top = body.crown - 210 * design.proportions.head - 60;
  return { left: -half, top, width: half * 2, height: 110 - top };
};

export interface HandState {
  /** Degrees that the hand trails behind its own movement. */
  drag: number;
  /** Holds something: then the hand, or its fingers, belong in front of that thing. */
  holds: boolean;
}

const LONG = { hold: true, grip: true, carry: true, pinch: true, palm: true } as const;
export const closes = (shape: Pose["shapeL"]): shape is keyof typeof LONG => Object.hasOwn(LONG, shape);

/** Moves the points of a straight limb, 100 long, onto a curve in space. */
const bendAlong = (rest: BufferGeometry, bent: BufferGeometry, from: Vector3, over: Vector3, to: Vector3) => {
  const [place, normal] = [rest.getAttribute("position"), rest.getAttribute("normal")];
  const [newPlace, newNormal] = [bent.getAttribute("position"), bent.getAttribute("normal")];
  const [at, along, side, front, out] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const toViewer = new Vector3(0, 0, 1);
  let last = NaN;
  const straight = to.distanceTo(from);
  for (let i = 0; i < place.count; i++) {
    const t = place.getX(i) / 100;
    if (t !== last) {
      last = t;
      const u = within(t);
      at.set(0, 0, 0).addScaledVector(from, (1 - u) ** 2).addScaledVector(over, 2 * u * (1 - u)).addScaledVector(to, u * u);
      along.set(0, 0, 0).addScaledVector(from, 2 * u - 2).addScaledVector(over, 2 - 4 * u).addScaledVector(to, 2 * u);
      if (along.lengthSq() < 1e-6) along.subVectors(to, from);
      along.normalize();
      if (t < 0) at.addScaledVector(along, t * straight);
      side.crossVectors(toViewer, along);
      if (side.lengthSq() < 1e-4) side.set(0, 1, 0);
      side.normalize();
      front.crossVectors(along, side);
    }
    const [y, z] = [place.getY(i), place.getZ(i)];
    newPlace.setXYZ(i, at.x + side.x * y + front.x * z, at.y + side.y * y + front.y * z, at.z + side.z * y + front.z * z);
    out.set(0, 0, 0).addScaledVector(along, normal.getX(i)).addScaledVector(side, normal.getY(i)).addScaledVector(front, normal.getZ(i));
    newNormal.setXYZ(i, out.x, out.y, out.z);
  }
  newPlace.needsUpdate = newNormal.needsUpdate = true;
};

interface Limb { side: number; pieces: { rest: BufferGeometry; mesh: Mesh }[]; tip: Group; bySide: Group }

const RIM = 44;
const DEEP = 7;

/** One sculpted character on its own little stage. `pose` puts it in place, `draw` paints it on a canvas. */
export class SculptedActor {
  private readonly model: SculptedModel;
  private readonly design: CharacterDesign;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  private readonly key = new DirectionalLight("#FFF8F0", 2.35);
  private readonly all = new Group();
  private readonly hip = new Group();
  private readonly chest = new Group();
  private readonly neck = new Group();
  private readonly skull = new Group();
  private readonly hair = new Group();
  private readonly glasses = new Group();
  private readonly eyes: { side: number; ball: Group; iris: Group; glint: Group; upper: Group; lower: Group; brow: Group }[];
  private readonly moustache = new Group();
  private readonly tongue: Mesh | undefined;
  private readonly opening: Mesh;
  private readonly lips: Mesh;
  private readonly teeth: Mesh;
  private readonly lipColor: MeshPhysicalMaterial;
  private readonly arms: Limb[];
  private readonly legs: Limb[];
  private readonly own: { dispose: () => void }[] = [];

  constructor(model: SculptedModel, design: CharacterDesign) {
    this.model = model;
    this.design = design;
    this.scene.add(this.all, this.key, this.key.target);
    const rim = new DirectionalLight("#DCE8FF", 1.1);
    rim.position.set(700, 500, -900);
    const fill = new DirectionalLight("#E9EEFF", 0.45);
    fill.position.set(800, 100, 900);
    this.scene.add(rim, fill, new HemisphereLight("#FFFFFF", "#C9A88E", 0.75));
    this.scene.environmentIntensity = 0.34;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.normalBias = 2.2;
    this.key.shadow.bias = -0.0006;

    this.all.add(this.hip, this.neck);
    this.hip.add(this.chest);
    this.neck.add(this.skull);
    this.skull.add(this.hair, this.glasses, this.moustache);
    const { headHeight } = design.proportions;
    this.skull.position.y = 4 + 124 * headHeight;
    this.neck.scale.setScalar(design.proportions.head);
    this.hair.matrixAutoUpdate = false;
    for (const name of model.parts.keys()) {
      if (name.startsWith("torso_")) this.put(name, this.chest);
      else if (name.startsWith("glasses_")) this.put(name, this.glasses);
      else if (name === "moustache") this.put(name, this.moustache);
      else if (name === "head_hair" || name.startsWith("head_tie") || name.startsWith("head_bead") || name.startsWith("head_pencil")) this.put(name, this.hair);
      else if (name.startsWith("head_")) this.put(name, this.skull);
    }

    this.eyes = [-1, 1].map((side) => {
      const [ball, iris, glint, upper, lower, brow] = [new Group(), new Group(), new Group(), new Group(), new Group(), new Group()];
      this.skull.add(ball, brow);
      ball.add(iris, glint, upper, lower);
      this.put("eye_white", ball);
      this.put("eye_iris", iris);
      this.put("eye_glint", glint);
      this.put("eye_lid_upper", upper);
      this.put("eye_lash", upper);
      this.put("eye_lid_lower", lower);
      this.put("brow", brow);
      return { side, ball, iris, glint, upper, lower, brow };
    });

    // The opening of the mouth: dark, and marked, so that the skin does not cover it and nothing of its inside comes out.
    const dark = new MeshBasicMaterial({ color: "#3A0B1C", stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp });
    const inside = { stencilWrite: true, stencilRef: 1, stencilFunc: EqualStencilFunc, depthTest: false, depthWrite: false } as const;
    this.opening = this.make(sheet(DEEP, RIM), dark, -10);
    this.tongue = this.put("mouth_tongue", this.skull);
    if (this.tongue) {
      this.tongue.material = this.keep(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, ...inside }));
      this.tongue.renderOrder = -9;
      this.tongue.castShadow = this.tongue.receiveShadow = false;
    }
    this.teeth = this.make(sheet(DEEP, RIM), new MeshPhysicalMaterial({ color: "#FFFDF6", roughness: 0.3, side: DoubleSide, ...inside }), -8);
    this.lipColor = new MeshPhysicalMaterial({ roughness: 0.5 });
    this.lips = this.make(sheet(RIM * 2 + 1, 9, true), this.lipColor, 0);

    const limb = (side: number, pieces: string[], tips: string[], parent = this.all): Limb => {
      const [tip, bySide] = [new Group(), new Group()];
      tip.matrixAutoUpdate = false;
      parent.add(tip, bySide);
      for (const name of tips) this.put(name, tip);
      return {
        side, tip, bySide,
        pieces: pieces.flatMap((name) => {
          const mesh = this.put(name, parent);
          if (!mesh) return [];
          const rest = mesh.geometry;
          mesh.geometry = this.keep(rest.clone());
          return [{ rest, mesh }];
        }),
      };
    };
    this.arms = [-1, 1].map((side) => {
      const made = limb(side, ["arm_skin", "arm_sleeve"], ["wrist_cuff", "wrist_shirt"]);
      for (const name of model.parts.keys()) if (name.startsWith("hand_")) this.put(name, made.bySide);
      return made;
    });
    this.legs = [-1, 1].map((side) => {
      const made = limb(side, ["leg_skin", "leg_cloth"], []);
      for (const name of model.parts.keys()) if (name.startsWith("shoe_")) this.put(name, made.bySide);
      return made;
    });
  }

  private keep<T extends { dispose: () => void }>(thing: T): T {
    this.own.push(thing);
    return thing;
  }

  private put(name: string, parent: Group): Mesh | undefined {
    const part = this.model.parts.get(name);
    if (!part) return undefined;
    const mesh = new Mesh(part.geometry, part.material);
    mesh.name = name;
    mesh.castShadow = !part.material.transparent && part.material.type !== "MeshBasicMaterial";
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  private make(geometry: BufferGeometry, material: MeshBasicMaterial | MeshPhysicalMaterial, order: number): Mesh {
    const mesh = new Mesh(this.keep(geometry), this.keep(material));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.receiveShadow = order === 0;
    this.skull.add(mesh);
    return mesh;
  }

  /** Lips, teeth and tongue, from the same numbers that the drawn mouth is made of. */
  private speak(pose: Pose) {
    const { mouthWidth: w, mouthOpen: open, smile } = pose;
    const { design, model } = this;
    const middle = -lipsOf({ ...pose, nod: 0, mouthShift: 0, facing: 0, turn: 0 }, design).y;
    const shift = pose.mouthShift;
    const corner = smile * 15;
    const wide = open >= 2.4;
    const [upper, lower] = [-(smile * 11 - open * 0.12), -(smile * 11 - open * 0.12) - open * 1.75 * 0.82];
    const round = open * 0.55 * (1 - Math.max(0, smile) * 0.75);
    const quad = (a: number, b: number, c: number, t: number) => a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t * t;
    const cube = (a: number, b: number, c: number, d: number, t: number) => a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3;
    // A closed mouth is one line, slightly raised at one end when it is skewed.
    const bow = wide ? upper : -smile * 24;
    const above = (t: number): Point => ({ x: quad(-w, 0, w, t), y: quad(corner, bow, wide ? corner : corner * (1 - shift * 0.03), t) });
    const below = (t: number): Point => {
      if (!wide) return above(t);
      const [half, side] = t < 0.5 ? [t * 2, -1] : [2 - t * 2, 1];
      return { x: side * cube(w, w + round, w * 0.55, 0, half), y: cube(corner, corner - open * 0.75, lower, lower, half) };
    };
    const skin = (x: number, y: number) => model.face(x + shift, y + middle);

    this.opening.visible = this.teeth.visible = wide;
    if (this.tongue) this.tongue.visible = wide && open > 9;
    if (wide) {
      const tooth = Math.max(pose.teeth, smile > 0.8 ? 1 : 0) * Math.min(17, open * 0.9);
      this.teeth.visible = tooth > 2;
      const [hole, holeOut] = [this.opening.geometry.getAttribute("position"), this.opening.geometry.getAttribute("normal")];
      const [white, whiteOut] = [this.teeth.geometry.getAttribute("position"), this.teeth.geometry.getAttribute("normal")];
      for (let r = 0; r < DEEP; r++) {
        for (let c = 0; c < RIM; c++) {
          const [t, down] = [c / (RIM - 1), r / (DEEP - 1)];
          const [a, b] = [above(t), below(t)];
          const [x, y] = [mix(a.x, b.x, down), mix(a.y, b.y, down)];
          hole.setXYZ(r * RIM + c, x + shift, y + middle, skin(x, y) + 0.4);
          holeOut.setXYZ(r * RIM + c, 0, 0, 1);
          // The row of teeth hangs from the upper lip. It is a little rounded, and darker where the lip shades it.
          const edge = a.y + 5 - (tooth + 5) * down * (1 - 0.35 * (2 * t - 1) ** 4);
          white.setXYZ(r * RIM + c, a.x + shift, edge + middle, skin(a.x, a.y) - 6);
          const bulge = new Vector3((2 * t - 1) * 0.55, -0.55 + 1.0 * down, 1).normalize();
          whiteOut.setXYZ(r * RIM + c, bulge.x, bulge.y, bulge.z);
        }
      }
      for (const part of [hole, holeOut, white, whiteOut]) part.needsUpdate = true;
      if (this.tongue) {
        const y = -(lower / 0.82 * -1) * (0.98 - pose.tongue * 0.14);
        this.tongue.position.set(shift, y + middle - open * 0.05, skin(0, 0) - 26);
        this.tongue.scale.set(w * 0.74, open * 1.12, 22);
      }
    }
    // One soft line round the opening. When the mouth is shut its two halves lie on each other, thin and dark.
    const [place, out] = [this.lips.geometry.getAttribute("position"), this.lips.geometry.getAttribute("normal")];
    const total = RIM * 2;
    const point = (i: number): Vector3 => {
      const at = ((i % total) + total) % total;
      const { x, y } = at < RIM ? above(at / (RIM - 1)) : below(1 - (at - RIM) / (RIM - 1));
      return new Vector3(x + shift, y + middle, skin(x, y));
    };
    const parted = within((open - 1) / 9);
    const [ahead, side, front] = [new Vector3(), new Vector3(), new Vector3()];
    for (let r = 0; r <= total; r++) {
      const t = (r % total) / RIM;
      const at = point(r);
      ahead.subVectors(point(r + 2), point(r - 2));
      if (ahead.lengthSq() < 1e-4) ahead.set(1, 0, 0);
      ahead.normalize();
      side.crossVectors(new Vector3(0, 0, 1), ahead).normalize();
      front.crossVectors(ahead, side);
      const along = t < 1 ? t : 2 - t;
      const fullness = Math.sin(Math.PI * within(along * 0.92 + 0.04)) ** 0.5;
      const thick = mix(4.6, t < 1 ? 3.5 : 4.6, parted) * mix(0.55, 1, fullness);
      for (let s = 0; s < 9; s++) {
        const a = (s / 9) * Math.PI * 2;
        const way = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a) * 0.8);
        place.setXYZ(r * 9 + s, at.x + way.x * thick, at.y + way.y * thick, at.z + way.z * thick + 0.8);
        out.setXYZ(r * 9 + s, way.x, way.y, way.z);
      }
    }
    place.needsUpdate = out.needsUpdate = true;
    const { skin: skinColor, ink } = design.colors;
    this.lipColor.color = new Color(tint(tint(skinColor, ink, 0.72), tint(tint(skinColor, "#B23A48", 0.42), ink, 0.12), soft(parted * 1.4)));

    this.moustache.position.set(shift, middle + 18 + open * 0.2, model.face(shift, middle + 18) + 1);
    this.moustache.scale.y = 1 + smile * 0.18;
  }

  private look(pose: Pose) {
    const { face } = this.design;
    for (const { side, ball, iris, glint, upper, lower, brow } of this.eyes) {
      const [lid, lift] = side < 0 ? [pose.lidL, pose.browL] : [pose.lidR, pose.browR];
      const x = side * 50 * face.spacing;
      const open = Math.min(1, lid);
      ball.position.set(x, -4, 126 - 30 * face.eyes);
      ball.scale.set(33 * face.eyes, 41 * face.eyes * Math.max(1, Math.min(1.16, lid)), 30 * face.eyes);
      ball.rotation.y = side * 0.1;
      // Height of the edge of each lid, from -1 at the bottom of the eye to 1 at the top.
      const relaxed = 1 - (1 - open) * 1.65;
      const top = lid > 1 ? mix(0.84, 0.999, within((lid - 1) / 0.12)) : Math.min(0.84, relaxed);
      const cheek = Math.max(-0.93, -1 + pose.cheek * 0.62);
      const bottom = mix(cheek, Math.max(cheek, top + 0.02), soft((0.3 - open) / 0.22));
      upper.rotation.x = -Math.asin(top);
      lower.rotation.x = -Math.asin(bottom);
      // The pupil goes down with a drooping lid.
      const sag = open < 0.98 ? (relaxed - 1) * -0.16 : 0;
      const [across, down] = [Math.asin(within(pose.lookX * 0.46, -0.8, 0.8)) - side * 0.1, Math.asin(within(pose.lookY * 0.42 + sag, -0.8, 0.8))];
      iris.rotation.set(down, across, 0, "YXZ");
      // A small pupil in a wide eye. It is a little deeper then, or its edge would sink into the ball.
      const small = within((lid - 1.02) / 0.16);
      iris.scale.set(1 - 0.15 * small, 1 - 0.15 * small, 1 + 0.07 * small);
      glint.scale.setScalar(1 + 0.07 * small);
      glint.rotation.set(down * 0.8, across * 0.85, 0, "YXZ");

      const y = 58 + Math.min(lift, 24) + (face.eyes - 1) * 30;
      brow.position.set(x, y, this.model.face(x, y) + 3);
      brow.rotation.set(-0.12, side * 0.3, side * Math.atan((pose.browAngle * 0.9) / 31), "YXZ");
      brow.scale.x = side;
    }
    const up = Math.max(0, pose.glasses);
    const capped = this.design.outfit.hat === "cap";
    this.glasses.position.set(0, up * (capped ? 128 : 108) * this.design.proportions.headHeight + Math.min(0, pose.glasses) * 34, up * (capped ? 34 : 6) + Math.min(0, pose.glasses) * -8);
    this.glasses.rotation.x = -up * 0.3;
  }

  pose(pose: Pose, hands: readonly [HandState, HandState], { hair, press }: { hair: number; press: number }) {
    const { design } = this;
    const { joints, arms, legs } = limbsOf(pose, design);
    const { body, hip, yaw, neck } = joints;
    const { proportions: p } = design;
    const [ahead, across] = [Math.sin(yaw), Math.cos(yaw)];
    const headYaw = yawOf(pose);

    this.hip.position.set(hip.x, -hip.y, 0);
    this.hip.rotation.z = -radians(pose.lean);
    this.chest.rotation.y = yaw + pose.turn * 0.1 * across;
    this.neck.position.set(neck.x, -neck.y, across * 6);
    this.neck.rotation.z = -radians(pose.lean * 0.5 + pose.headTilt);
    this.skull.rotation.set(Math.asin(within(pose.nod * 0.2, -0.5, 0.5)), headYaw, 0, "YXZ");
    // The hair leans about the crown, as a jelly would, and gives way a little.
    const lean = Math.tan(radians(hair)) * 0.7;
    this.hair.matrix.set(1 + Math.max(0, press) * 0.05, lean, 0, -lean * 60, 0, 1 - Math.max(-0.2, press) * 0.09, 0, 60 * Math.max(-0.2, press) * 0.09, 0, 0, 1, 0, 0, 0, 0, 1);
    this.hair.matrixWorldNeedsUpdate = true;
    this.speak(pose);
    this.look(pose);

    const size = 0.4 + 0.6 * p.limbs;
    const middle = { x: neck.x, y: neck.y - (4 + 124 * p.headHeight) * p.head };
    /** How far in front a hand must be, so that it lies on the chest or the cheek instead of inside. */
    const clear = (at: Point, room: number) => {
      const chestY = hip.y - 105 * p.bodyHeight;
      const [wide, deep] = [Math.hypot(126 * across, 88 * ahead) * p.bodyWidth + p.belly * 20, Math.hypot(88 * across, 122 * ahead) * p.bodyWidth + 12 + p.belly * 40];
      const over = (x: number, y: number, rx: number, ry: number, rz: number, power: number) => {
        const far = Math.abs((at.x - x) / (rx + room)) ** power + Math.abs((at.y - y) / (ry + room)) ** power;
        return far >= 1 ? 0 : (rz + room) * (1 - far) ** (1 / power);
      };
      return Math.max(over(hip.x + (neck.x - hip.x) * 0.5, chestY, wide, 118 * p.bodyHeight, deep, 3), over(middle.x, middle.y, 141 * p.head * p.headWidth, 128 * p.head * p.headHeight, 128 * p.head, 2.2));
    };

    this.arms.forEach((limb, i) => {
      const [arm, state] = [arms[i], hands[i]];
      if (!arm || !state) return;
      const { side, shoulder, hand, exact, tucked, bend: elbow } = arm;
      const [shape, tilt, aim] = side < 0 ? [pose.shapeL, pose.tiltL, pose.aimL] : [pose.shapeR, pose.tiltR, pose.aimR];
      const { control, end, aside } = bendArm({ shoulder, hand, side, reach: body.reach, yaw, exact, design, ...(elbow === undefined ? {} : { bend: elbow }) });
      const depth = -side * body.shoulderX * ahead;
      /** 1 for the arm on the side of the viewer once the body is turned. All of it passes outside the body. */
      const beside = within(-side * ahead * 2.5);
      const angle = Math.atan2(end.y - control.y, end.x - control.x);
      const palm = { x: end.x + Math.cos(angle) * 34 * size, y: end.y + Math.sin(angle) * 34 * size };
      const front = tucked ? depth * 1.05 : Math.max(mix(depth * 0.55 + 16, depth * 1.15 + 10, beside), clear(palm, 24 * size), clear(end, 24 * p.limbs) * 0.96);
      const start = depth + 14 * beside;
      const loose = tucked ? depth : mix(depth, front, 0.42) + (Math.abs(control.x) < 90 ? 24 : 0);
      // How deep the bend must be for the arm to miss the body a quarter, half and three quarters of the way along.
      const outside = [0.25, 0.5, 0.75].map((t) => {
        const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        const at = { x: a * shoulder.x + b * control.x + c * end.x, y: a * shoulder.y + b * control.y + c * end.y };
        return (clear(at, 24 * p.limbs + 8) - a * start - c * front) / b;
      });
      const bend = mix(loose, Math.max(loose, ...outside), beside);
      const [from, over, to] = [new Vector3(shoulder.x, -shoulder.y, start), new Vector3(control.x, -control.y, bend), new Vector3(end.x, -end.y, front)];
      for (const { rest, mesh } of limb.pieces) bendAlong(rest, mesh.geometry, from, over, to);
      const along = to.clone().sub(over).normalize();
      const across2 = new Vector3(0, 0, 1).cross(along).normalize();
      limb.tip.matrix.copy(new Matrix4().makeBasis(along, across2, along.clone().cross(across2)).setPosition(to));
      limb.tip.matrixWorldNeedsUpdate = true;

      const closed = closes(shape);
      const degrees = (angle * 180) / Math.PI;
      limb.bySide.position.set(palm.x, -palm.y, front + 4);
      if (closed) {
        const away = aim === "free" ? (Math.cos(angle) < 0 ? -1 : 1) : aim < 0 ? -1 : 1;
        const steep = (Math.atan2(end.y - control.y, Math.abs(end.x - control.x)) * 180) / Math.PI;
        const level = within(steep * 0.35, -26, 26) * (aim === "free" ? 1 : 0.3) + away * tilt;
        limb.bySide.scale.set(away, 1, 1);
        limb.bySide.rotation.z = -away * radians(level);
      } else {
        const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
        const straighten = shape === "point" ? exact * (((Math.atan2(dy, dx) * 180) / Math.PI - degrees + 540) % 360 - 180) : 0;
        const up = shape === "thumb" || aside > 0.5 ? (Math.abs(degrees) > 90 ? -1 : 1) : side;
        limb.bySide.scale.set(1, up, 1);
        limb.bySide.rotation.z = -radians(degrees + state.drag * (1 - exact) + straighten);
      }
      // Models have no hand of their own for small things.
      const own = shape === "pinch" ? "hold" : shape;
      for (const part of limb.bySide.children) part.visible = part.name === `hand_${own}` || part.name === `hand_${own}_back` || part.name === `hand_${own}_front`;
    });

    const stride = Math.sign(pose.heading || yaw) * Math.max(Math.abs(ahead), Math.abs(pose.heading) * 0.95);
    this.legs.forEach((limb, i) => {
      const leg = legs[i];
      if (!leg) return;
      const { ankle, knee, forward } = bendLeg({ ...leg, design });
      const depth = -leg.side * body.hipX * stride;
      const [from, to] = [new Vector3(leg.hip.x, -leg.hip.y, depth), new Vector3(ankle.x, -ankle.y, depth)];
      for (const { rest, mesh } of limb.pieces) bendAlong(rest, mesh.geometry, from, new Vector3(knee.x, -knee.y, depth + 8), to);
      limb.bySide.position.set(leg.foot.x, -leg.foot.y, depth);
      limb.bySide.rotation.y = radians(leg.side * 34 * (1 - Math.abs(forward)) + forward * 86 - 90);
    });
  }

  /** `part` "front" paints only hands that lie over the thing they hold, "back" everything else. */
  draw(canvas: HTMLCanvasElement, frame: Frame, part: "back" | "front", hands: readonly [HandState, HandState]) {
    const { gl, room } = studioOf();
    const paint = canvas.getContext("2d");
    if (!paint) return;
    const { width, height } = canvas;
    const { camera, key, scene } = this;
    scene.environment = room;
    camera.left = frame.left;
    camera.right = frame.left + frame.width;
    camera.top = -frame.top;
    camera.bottom = -frame.top - frame.height;
    camera.position.z = 2000;
    camera.updateProjectionMatrix();
    const centre = -frame.top - frame.height / 2;
    key.target.position.set(0, centre, 0);
    key.position.set(-620, centre + 1050, 1150);
    const reach = Math.hypot(frame.width, frame.height) / 2;
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 300, far: 3200 });
    key.shadow.camera.updateProjectionMatrix();

    const over = this.arms.flatMap(({ bySide }, i) => (hands[i]?.holds ? bySide.children.filter(({ name }) => !name.endsWith("_back")) : []));
    const hidden = new Set<object>();
    scene.traverse((node) => {
      if (node instanceof Mesh && node.visible && over.includes(node) !== (part === "front")) hidden.add(node);
    });
    for (const node of hidden) (node as Mesh).visible = false;
    // The buffer only ever grows: a new size costs more than the picture.
    const size = gl.getDrawingBufferSize(new Vector3() as never) as unknown as { x: number; y: number };
    if (size.x < width || size.y < height) gl.setSize(Math.max(size.x, width), Math.max(size.y, height), false);
    gl.setViewport(0, 0, width, height);
    gl.render(scene, camera);
    paint.clearRect(0, 0, width, height);
    paint.drawImage(gl.domElement, 0, gl.domElement.height - height, width, height, 0, 0, width, height);
    for (const node of hidden) (node as Mesh).visible = true;
  }

  dispose() {
    for (const thing of this.own) thing.dispose();
    this.key.dispose();
  }
}
