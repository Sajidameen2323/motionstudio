import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CACHE, ID, OUT, UserError } from "./paths.ts";

const TRACKER = path.resolve(import.meta.dirname, "../motion/track.py");
const HOME = path.join(CACHE, "mediapipe");
const MODEL = path.join(HOME, "pose_landmarker_heavy.task");
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task";
const PACKAGE = "mediapipe==1.5.0";
const windows = process.platform === "win32";
const OWN = path.join(HOME, windows ? "Scripts/python.exe" : "bin/python");

const starts = (file: string, args: string[]) => spawnSync(file, args, { stdio: "ignore", windowsHide: true, timeout: 180_000 }).status === 0;

/** The Python that has MediaPipe: the environment variable MEDIAPIPE_PYTHON, or the environment that `ms motion --setup` makes. */
export const findMediapipe = (): string | undefined => {
  const chosen = process.env.MEDIAPIPE_PYTHON?.trim();
  if (chosen) {
    if (starts(chosen, ["-c", "import mediapipe, cv2"])) return chosen;
    throw new UserError(`MEDIAPIPE_PYTHON is "${chosen}", which does not start or has no MediaPipe. Set it to the Python that has it.`);
  }
  return existsSync(OWN) && existsSync(MODEL) ? OWN : undefined;
};

