import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PlannedLine, VideoPlan, VoiceClip } from "../../../engine/src/timeline/plan.ts";
import type { Finding } from "../analyse.ts";
import { decodeAudio, filterAudio } from "../media.ts";
import { UserError } from "../paths.ts";
import { mouthCues } from "./mouth.ts";
import { wordsOf } from "../../../engine/src/timeline/speech.ts";
import { timeFromAudio, type Speech, type VoiceProvider } from "./providers.ts";
import { levelVoice, toWav, trimSilence } from "./samples.ts";

/** Raise when processing changes, so old files are not reused with new code. */
const PROCESSING = 2;

/** Takes out rumble, evens out loud and quiet words, and lifts the consonants, so speech stays clear over music. */
const POLISH = "highpass=f=75,acompressor=threshold=-24dB:ratio=3:attack=6:release=140,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3400:t=q:w=0.9:g=2.5";

interface Job {
  line: PlannedLine;
  source: string;
  key: string;
  speak: () => Promise<Speech>;
  /** Lines with the same name are spoken in one take. Null: on its own. */
  take: string | null;
  paid: boolean;
}

/** A path inside `public/`. Refuses to leave the folder. */
const publicFile = (directory: string, name: string) => {
  const root = path.join(directory, "public");
  const file = path.resolve(root, name);
  if (!file.startsWith(root + path.sep)) throw new UserError(`"${name}" must stay inside public/.`);
  return file;
};

const hash = (...parts: (string | Buffer)[]) => {
  const digest = createHash("sha256");
  for (const part of parts) digest.update(part).update("\0");
  return digest.digest("hex").slice(0, 20);
};

const jobFor = (line: PlannedLine, plan: VideoPlan, directory: string, provider: VoiceProvider): Job => {
  if (line.recording !== null) {
    const file = publicFile(directory, line.recording);
    if (!existsSync(file)) throw new UserError(`Recording public/${line.recording} for "${line.id}" does not exist.`);
    return {
      line,
      source: `recording:${line.recording}`,
      key: hash(String(PROCESSING), "recording", readFileSync(file), line.text),
      paid: false,
      take: null,
      speak: async () => {
        const { samples } = trimSilence({ data: await decodeAudio(file, 48_000), rate: 48_000 });
        return { samples, words: timeFromAudio(line.text, samples) };
      },
    };
  }
  const choice = plan.voices[line.speaker] ?? {};
  const settings = provider.settings(choice);
  return {
    line,
    source: `${provider.name}:${settings.voice}`,
    key: hash(String(PROCESSING), provider.name, JSON.stringify(settings), line.say),
    paid: provider.paid,
    take: choice.expressive && provider.together && line.say === line.text ? line.speaker : null,
    speak: async () => {
      const { samples, words } = await provider.speak(line.say, choice);
      if (line.say === line.text) return { samples, words };
      // Another spelling with as many words keeps its exact times. Otherwise they are estimated.
      const shown = wordsOf(line.text);
      return { samples, words: shown.length === words.length ? words.map((word, i) => ({ ...word, text: shown[i] ?? word.text })) : timeFromAudio(line.text, samples) };
    },
  };
};

const round = (value: number) => Math.round(value * 1000) / 1000;

type Sound = Pick<VoiceClip, "file" | "seconds" | "words">;

export interface VoiceResult {
  made: number;
  reused: number;
  /** Lines still to be made. Only with `check`. */
  missing: number;
  paidCharacters: number;
}

/**
 * Makes audio for every narration line and writes `voice.json`. Files are named after everything that
 * shapes their sound, so a line is generated once however often it moves, and old takes come back free.
 */
