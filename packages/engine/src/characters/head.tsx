import { brightness, tint } from "../core/color";
import type { CharacterDesign } from "./design";
import { stretch, type Paint } from "./paint";
import type { Point, Pose } from "./pose";
import { lipsOf, yawOf } from "./anchors";
import { hairStyles, sideLocks } from "./hair";
import { around, backMove, bend, bendAll, hairMove } from "./turn";

const WHITE = "#FFFDF7";

const Eye = ({ x, y, rx, height, lid, cheek, look, id, paint }: {
  x: number; y: number; rx: number; height: number; lid: number; cheek: number; look: Point; id: string; paint: Paint;
}) => {
  const ry = height * Math.max(1, lid);
  const size = height / 41;
  const open = Math.min(1, lid);
  const top = -ry + (1 - open) * ry * 1.65;
  const bottom = ry - cheek * ry * 0.62;
  if (bottom - top < 12) {
    const bow = cheek > 0.4 ? -24 : 16;
    return <path d={`M ${x - rx} ${y + 6} Q ${x} ${y + 6 + bow} ${x + rx} ${y + 6}`} {...paint.stroke} />;
  }
  const lidCurve = 10 * (1 - open);
  // The visible part of the eyeball, between the two lids.
  const edge = (h: number) => rx * Math.sqrt(Math.max(0, 1 - (h / ry) ** 2));
  // A lid that is out of the way does not cut at all, so the outline stays round.
  const above = open < 0.98 ? top : top - 12;
  const below = cheek > 0.05 ? bottom : bottom + 12;
  const clip = `M ${-rx - 12} ${above} Q 0 ${above - lidCurve} ${rx + 12} ${above} L ${rx + 12} ${below} Q 0 ${below - cheek * 20} ${-rx - 12} ${below} Z`;
  const pupil = { x: look.x * rx * 0.42, y: look.y * ry * 0.42 + (top + bottom) * 0.18 };
  const wide = lid > 1.15;
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}><path d={clip} /></clipPath>
      <clipPath id={`${id}-ball`}><ellipse rx={rx} ry={ry} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <ellipse rx={rx} ry={ry} fill={WHITE} />
        <g clipPath={`url(#${id}-ball)`}>
          <ellipse cx={pupil.x} cy={pupil.y} rx={18 * size} ry={(wide ? 15 : 20) * size} fill={paint.ink} />
          <circle cx={pupil.x + 6 * size} cy={pupil.y - 8 * size} r={(wide ? 5 : 6.5) * size} fill={WHITE} />
        </g>
        <ellipse rx={rx} ry={ry} fill="none" stroke={paint.outline.stroke} strokeWidth={7} />
      </g>
      {open < 0.98 ? <path d={`M ${-edge(top) - 5} ${top} Q 0 ${top - lidCurve} ${edge(top) + 5} ${top}`} {...paint.stroke} /> : null}
      {cheek > 0.05 ? <path d={`M ${-edge(bottom) - 2} ${bottom} Q 0 ${bottom - cheek * 20} ${edge(bottom) + 2} ${bottom}`} {...paint.stroke} strokeWidth={7} /> : null}
    </g>
  );
};

/** Also used on its own, over a picture of a character. */
export const Mouth = ({ pose, id, paint }: {
  pose: Pick<Pose, "mouthWidth" | "mouthOpen" | "smile" | "mouthShift" | "teeth" | "tongue">; id: string; paint: Paint;
}) => {
  const { mouthWidth: w, mouthOpen: open, smile } = pose;
  const corner = -smile * 15;
  const upper = smile * 11 - open * 0.12;
  if (open < 3) {
    return <path d={`M ${-w} ${corner} Q 0 ${smile * 24} ${w} ${corner * (1 - pose.mouthShift * 0.03)}`} {...paint.stroke} />;
  }
  const lower = upper + open * 1.75;
  const round = open * 0.55 * (1 - Math.max(0, smile) * 0.75);
  const d = `M ${-w} ${corner} Q 0 ${upper} ${w} ${corner} C ${w + round} ${corner + open * 0.75} ${w * 0.55} ${lower * 0.82} 0 ${lower * 0.82} C ${-w * 0.55} ${lower * 0.82} ${-w - round} ${corner + open * 0.75} ${-w} ${corner} Z`;
  // A broad smile always shows its teeth.
  const teeth = Math.max(pose.teeth, smile > 0.8 ? 1 : 0) * Math.min(17, open * 0.9);
  const teethEdge = corner + teeth * 0.5;
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill="#5A1230" />
      <g clipPath={`url(#${id})`}>
        {open > 9 ? <ellipse cy={lower * (0.98 - pose.tongue * 0.14)} rx={w * 0.7} ry={open * 0.62} fill="#F0718A" /> : null}
        {teeth > 2 ? <path d={`M ${-w} ${corner - 8} Q 0 ${upper - 8} ${w} ${corner - 8} L ${w} ${teethEdge} Q 0 ${upper + teeth} ${-w} ${teethEdge} Z`} fill={WHITE} /> : null}
      </g>
      <path d={d} {...paint.stroke} />
    </g>
  );
};