/** Everything goes into one folder of the workspace. The Python of the user stays as it is, and deleting the folder undoes it. */
export const setupMotion = async (): Promise<string> => {
  if (findMediapipe()) return "Clips can be read already.";
  const run = (file: string, args: string[]) => {
    const { status, stderr } = spawnSync(file, args, { encoding: "utf8", windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    if (status !== 0) throw new UserError(`${path.basename(file)} ${args.slice(0, 3).join(" ")} failed: ${stderr?.trim().split("\n").slice(-3).join(" ") ?? "it does not start"}`);
  };
  mkdirSync(HOME, { recursive: true });
  if (!existsSync(OWN)) {
    const python = ["python3", "python", ...(windows ? ["py"] : [])].find((file) => starts(file, ["-c", "import sys, venv; sys.exit(sys.version_info < (3, 10))"]));
    if (!python) throw new UserError("Python 3.10 or later was not found. It is free: python.org.");
    run(python, ["-m", "venv", HOME]);
  }
  console.log("  Getting MediaPipe, about 150 MB...");
  run(OWN, ["-m", "pip", "install", "--only-binary", ":all:", "--disable-pip-version-check", "-q", PACKAGE]);
  if (!existsSync(MODEL)) {
    const answer = await fetch(MODEL_URL);
    if (!answer.ok) throw new UserError(`The model could not be downloaded: ${answer.status}. Try again later.`);
    // Under its own name only when it is whole.
    writeFileSync(`${MODEL}.part`, Buffer.from(await answer.arrayBuffer()));
    renameSync(`${MODEL}.part`, MODEL);
  }
  return `Clips can be read now. To undo it, delete ${HOME}`;
};

export interface MotionRequest { clip: string; name: string; from: number; to?: number | undefined; who?: number | undefined; facing?: string | undefined; swap: boolean; /** Goes up or down: rocks, stairs, a wall. */ climb?: boolean; /** Behind a table: the legs are not seen. */ seated?: boolean; /** A JSON file with the places of an arm that the reader cannot see. */ marks?: string | undefined }
interface Read { seconds: number; way: -1 | 0 | 1; missing: number; frames: number; crossed: number; /** Part of the time in which an arm is out of sight, 0 to 1. */ hidden: number; busy: "left" | "right"; steep: number; tall: number }

/** `{ "right": [{ "at": 1.2, "elbow": [410, 300], "wrist": [380, 210] }, ...] }`: seconds of the clip, and pixels of its picture. */
export const marksOf = (file: string): unknown => {
  if (!existsSync(file)) throw new UserError(`${file} does not exist.`);
  const isPoint = (value: unknown) => Array.isArray(value) && value.length === 2 && value.every((one) => typeof one === "number" && Number.isFinite(one));
  let marks: unknown;
  try { marks = JSON.parse(readFileSync(file, "utf8")); } catch { throw new UserError(`${file} is not valid JSON.`); }
  const wrong = (why: string) => new UserError(`${path.basename(file)}: ${why}. Write { "right": [{ "at": 1.2, "elbow": [410, 300], "wrist": [380, 210] }] }.`);
  if (typeof marks !== "object" || marks === null || Object.keys(marks).length === 0) throw wrong("no arm in it");
  for (const [side, list] of Object.entries(marks) as [string, unknown][]) {
    if (side !== "left" && side !== "right") throw wrong(`"${side}" is not left or right`);
    if (!Array.isArray(list) || list.length < 2) throw wrong(`${side} needs two marks or more`);
    let last = -1;
    for (const mark of list as ({ at?: unknown; elbow?: unknown; wrist?: unknown } | null)[]) {
      const { at, elbow, wrist } = mark ?? {};
      if (mark === null || typeof mark !== "object") throw wrong(`every mark of ${side} needs seconds, an elbow and a wrist`);
      if (typeof at !== "number" || at <= last) throw wrong(`the seconds of ${side} have to go up`);
      if (!isPoint(elbow) || !isPoint(wrist)) throw wrong(`${side} at ${at} needs an elbow and a wrist`);
      last = at;
    }
  }
  return marks;
};

/** What has to be looked at in the reading. */
export const motionFindings = ({ missing, frames, crossed, hidden, steep, tall }: Read): string[] => [
  ...(missing > frames * 0.1 ? [`The person was not seen in ${missing} of ${frames} pictures. What is between was guessed.`] : []),
  ...(crossed > 0 ? [`Left and right were mixed up in ${crossed} places and put right. Look whether each colour stays on its limb.`] : []),
  ...(hidden > 0.25 ? [`An arm is out of sight for ${Math.round(hidden * 100)}% of the time. What it does then was guessed.`] : []),
  ...(steep > 75 ? ["The person lies or turns over. That cannot be read well: use `move` with `spin`."] : []),
  ...(tall < 110 ? [`The person is only ${tall} pixels tall. A clip from closer reads better.`] : []),
];

/** Reads one person's movement out of a clip into `motions/<name>.json` of the project. */
export const readMotion = (directory: string, { clip, name, from, to, who, facing, swap, climb = false, seated = false, marks }: MotionRequest): { file: string; sheet: string; read: Read } => {
  if (!ID.test(name)) throw new UserError(`Name motions in lower-case words with dashes, got "${name}".`);
  if (!existsSync(clip)) throw new UserError(`${clip} does not exist.`);
  if (facing !== undefined && !["left", "right", "front"].includes(facing)) throw new UserError(`--facing is left, right or front, got "${facing}".`);
  if (who !== undefined && (!Number.isInteger(who) || who < 1)) throw new UserError("--who is 1 for the first person from the left, 2 for the next.");
  const python = findMediapipe();
  if (!python) throw new UserError("Reading a clip needs MediaPipe, free and from Google. It runs on this computer, and the clip is not sent anywhere. Ask the user, then run: motion --setup");
  const file = path.join(directory, "motions", `${name}.json`);
  const sheet = path.join(OUT, path.basename(directory), "motions", `${name}.png`);
  for (const one of [file, sheet]) mkdirSync(path.dirname(one), { recursive: true });
  const temporary = mkdtempSync(path.join(CACHE, "motion-job-"));
  try {
    const job = path.join(temporary, "job.json");
    writeFileSync(job, JSON.stringify({ clip: path.resolve(clip), from, to, who, facing, swap, climb, seated, marks: marks === undefined ? undefined : marksOf(marks), model: MODEL, out: path.join(temporary, "motion.json"), sheet }));
    const { stdout, stderr, status } = spawnSync(python, [TRACKER, job], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 });
    const said = stdout?.trim().split("\n").at(-1) ?? "";
    if (status !== 0 || !said.startsWith("{")) throw new UserError(`The clip could not be read: ${stderr?.trim().split("\n").slice(-3).join(" ") ?? ""}`);
    const answer = JSON.parse(said) as Read | { error: string; look?: string };
    if ("error" in answer) throw new UserError(`${answer.error}${answer.look ? ` Look at: ${path.relative(process.cwd(), answer.look).replaceAll("\\", "/")}` : ""}`);
    writeFileSync(file, readFileSync(path.join(temporary, "motion.json")));
    return { file, sheet, read: answer };
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
};
