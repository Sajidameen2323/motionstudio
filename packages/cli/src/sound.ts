import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { finishSound } from "./media.ts";
import { ID, UserError, WORKSPACE } from "./paths.ts";
import { STARTER_SOUNDS } from "./starter-sounds.ts";

/** Named here, because the defaults of the service are older models that end in 2027. */
const EFFECT_MODEL = "eleven_text_to_sound_v3";
const MUSIC_MODEL = "music_v2_5";
/** What ElevenLabs charges for a second of an effect of a set length. */
const EFFECT_CREDITS = 40;
const API = "https://api.elevenlabs.io/v1";

/**
 * Sounds that every video of this user can use, each paid for once. It stays in the workspace and out of the repository:
 * the terms of ElevenLabs allow its sounds inside a video, but not as files or a collection for others.
 */
export const LIBRARY = path.join(WORKSPACE, "sound-library");

/** One entry of the project's `sounds.json`. Its name becomes the file: `public/sound/<name>.wav`. */
interface SoundWish {
  /** What happens, where, and what it is made of. */
  effect?: string;
  /** What the music is: kind, mood, instruments, tempo. */
  music?: string;
  /** Music that follows the story: each part with its own length and styles. `music` then holds for all of them. */
  parts?: { name: string; seconds: number; styles: string[] }[];
  seconds?: number;
  /** An effect that repeats without a seam, for `Ambience`. */
  loop?: boolean;
  /** Music with a singer. Off unless asked for, because words in the music fight the voice. */
  vocals?: boolean;
  /** Uses this sound of the user's library instead of a description. It is made the first time any video needs it. */
  from?: string;
  /** Another number gives another take of the same description. Earlier takes are kept. */
  take?: number;
}

export interface SoundJob {
  name: string;
  kind: "effect" | "loop" | "music";
  seconds: number;
  url: string;
  body: Record<string, unknown>;
  key: string;
  /** The file that keeps this take, if that is not in the project. */
  store?: string;
}

const KNOWN = new Set(["effect", "music", "parts", "seconds", "loop", "vocals", "take"]);

/** Checks the wishes and turns each into a request. */
export const soundJobs = (wishes: unknown): SoundJob[] => {
  if (typeof wishes !== "object" || wishes === null || Array.isArray(wishes)) throw new UserError("sounds.json must be an object: { \"door\": { \"effect\": \"...\", \"seconds\": 2 } }.");
  return Object.entries(wishes as Record<string, SoundWish>).map(([name, wish]) => {
    const wrong = (what: string) => new UserError(`sounds.json, "${name}": ${what}`);
    if (!ID.test(name)) throw wrong("the name must be lower-case words with dashes.");
    if (typeof wish !== "object" || wish === null) throw wrong("must be an object with `effect` or `music`.");
    const unknown = Object.keys(wish).filter((key) => !KNOWN.has(key));
    if (unknown.length > 0) throw wrong(`unknown: ${unknown.join(", ")}. Valid: ${[...KNOWN].join(", ")}.`);
    const { from: shared, effect, music, parts, loop = false, vocals = false, take = 1 } = wish;
    if (shared !== undefined) throw wrong("`from` cannot be used inside the library itself.");
    if (!effect?.trim() === !music?.trim()) throw wrong("needs either `effect` or `music`, with a description.");
    const seconds = parts ? parts.reduce((sum, part) => sum + part.seconds, 0) : wish.seconds;
    const [least, most] = effect ? [0.5, 30] : [3, 600];
    if (typeof seconds !== "number" || !(seconds >= least && seconds <= most)) throw wrong(`\`seconds\` must be from ${least} to ${most}.`);
    const made = (kind: SoundJob["kind"], url: string, body: Record<string, unknown>): SoundJob => ({
      name, kind, seconds, url, body, key: createHash("sha256").update(JSON.stringify([kind, body, take])).digest("hex").slice(0, 12),
    });
    if (effect) {
      if (parts || vocals) throw wrong("`parts` and `vocals` are for music.");
      return made(loop ? "loop" : "effect", `${API}/sound-generation`, { text: effect, duration_seconds: seconds, model_id: EFFECT_MODEL, ...(loop ? { loop } : {}) });
    }
    if (loop) throw wrong("`loop` is for effects. Make music as long as the video.");
    if (!parts) return made("music", `${API}/music`, { prompt: music, music_length_ms: Math.round(seconds * 1000), model_id: MUSIC_MODEL, force_instrumental: !vocals });
    for (const part of parts) {
      if (!(part.seconds >= 3 && part.seconds <= 120)) throw wrong(`the part "${part.name}" must be from 3 to 120 seconds long.`);
      if (!Array.isArray(part.styles) || part.styles.length === 0) throw wrong(`the part "${part.name}" needs \`styles\`.`);
    }
    return made("music", `${API}/music`, {
      model_id: MUSIC_MODEL,
      composition_plan: {
        chunks: parts.map((part) => ({
          text: `[${part.name}]`, duration_ms: Math.round(part.seconds * 1000),
          positive_styles: [music, ...part.styles, ...(vocals ? [] : ["instrumental"])],
          negative_styles: vocals ? [] : ["vocals", "singing", "spoken words"],
        })),
      },
    });
  });
};