/** A nose seen from the side stands out from the face, whichever shape it has from the front. */
const SIDE_NOSES: Record<CharacterDesign["face"]["nose"], string> = {
  round: "M 2 22 C 12 22 27 28 26 42 C 25 56 6 58 -8 52",
  button: "M 4 26 C 10 30 21 34 20 44 C 19 54 6 56 -6 52",
  broad: "M 5 20 C 12 28 28 34 27 46 C 26 58 6 60 -10 52",
  long: "M 6 10 C 14 22 36 36 32 47 C 28 56 10 55 -6 50",
};

const Nose = ({ shape, skin, turn, paint }: { shape: CharacterDesign["face"]["nose"]; skin: string; turn: number; paint: Paint }) => {
  if (Math.abs(turn) > 0.42) {
    return <path transform={`scale(${turn < 0 ? -1 : 1} 1)`} d={SIDE_NOSES[shape]} {...paint.stroke} strokeWidth={8} fill={shape === "round" ? tint(skin, "#E4572E", 0.22) : skin} />;
  }
  if (shape === "round") return <ellipse cy={44} rx={21} ry={16} fill={tint(skin, "#E4572E", 0.22)} {...paint.outline} />;
  if (shape === "button") return <path d="M -13 42 Q 0 58 13 42" {...paint.stroke} strokeWidth={8} />;
  if (shape === "broad") return <path d="M -22 36 C -32 52 -18 58 -9 51 Q 0 60 9 51 C 18 58 32 52 22 36" {...paint.stroke} strokeWidth={8} />;
  return <path transform={`scale(${turn < 0 ? -1 : 1} 1)`} d="M -7 4 C 14 22 28 40 18 50 C 10 58 -4 56 -11 48" {...paint.stroke} strokeWidth={8} fill={skin} />;
};

/** Seen from the front: the peak follows the face, the crown stays. */
const Cap = ({ x, y, wide, tall, color, paint }: { x: number; y: number; wide: number; tall: number; color: string; paint: Paint }) => {
  const peak = `M ${x - 122 * wide} ${-72 * tall + y} C ${x - 116 * wide} ${-128 * tall + y} ${x - 62 * wide} ${-150 * tall + y} ${x} ${-150 * tall + y} C ${x + 62 * wide} ${-150 * tall + y} ${x + 116 * wide} ${-128 * tall + y} ${x + 122 * wide} ${-72 * tall + y} C ${x + 84 * wide} ${-104 * tall + y} ${x + 44 * wide} ${-114 * tall + y} ${x} ${-114 * tall + y} C ${x - 44 * wide} ${-114 * tall + y} ${x - 84 * wide} ${-104 * tall + y} ${x - 122 * wide} ${-72 * tall + y} Z`;
  const edge = `M ${x - 118 * wide} ${-75 * tall + y} C ${x - 84 * wide} ${-105 * tall + y} ${x - 44 * wide} ${-115 * tall + y} ${x} ${-115 * tall + y} C ${x + 44 * wide} ${-115 * tall + y} ${x + 84 * wide} ${-105 * tall + y} ${x + 118 * wide} ${-75 * tall + y}`;
  return (
    <g>
      <path d={stretch("M -151 -60 C -164 -168 -96 -224 0 -224 C 96 -224 164 -168 151 -60 C 110 -104 60 -120 0 -120 C -60 -120 -110 -104 -151 -60 Z", wide, tall)} fill={color} {...paint.outline} />
      <path d={`M ${x * 0.6} ${-222 * tall} Q ${x * 1.1} ${-190 * tall} ${x} ${-152 * tall + y}`} fill="none" stroke={tint(color, WHITE, 0.16)} strokeWidth={5} />
      <path d={stretch("M -112 -150 C -92 -182 -62 -198 -34 -203", wide, tall)} fill="none" stroke={tint(color, WHITE, 0.2)} strokeWidth={12} strokeLinecap="round" />
      <circle cx={x * 0.6} cy={-224 * tall} r={9} fill={color} {...paint.outline} />
      <path d={peak} fill={tint(color, WHITE, 0.07)} {...paint.outline} />
      <path d={edge} fill="none" stroke={WHITE} strokeWidth={7} strokeLinecap="round" />
    </g>
  );
};