export const makeVoice = async (
  plan: VideoPlan,
  directory: string,
  provider: VoiceProvider,
  { check = false, log = console.log }: { check?: boolean; log?: (message: string) => void } = {},
): Promise<VoiceResult> => {
  const jobs = plan.scenes.flatMap((scene) => scene.narration).map((line) => jobFor(line, plan, directory, provider));
  if (jobs.length === 0) throw new UserError("No scene has narration.");
  // A preset always brings a narrator, whether or not somebody needs one.
  const unknown = Object.keys(plan.voices).filter((name) => name !== "narrator" && !jobs.some(({ line }) => line.speaker === name));
  if (unknown.length > 0) log(`  WARNING No line is spoken by: ${unknown.join(", ")}.`);
  const unassigned = [...new Set(jobs.filter(({ line }) => line.recording === null).map(({ line }) => line.speaker))]
    .filter((speaker) => !(provider.name === "kokoro" && plan.voices[speaker]?.like) && !plan.voices[speaker]?.[provider.name as "kokoro" | "elevenlabs"]);
  if (unassigned.length > 0) {
    const missing = `No ${provider.name} voice chosen for ${unassigned.join(", ")}`;
    // The stock voice of a service fits a story only by accident, and here it costs money.
    if (provider.paid && !check) throw new UserError(`${missing}. Set \`${provider.name}\` in \`voices\` of video.ts: \`ms voices\` lists what the account has. For somebody in a style pack: ms pack <name> voice <who> <id>. Or use --provider kokoro.`);
    log(`  ${missing}${provider.paid ? ": choose one before you make them." : ": using the default."}`);
  }

  const folder = path.join(directory, "public/voice");
  const soundFile = (key: string) => path.join(folder, `${key}.wav`);
  const noteFile = (key: string) => path.join(folder, `${key}.json`);
  const ready = (key: string) => existsSync(soundFile(key)) && existsSync(noteFile(key));

  const todo = new Map(jobs.filter(({ key }) => !ready(key)).map((job) => [job.key, job]));
  const paidCharacters = [...todo.values()].reduce((sum, { paid, line }) => sum + (paid ? line.text.length : 0), 0);
  const result = { made: 0, reused: jobs.length - todo.size, missing: todo.size, paidCharacters };
  if (check) return result;
  if (paidCharacters > 0) log(`  Sending ${paidCharacters} characters to ${provider.name}. This uses your account's credits.`);

  mkdirSync(folder, { recursive: true });
  const sceneOf = new Map(plan.scenes.flatMap((scene) => scene.narration.map((line) => [line, scene.id] as const)));
  const waiting = [...todo.values()];
  const spoken = new Map<string, Speech>();
  for (const [index, { key, line, source, speak, take }] of waiting.entries()) {
    if (take !== null && provider.together && !spoken.has(key)) {
      const group: Job[] = [];
      for (const job of waiting.slice(index)) {
        if (job.take !== take || sceneOf.get(job.line) !== sceneOf.get(line)) break;
        group.push(job);
      }
      const parts = await provider.together(group.map((job) => job.line.say), plan.voices[line.speaker] ?? {});
      group.forEach((job, i) => { const part = parts[i]; if (part) spoken.set(job.key, part); });
    }
    const { samples, words } = spoken.get(key) ?? await speak();
    if (samples.data.length === 0 || samples.data.every((value) => value === 0)) {
      throw new UserError(`The audio for "${line.id}" is silent.`);
    }
    writeFileSync(soundFile(key), toWav(levelVoice(await filterAudio(samples, POLISH))));
    const sound: Sound = {
      file: `voice/${key}.wav`,
      seconds: round(samples.data.length / samples.rate),
      words: words.map((word) => ({ text: word.text, start: round(word.start), end: round(word.end) })),
    };
    // Written last: a line counts as finished only when both files exist.
    writeFileSync(noteFile(key), JSON.stringify(sound));
    result.made += 1;
    log(`  ${line.id}: ${sound.seconds.toFixed(2)}s, ${source}`);
  }
  result.missing = 0;
  const credits = new Set(jobs.flatMap(({ line }) => (provider.name === "kokoro" && line.recording === null ? plan.voices[line.speaker]?.credit ?? [] : [])));
  for (const credit of credits) log(`  Publish this credit with the video: ${credit}`);

  const lines: Record<string, VoiceClip> = {};
  for (const { key, line, source } of jobs) {
    const sound = JSON.parse(readFileSync(noteFile(key), "utf8")) as Sound;
    // Worked out from the finished file every time, so improvements never need audio to be made again.
    const mouth = await mouthCues(sound.words, { data: await decodeAudio(soundFile(key), 16_000), rate: 16_000 });
    lines[line.id] = { text: line.text, ...(line.say === line.text ? {} : { say: line.say }), speaker: line.speaker, source, ...sound, mouth };
  }
  // One row per line of speech keeps the file short and its history readable.
  const rows = Object.entries(lines).map(([id, clip]) => `    ${JSON.stringify(id)}: ${JSON.stringify(clip)}`);
  writeFileSync(path.join(directory, "voice.json"), `{\n  "lines": {\n${rows.join(",\n")}\n  }\n}\n`);
  return result;
};

/** Audio the plan refers to must exist, or the render would stop halfway. */
export const checkVoiceFiles = (plan: VideoPlan, directory: string): Finding[] =>
  plan.scenes
    .flatMap((scene) => scene.narration)
    .filter(({ file }) => file !== null && !existsSync(publicFile(directory, file)))
    .map(({ id, file }) => ({
      level: "error" as const,
      message: `Audio for "${id}" is missing: public/${file}. Run: ms voice`,
    }));