const readKey = (key: string | undefined): string | undefined => key?.trim() || undefined;

const ask = async (url: string, key: string, body: unknown, request: typeof fetch): Promise<Response> => {
  const response = await request(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    // A long piece of music takes minutes.
    signal: AbortSignal.timeout(body === undefined ? 20_000 : 600_000),
  }).catch((error: unknown) => {
    throw new UserError(`Could not reach ElevenLabs: ${error instanceof Error ? error.message : "unknown error"}.`);
  });
  if (response.ok) return response;
  const detail = (await response.text()).replaceAll(key, "[key]").slice(0, 400);
  const reason = {
    401: "The key was refused, or it may not do this. Check ELEVENLABS_API_KEY and its permissions. ",
    402: "The plan does not include this. Music needs a paid one. ",
    429: "Too many requests, or no credits left. ",
  }[response.status] ?? "";
  throw new UserError(`ElevenLabs answered ${response.status}. ${reason}${detail}`);
};

export interface SoundService {
  available: boolean;
  message: string;
}

/** Whether music and effects can be made, and what is left on the account. Costs nothing. */
export const soundService = async (key = process.env.ELEVENLABS_API_KEY, request: typeof fetch = fetch): Promise<SoundService> => {
  const trimmed = readKey(key);
  if (!trimmed) return { available: false, message: "ElevenLabs is not set up: ELEVENLABS_API_KEY is not set. Use the built-in sounds and tracks." };
  try {
    const { tier, character_count: used, character_limit: limit } = (await (await ask(`${API}/user/subscription`, trimmed, undefined, request)).json()) as {
      tier: string; character_count: number; character_limit: number;
    };
    const left = Math.max(0, limit - used);
    const plan = `plan ${tier}, ${left} of ${limit} credits left`;
    if (left === 0) return { available: false, message: `ElevenLabs has no credits left (${plan}). Use the built-in sounds and tracks.` };
    return { available: true, message: `ElevenLabs is available: ${plan}. ${tier === "free" ? "Effects only: music needs a paid plan, and free sounds may not be used commercially." : "Music and effects."}` };
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    return { available: false, message: `ElevenLabs cannot be used now. ${error.message}` };
  }
};

export interface SoundResult {
  made: number;
  reused: number;
  missing: number;
}

const readWishes = (list: string): unknown => {
  try {
    return JSON.parse(readFileSync(list, "utf8"));
  } catch (error) {
    throw new UserError(`${path.basename(path.dirname(list))}/sounds.json cannot be read: ${error instanceof Error ? error.message : "unknown error"}.`);
  }
};

/** Writes the list of the library if there is none yet. The user may add to it and change it. */
export const prepareLibrary = (folder = LIBRARY): string => {
  const list = path.join(folder, "sounds.json");
  if (!existsSync(list)) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(list, `${JSON.stringify(STARTER_SOUNDS, null, 2)}\n`);
  }
  return folder;
};