export interface HeadProps {
  pose: Pose; hair: number; press: number; id: string; design: CharacterDesign; paint: Paint;
}

/** Head around its middle, 0. */
export const Head = ({ pose, hair, press, id, design, paint }: HeadProps) => {
  const { face, colors, outfit, proportions } = design;
  const [wide, tall] = [proportions.headWidth, proportions.headHeight];
  const dark = tint(colors.skin, paint.ink, 0.22);
  const yaw = yawOf(pose);
  const [way, turned] = [Math.sign(yaw) || 1, Math.abs(Math.sin(yaw))];
  /** A point of the face, from its place seen straight on. */
  const onFace = (x: number, radius = 124) => around(x, radius * wide, yaw);
  const fx = onFace(0).x;
  const fy = pose.nod * 22;
  // The far eye narrows as the head turns away.
  const width = 33 * face.eyes;
  const spread = 50 * face.spacing;
  const [left, right] = [onFace(-spread), onFace(spread)];
  const narrow = (squeeze: number) => width * Math.min(1, 0.12 + 0.9 * squeeze);
  const [eyeL, eyeR] = [narrow(left.squeeze), narrow(right.squeeze)];
  const eyes = [
    { side: -1, x: left.x, rx: eyeL, squeeze: left.squeeze, lid: pose.lidL, lift: pose.browL },
    { side: 1, x: right.x, rx: eyeR, squeeze: right.squeeze, lid: pose.lidR, lift: pose.browR },
  // The far eye goes round the corner of the face.
  ].filter(({ squeeze }) => squeeze > 0.16);
  const look = { x: pose.lookX, y: pose.lookY };
  const eye = { height: 41 * face.eyes, cheek: pose.cheek, look, paint };
  const brow = (side: number, lift: number, x: number, squeeze: number) => {
    const half = 31 * Math.min(1, 0.25 + 0.75 * squeeze);
    // Kept below the fringe however high they go.
    const y = -58 + fy - Math.min(lift, 24) - (face.eyes - 1) * 30;
    // A positive angle lowers the inner ends: anger. A negative one raises them: worry.
    const inner = pose.browAngle * 0.9;
    const [from, to] = side < 0 ? [-inner, inner] : [inner, -inner];
    return `M ${x - half} ${y + from + 4} Q ${x} ${y - 13} ${x + half} ${y + to + 4}`;
  };
  const drawing = typeof design.hair === "function" ? design.hair : hairStyles[design.hair];
  const hairPaint = { hair: colors.hair, light: tint(colors.hair, WHITE, 0.2), ink: paint.outline.stroke, line: paint.outline.strokeWidth };
  const { back, front, side } = drawing(hairPaint);
  // Seen from further round, the side of the head shows: hair from the crown to the neck, and the ear.
  const aside = Math.min(1, Math.max(0, (turned - 0.16) / 0.12));
  const { top: crown = 182, back: rear = 156, nape = 74, coversEar = false, locks = 0 } = side ?? {};
  const behind = -way;
  const ear = behind * 139 * Math.cos(yaw);
  const edge = ear + (coversEar ? way * 34 : behind * 4);
  const outside = `M 0 ${-crown} C ${behind * rear * 0.62} ${-crown} ${behind * rear} ${-crown * 0.66} ${behind * rear} -12 C ${behind * rear} ${nape * 0.6} ${behind * rear * 0.93} ${nape} ${behind * rear * 0.74} ${nape}`;
  const cover = `${outside} L ${edge + behind * 6} ${nape} C ${edge + way * 4} ${nape * 0.5} ${edge} 20 ${edge} -14 C ${edge + way * 6} -66 ${way * 10} -112 ${way * 22} ${Math.min(-crown + 34, -70)} Z`;
  const sway = `scale(${wide} ${tall}) translate(0 -50) skewX(${-hair}) scale(${1 + press * 0.12} ${1 - press * 0.45}) translate(0 50)`;
  // The far temple falls back behind the fringe. Hair fills the corner, or the room would show through it.
  const temple = aside > 0 && outfit.hat === "none" && design.hair !== "none" && crown > 150
    ? bend(`M ${way * 20} -150 L ${way * 120} -140 L ${way * 146} -100 L ${way * 146} -78 L ${way * 20} -70 Z`, hairMove(yaw, locks > 0))
    : null;
  // The chin moves to the front of the face, and the back of the head rises to the neck.
  const chin = 34 * Math.sin(yaw);
  const [jawR, jawL] = [way > 0 ? 78 : 78 - 34 * turned, way > 0 ? 78 - 34 * turned : 78];
  const skull = stretch(`M 0 -135 C 92 -135 141 -80 141 -4 C 141 ${jawR} ${92 + chin} 124 ${chin} 124 C ${-92 + chin} 124 -141 ${jawL} -141 -4 C -141 -80 -92 -135 0 -135`, wide, tall);
  const round = (d: string) => bend(d, (x) => around(x, 143 * wide, yaw).x);
  const beard = round(stretch(
    `M -141 0 C -150 96 -100 168 0 172 C 100 168 150 96 141 0 C 126 20 122 44 98 ${52 + fy} C 74 ${66 + fy} 66 ${108 + fy} 0 ${110 + fy} C -66 ${108 + fy} -74 ${66 + fy} -98 ${52 + fy} C -122 44 -126 20 -141 0 Z`,
    wide, tall,
  ));
  const moustache = face.facialHair === "moustache";
  const boxed = face.facialHair === "boxed";
  const goatee = face.facialHair === "goatee";
  const trimmed = boxed || goatee;
  const { x: mouthX, y: mouthY } = lipsOf(pose, design);
  const pursed = Math.max(0.5, Math.min(1, 0.2 + 0.85 * Math.cos(yaw)));
  // The beard is laid out seen from the front and then bent round the jaw.
  const front0 = pose.mouthShift;
  const lip = mouthY - 22 * tall;
  // A thin band along the jaw, close to the skin, so the cheeks and the area round the mouth stay clear.
  const jaw = `M ${-141 * wide} 4 C ${-139 * wide} ${84 * tall} ${-90 * wide} ${133 * tall} 0 ${133 * tall} C ${90 * wide} ${133 * tall} ${139 * wide} ${84 * tall} ${141 * wide} 4`;
  const stubble = round(`${jaw} L ${128 * wide} 4 C ${122 * wide} ${56 * tall} ${84 * wide} ${102 * tall} ${front0 + 34} ${107 * tall} Q ${front0} ${98 * tall} ${front0 - 34} ${107 * tall} C ${-84 * wide} ${102 * tall} ${-122 * wide} ${56 * tall} ${-128 * wide} 4 Z`);
  const beardColor = tint(colors.hair, colors.skin, 0.3);
  const gap = { top: mouthY - 14, bottom: Math.min(mouthY + 16 + pose.mouthOpen * 1.2, 122 * tall) };
  const tip = -pose.smile * 14;
  // Pale brows vanish on pale skin, so they get an outline.
  const pale = brightness(colors.hair) > 200;
  // Hair as dark or light as the skin would lose its brows, so those go darker.
  const contrast = Math.abs(brightness(colors.hair) - brightness(colors.skin));
  const browColor = !pale && contrast < 45 ? tint(colors.hair, paint.ink, 0.6) : colors.hair;
  const frame = face.glasses === "none" ? null : face.glasses;
  const shades = face.lenses === "dark";
  const capped = outfit.hat === "cap";
  // Pushed up they rest on the forehead or the cap. Slid down they show the eyes above them.
  const glassesY = pose.glasses > 0 ? pose.glasses * (capped ? -128 : -108) * tall : pose.glasses * -34;
  const earAt = (side: number) => (
    <g transform={`translate(${side * 139 * wide * Math.cos(yaw)} ${18 - fy * 0.5})`}>
      <ellipse rx={27} ry={31} fill={colors.skin} {...paint.outline} />
      <path d={`M ${side * 8} -11 Q ${-side * 8} 0 ${side * 5} 12`} fill="none" stroke={dark} strokeWidth={6} strokeLinecap="round" />
      {face.earrings === "hoops" ? (
        <g fill="none">
          <circle cx={side * 6} cy={50} r={21} stroke={paint.ink} strokeWidth={19} />
          <circle cx={side * 6} cy={50} r={21} stroke="#F4B942" strokeWidth={9} />
        </g>
      ) : null}
    </g>
  );
  return (
    <g>
      <g transform={sway}>{aside > 0 ? bendAll(back, backMove(yaw)) : back}</g>
      {[-1, 1].map((side) => <g key={side}>{earAt(side)}</g>)}
      {temple ? <path transform={sway} d={temple} fill={colors.hair} /> : null}
      <path d={skull} fill={colors.skin} {...paint.outline} />
      {turned > 0.3 ? <clipPath id={`${id}-skull`}><path d={skull} /></clipPath> : null}
      {face.facialHair === "beard" ? <path d={beard} fill={colors.hair} {...paint.outline} /> : null}
      {trimmed ? (
        <g {...(turned > 0.3 ? { clipPath: `url(#${id}-skull)` } : {})}>
          {boxed ? <path d={stubble} fill={beardColor} /> : (
            <path d={round(`M ${front0 - 34} ${104 * tall} Q ${front0} ${94 * tall} ${front0 + 34} ${104 * tall} C ${front0 + 36} ${126 * tall} ${front0 + 20} ${142 * tall} ${front0} ${144 * tall} C ${front0 - 20} ${142 * tall} ${front0 - 36} ${126 * tall} ${front0 - 34} ${104 * tall} Z`)} fill={colors.hair} {...paint.outline} />
          )}
          {boxed && turned < 0.35 ? <path d={jaw} fill="none" stroke={paint.outline.stroke} strokeWidth={paint.outline.strokeWidth} /> : null}
          {/* Skin around the mouth grows with it, so the lips never touch the beard. */}
          <ellipse cx={mouthX} cy={(gap.top + gap.bottom) / 2} rx={(pose.mouthWidth + 8) * pursed} ry={(gap.bottom - gap.top) / 2} fill={colors.skin} />
          <path
            d={round(`M ${front0 - 56} ${lip + 16 + tip * 0.5} Q ${front0 - 30} ${lip - 4} ${front0} ${lip + 1} Q ${front0 + 30} ${lip - 4} ${front0 + 56} ${lip + 16 + tip * 0.5}`)}
            fill="none" stroke={beardColor} strokeWidth={11} strokeLinecap="round"
          />
        </g>
      ) : null}
      {trimmed && turned > 0.3 ? <path d={skull} fill="none" {...paint.outline} /> : null}
      {face.freckles ? (
        <g transform={`translate(0 ${fy})`} fill={dark}>
          {[[-92, 44], [-78, 56], [-97, 62], [84, 44], [70, 56], [88, 62]].map(([x = 0, y = 0]) => {
            const { x: cx, squeeze } = onFace(x);
            return squeeze > 0.2 ? <circle key={`${x}${y}`} cx={cx} cy={y} r={4.2} /> : null;
          })}
        </g>
      ) : null}
      {eyes.map(({ side, x, rx, lid }) => (
        <Eye key={side} {...eye} x={x} y={4 + fy} rx={rx} lid={lid} id={`${id}-${side < 0 ? "l" : "r"}`} />
      ))}
      <g transform={`translate(${mouthX} ${mouthY}) scale(${pursed} 1)`}><Mouth pose={pose} id={`${id}-m`} paint={paint} /></g>
      {moustache ? (
        // Rides on the upper lip: lifts with a smile, droops with a frown.
        <path
          transform={`translate(${mouthX} ${mouthY - 18 - pose.mouthOpen * 0.2}) scale(${pursed * 0.94} 1)`}
          d={`M 0 -14 C 22 -30 52 -20 66 ${-4 + tip * 0.7} C 74 ${2 + tip} 84 ${2 + tip} 92 ${-6 + tip} C 90 18 54 26 0 8 C -54 26 -90 18 -92 ${-6 + tip} C -84 ${2 + tip} -74 ${2 + tip} -66 ${-4 + tip * 0.7} C -52 -20 -22 -30 0 -14 Z`}
          fill={colors.hair} {...paint.outline}
        />
      ) : null}
      <g transform={`translate(${onFace(0, 128).x} ${fy * 1.2})`}><Nose shape={face.nose} skin={colors.skin} turn={Math.sin(yaw)} paint={paint} /></g>
      {eyes.map(({ side, lift, x, squeeze }) => {
        const d = brow(side, lift, x, squeeze);
        return (
          <g key={side} fill="none" strokeLinecap="round">
            {pale ? <path d={d} stroke={paint.ink} strokeWidth={17 * face.brows + paint.line * 1.4} /> : null}
            <path d={d} stroke={browColor} strokeWidth={17 * face.brows} />
          </g>
        );
      })}
      <g transform={sway}>
        {outfit.pencil ? (
          <g transform={`translate(-104 -186) rotate(${-40 + hair * 0.8})`}>
            <path d="M -15 60 L -15 -56 L 0 -90 L 15 -56 L 15 60 Z" fill="#FF8C42" {...paint.outline} />
            <path d="M -15 -56 L 0 -90 L 15 -56 Z" fill="#FFE3C2" {...paint.outline} />
            <path d="M -5 -78 L 0 -90 L 5 -78 Z" fill={paint.ink} stroke={paint.ink} strokeWidth={5} strokeLinejoin="round" />
          </g>
        ) : null}
        {capped ? null : aside > 0 ? bendAll(front, hairMove(yaw, locks > 0)) : front}
        {aside > 0 && design.hair !== "none" ? (
          <g opacity={aside}>
            <path d={cover} fill={colors.hair} />
            <path d={outside} fill="none" {...paint.outline} />
            {coversEar ? <path d={`M ${edge + behind * 6} ${nape} C ${edge + way * 4} ${nape * 0.5} ${edge} 20 ${edge} -14`} fill="none" {...paint.outline} /> : null}
            <path d={`M ${behind * rear * 0.7} ${-crown * 0.62} Q ${behind * rear * 0.84} ${-crown * 0.4} ${behind * rear * 0.86} -20`} fill="none" stroke={hairPaint.light} strokeWidth={12} strokeLinecap="round" />
            {locks > 0 ? <g transform={`translate(${edge} 0)`}>{sideLocks(locks, rear * 0.95 - Math.abs(edge), way, hairPaint)}</g> : null}
          </g>
        ) : null}
      </g>
      {aside > 0 && !coversEar ? <g opacity={aside}>{earAt(behind)}</g> : null}
      {capped ? <Cap x={Math.sin(yaw) * 92 * wide} y={fy + 16} wide={wide} tall={tall} color={colors.hat} paint={paint} /> : null}
      {frame ? (
        <g {...paint.stroke} strokeWidth={paint.line * (shades ? 1 : 0.85)} transform={`translate(0 ${glassesY})`}>
          {/* The arms run back to the ears. The far one is hidden by the face. */}
          {eyes.map(({ side, x, rx }) => (
            side === way && turned > 0.3 ? null : <path key={side} d={`M ${x + side * (rx + 10)} ${fy} L ${side * 137 * wide * Math.cos(yaw)} 6`} />
          ))}
          {shades ? (
            <linearGradient id={`${id}-lens`} x1={0} y1={0} x2={0} y2={1}>
              <stop offset="0.25" stopColor="#1F1B2C" /><stop offset="1" stopColor="#6B4663" />
            </linearGradient>
          ) : null}
          {eyes.map(({ side, x, rx }) => {
            const half = rx + (frame === "aviator" ? 13 : 10);
            const [top, height] = [4 + fy - 45 * face.eyes, 90 * face.eyes];
            const lens = { fill: shades ? `url(#${id}-lens)` : "#FFFFFF", fillOpacity: shades ? 1 : frame === "aviator" ? 0.07 : 0.14 };
            return (
              <g key={side}>
                {frame === "aviator" ? (
                  <path
                    d={`M ${x - half} ${top + 12} Q ${x - half} ${top} ${x - half + 12} ${top} L ${x + half - 12} ${top} Q ${x + half} ${top} ${x + half} ${top + 12} L ${x + half - (side < 0 ? 9 : 0)} ${top + height * 0.72} Q ${x + half * 0.7} ${top + height} ${x} ${top + height} Q ${x - half * 0.7} ${top + height} ${x - half + (side > 0 ? 9 : 0)} ${top + height * 0.72} Z`}
                    {...lens}
                  />
                ) : <rect x={x - half} y={top} width={half * 2} height={height} rx={frame === "round" ? half : 14} {...lens} />}
                {shades ? <path d={`M ${x - half * 0.5} ${top + 34} L ${x - half * 0.05} ${top + 14}`} stroke={WHITE} strokeOpacity={0.55} strokeWidth={8} /> : null}
              </g>
            );
          })}
          {frame === "aviator" && eyes.length === 2 ? <path d={`M ${left.x + eyeL * 0.5} ${fy - 41 * face.eyes} L ${right.x - eyeR * 0.5} ${fy - 41 * face.eyes} M ${fx - 10} ${fy - 8} L ${fx + 10} ${fy - 8}`} /> : null}
        </g>
      ) : null}
    </g>
  );
};