/** The jobs of a project, where wishes with `from` are looked up in the library. */
const jobsOf = (wishes: unknown, library: string): SoundJob[] => {
  if (typeof wishes !== "object" || wishes === null || !Object.values(wishes).some((wish: SoundWish | null) => wish?.from !== undefined)) return soundJobs(wishes);
  const shelf = readWishes(path.join(prepareLibrary(library), "sounds.json")) as Record<string, SoundWish>;
  return Object.entries(wishes as Record<string, SoundWish>).flatMap(([name, wish]) => {
    if (wish?.from === undefined) return soundJobs({ [name]: wish });
    const { from, take, ...rest } = wish;
    if (Object.keys(rest).length > 0) throw new UserError(`sounds.json, "${name}": next to \`from\` only \`take\` is allowed.`);
    if (!Object.hasOwn(shelf, from)) throw new UserError(`sounds.json, "${name}": the library has no "${from}". It has: ${Object.keys(shelf).join(", ")}.`);
    // Named as in the library while it is looked up, so that every video finds the same take.
    return soundJobs({ [from]: { ...shelf[from], ...(take === undefined ? {} : { take }) } }).map((job) => ({ ...job, name, store: path.join(library, "sounds", `${from}-${job.key}.mp3`) }));
  });
};

/**
 * Makes what `sounds.json` of a project asks for. Every take is kept in `sounds/`, so none is paid for twice,
 * and the chosen one is `public/sound/<name>.wav`.
 */
export const makeSounds = async (
  directory: string,
  { check = false, key = process.env.ELEVENLABS_API_KEY, request = fetch, log = console.log, library = LIBRARY }: {
    library?: string; check?: boolean; key?: string | undefined; request?: typeof fetch; log?: (message: string) => void;
  } = {},
): Promise<SoundResult> => {
  const list = path.join(directory, "sounds.json");
  if (!existsSync(list)) throw new UserError('This project has no sounds.json. Write one: { "door": { "effect": "a heavy oak door creaks open in a stone hall", "seconds": 2.5 } }');
  const jobs = jobsOf(readWishes(list), library);
  const takeOf = ({ name, key: id, store }: SoundJob) => store ?? path.join(directory, "sounds", `${name}-${id}.mp3`);
  const waiting = jobs.filter((job) => !existsSync(takeOf(job)));
  for (const job of jobs) {
    const cost = existsSync(takeOf(job)) ? "ready" : job.kind === "music" ? "to make" : `to make, about ${Math.ceil(job.seconds * EFFECT_CREDITS)} credits`;
    log(`  ${job.name}: ${job.kind}, ${job.seconds}s, ${cost}`);
  }
  const music = waiting.filter(({ kind }) => kind === "music").reduce((sum, { seconds }) => sum + seconds, 0);
  if (music > 0) log(`  ${music}s of music to make. Its price depends on the plan: elevenlabs.io/pricing`);
  const result = { made: 0, reused: jobs.length - waiting.length, missing: waiting.length };
  if (check) return result;

  const trimmed = readKey(key);
  if (waiting.length > 0 && !trimmed) throw new UserError("ELEVENLABS_API_KEY is not set. Use the built-in sounds and tracks, or files of your own.");
  mkdirSync(path.join(directory, "sounds"), { recursive: true });
  mkdirSync(path.join(directory, "public/sound"), { recursive: true });
  for (const job of jobs) {
    const take = takeOf(job);
    if (!existsSync(take)) {
      const response = await ask(job.url, trimmed ?? "", job.body, request);
      mkdirSync(path.dirname(take), { recursive: true });
      // Whole or not at all: a half file would count as paid and ready.
      writeFileSync(`${take}.part`, Buffer.from(await response.arrayBuffer()));
      renameSync(`${take}.part`, take);
      result.made += 1;
      result.missing -= 1;
    }
    const file = path.join(directory, "public/sound", `${job.name}.wav`);
    const partial = `${file}.part.wav`;
    try {
      const seconds = await finishSound(take, job.kind, partial);
      copyFileSync(partial, file);
      log(`  asset("sound/${job.name}.wav"): ${seconds.toFixed(2)}s`);
    } finally {
      rmSync(partial, { force: true });
    }
  }
  return result;
};
