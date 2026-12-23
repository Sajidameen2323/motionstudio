import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { VoiceChoice } from "../../../engine/src/timeline/plan.ts";
import { timeWords, wordsOf, type SpokenWord } from "../../../engine/src/timeline/speech.ts";
import { changeSpeed, decodeAudio } from "../media.ts";
import { CACHE, UserError, WORKSPACE } from "../paths.ts";
import { pronounce } from "./accents.ts";
import { loadChatterbox, type Speaker } from "./chatterbox.ts";
import { join, tighten, trimSilence, voicedSpans, type Samples } from "./samples.ts";

export interface Speech {
  samples: Samples;
  words: SpokenWord[];
}

/** A way to turn text into speech. Add one here and the rest of `ms voice` works with it. */
export interface VoiceProvider {
  name: string;
  /** True if every generated character may cost money. */
  paid: boolean;
  /** Everything apart from the text that changes the sound. Part of the reuse key. */
  settings: (choice: VoiceChoice) => { voice: string; model: string; speed: number; accent?: string; liveliness?: number; recording?: string };
  /** Several lines in one take, if this voice can do that. */
  together?: (texts: readonly string[], choice: VoiceChoice) => Promise<Speech[]>;
  speak: (text: string, choice: VoiceChoice) => Promise<Speech>;
}

const speedOf = ({ speed = 1 }: VoiceChoice) => {
  if (speed >= 0.7 && speed <= 1.2) return speed;
  throw new UserError(`Voice speed must be from 0.7 to 1.2, got ${speed}.`);
};

const livelinessOf = ({ liveliness = 0.8 }: VoiceChoice) => {
  if (liveliness >= 0.3 && liveliness <= 1.2) return liveliness;
  throw new UserError(`Voice liveliness must be from 0.3 to 1.2, got ${liveliness}.`);
};

/** Word times for audio that comes without any: pauses are measured, the rest is estimated. */
export const timeFromAudio = (text: string, samples: Samples): SpokenWord[] => {
  const spans = voicedSpans(samples);
  return timeWords(text, spans.length > 0 ? spans : [[0, samples.data.length / samples.rate]]);
};

const KOKORO = "onnx-community/Kokoro-82M-v1.0-ONNX";
/** People hardly stop between two short sentences. */
const SENTENCE_PAUSE = 0.2;
/** Takes made of each line by a `like` voice. The one of middle length is kept: stumbles make a take long, skipped words make it short. */
const TAKES = 3;

const sentencesOf = (text: string) =>
  [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)]
    .map(({ segment }) => segment.trim())
    .filter(Boolean);

/** Runs on this computer. The model, about 92 MB, is downloaded once into `.cache/models`. */
export const kokoro = (): VoiceProvider => {
  const load = async () => {
    const { env } = await import("@huggingface/transformers");
    const { KokoroTTS } = await import("kokoro-js");
    env.cacheDir = path.join(CACHE, "models");
    return KokoroTTS.from_pretrained(KOKORO, { dtype: "q8", device: "cpu" });
  };
  let model: ReturnType<typeof load> | undefined;
  let cloner: ReturnType<typeof loadChatterbox> | undefined;
  const speakers = new Map<string, Promise<Speaker>>();
  const recordingOf = (like: string) => {
    const file = path.resolve(WORKSPACE, like);
    if (!file.startsWith(WORKSPACE + path.sep) || !existsSync(file)) throw new UserError(`The voice recording "${like}" does not exist inside ${WORKSPACE}.`);
    return file;
  };
  const settings = (choice: VoiceChoice): ReturnType<VoiceProvider["settings"]> => (choice.like === undefined ? {
    voice: choice.kokoro ?? "af_heart", model: "kokoro-82m-v1.0-q8", speed: speedOf(choice),
    ...(choice.accent ? { accent: choice.accent } : {}),
  } : {
    voice: choice.like, model: "chatterbox-turbo-q4", speed: speedOf(choice), liveliness: livelinessOf(choice),
    // A changed recording is a changed voice.
    recording: createHash("sha256").update(readFileSync(recordingOf(choice.like))).digest("hex").slice(0, 12),
  });
  const imitate = async (text: string, like: string, choice: VoiceChoice): Promise<Speech> => {
    const { say, listen } = await (cloner ??= loadChatterbox());
    const heard = speakers.get(like) ?? listen(recordingOf(like));
    speakers.set(like, heard);
    const speaker = await heard;
    const seed = createHash("sha256").update(text).digest().readUInt32LE(0);
    const takes: Samples[] = [];
    for (let take = 0; take < TAKES; take++) {
      takes.push(tighten(trimSilence(await say(text, speaker, { seed: seed + take, temperature: livelinessOf(choice) })).samples));
    }
    const best = takes.toSorted((a, b) => a.data.length - b.data.length)[Math.floor(TAKES / 2)];
    if (!best) throw new UserError(`No voice was made for "${text}".`);
    const samples = await changeSpeed(best, speedOf(choice));
    return { samples, words: timeFromAudio(text, samples) };
  };
  return {
    name: "kokoro",
    paid: false,
    settings,
    speak: async (text, choice) => {
      if (choice.like !== undefined) return imitate(text, choice.like, choice);
      const { voice, speed } = settings(choice);
      const tts = await (model ??= load());
      if (!Object.hasOwn(tts.voices, voice)) {
        throw new UserError(`Unknown Kokoro voice "${voice}". Valid: ${Object.keys(tts.voices).join(", ")}.`);
      }
      // One sentence at a time gives exact sentence times, and avoids the model's length limit.
      const parts: Samples[] = [];
      const words: SpokenWord[] = [];
      let offset = 0;
      for (const sentence of sentencesOf(text)) {
        const options = { voice: voice as "af_heart", speed };
        const audio = choice.accent
          ? await tts.generate_from_ids(tts.tokenizer(await pronounce(sentence, choice.accent), { truncation: true }).input_ids, options)
          : await tts.generate(sentence, options);
        const samples = tighten(trimSilence({ data: audio.audio, rate: audio.sampling_rate }).samples);
        for (const word of timeFromAudio(sentence, samples)) {
          words.push({ text: word.text, start: word.start + offset, end: word.end + offset });
        }
        parts.push(samples);
        offset += samples.data.length / samples.rate + SENTENCE_PAUSE;
      }
      return { samples: join(parts, SENTENCE_PAUSE), words };
    },
  };
};

/** Longest pause left inside a line that was spoken freely. Longer ones feel like a hole. */
const LONGEST_PAUSE = 0.5;

/**
 * Corrects word times with the recording itself. ElevenLabs counts the silence after a sentence as part of the next word,
 * so words, and every picture that waits for them, would come too early. Also shortens pauses that are too long.
 */
export const settle = ({ samples, words }: Speech): Speech => {
  const spans = voicedSpans(samples, 0.12);
  const silences = spans.slice(1).map(([to], i): [number, number] => [spans[i]?.[1] ?? 0, to]);
  const snapped = words.map((word) => ({ ...word }));
  for (const [from, to] of silences) {
    // The first word that is still being spoken when the silence is over began with it, unless most of it came before.
    const index = snapped.findIndex(({ start, end }, i) => i > 0 && start > from - 0.2 && start < to - 0.05 && end > to - 0.06);
    const word = snapped[index];
    const before = snapped[index - 1];
    if (!word || !before) continue;
    word.start = to;
    word.end = Math.max(word.end, to + 0.06);
    before.end = Math.max(before.start, Math.min(before.end, from));
  }
  const removed = (time: number) => silences.reduce((sum, [from, to]) =>
    sum + Math.max(0, to - from - LONGEST_PAUSE) * (time >= to - 0.02 ? 1 : 0), 0);
  return {
    samples: tighten(samples, LONGEST_PAUSE),
    words: snapped.map((word) => ({ text: word.text, start: word.start - removed(word.start), end: word.end - removed(word.end) })),
  };
};

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/** Join per-character times into words. Null if they do not match the text. */
export const wordsFromAlignment = (text: string, alignment: Alignment): SpokenWord[] | null => {
  const words = wordsOf(text);
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment;
  let cursor = 0;
  const timed: SpokenWord[] = [];
  for (const word of words) {
    let start: number | undefined;
    let end = 0;
    for (const letter of word.replace(/\s+/g, "")) {
      while (cursor < characters.length && characters[cursor]?.trim() === "") cursor++;
      if (characters[cursor] !== letter) return null;
      start ??= starts[cursor];
      end = ends[cursor] ?? end;
      cursor++;
    }
    if (start === undefined) return null;
    timed.push({ text: word, start, end });
  }
  return timed;
};

const ELEVEN_MODEL = "eleven_multilingual_v2";
const EXPRESSIVE_MODEL = "eleven_v3";
/** The voice used in the ElevenLabs documentation. Choose your own with `voices` in `defineVideo`. */
const ELEVEN_VOICE = "21m00Tcm4TlvDq8ikWAM";

/** ElevenLabs sometimes stops in the last sound of a take. A short fade makes that an ending, and changes nothing where silence follows. */
export const softenEnd = ({ data, rate }: Samples, seconds = 0.07): void => {
  const length = Math.min(data.length, Math.round(seconds * rate));
  for (let i = 0; i < length; i++) data[data.length - 1 - i] = (data[data.length - 1 - i] ?? 0) * Math.sin((Math.PI / 2) * (i / length));
};

/** Online and paid. The key is sent to ElevenLabs only, and never stored or printed. */
export const elevenlabs = (key: string, request: typeof fetch = fetch): VoiceProvider => {
  const settings = (choice: VoiceChoice) => ({
    voice: choice.elevenlabs ?? ELEVEN_VOICE, model: choice.expressive ? EXPRESSIVE_MODEL : ELEVEN_MODEL, speed: speedOf(choice),
  });
  /** The whole recording, untouched, and when each word is spoken in it. */
  const record = async (text: string, choice: VoiceChoice): Promise<{ samples: Samples; words: SpokenWord[] | null }> => {
    const { voice, model, speed } = settings(choice);
    const response = await request(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ text, model_id: model, voice_settings: choice.expressive ? { stability: 0.5, ...(speed === 1 ? {} : { speed }) } : { speed } }),
        signal: AbortSignal.timeout(120_000),
      },
    ).catch((error: unknown) => {
      throw new UserError(`Could not reach ElevenLabs: ${error instanceof Error ? error.message : "unknown error"}.`);
    });
    if (!response.ok) {
      const reason = {
        402: `Your plan may not use voice "${voice}". Voices of the Voice Library, which the cast has, need a paid plan. `
          + "Use `--provider kokoro` for free voices with the same accents, or set a standard voice in `voices`.",
        401: "The key was refused. Check ELEVENLABS_API_KEY and its permissions.",
        404: `Voice "${voice}" was not found. Set an id from your account in \`voices\`.`,
        429: "Too many requests. Wait a moment and run the command again.",
      }[response.status];
      const detail = (await response.text()).replaceAll(key, "[key]").slice(0, 300);
      throw new UserError(`ElevenLabs answered ${response.status}. ${reason ?? detail} Finished lines are kept.`);
    }
    const { audio_base64: audio, alignment } = (await response.json()) as {
      audio_base64: string;
      alignment?: Alignment | null;
    };
    const folder = mkdtempSync(path.join(os.tmpdir(), "motionstudio-voice-"));
    try {
      const file = path.join(folder, "speech.mp3");
      writeFileSync(file, Buffer.from(audio, "base64"));
      const samples = { data: await decodeAudio(file, 44_100), rate: 44_100 };
      return { samples, words: alignment ? wordsFromAlignment(text, alignment) : null };
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  };
  /** One line, trimmed, with its words counted from the new start. */
  const finish = (text: string, take: Samples, words: readonly SpokenWord[] | null, from = 0): Speech => {
    const { samples, removed } = trimSilence(take);
    softenEnd(samples);
    const length = samples.data.length / samples.rate;
    const inside = (time: number) => Math.min(length, Math.max(0, time - from - removed));
    return {
      samples,
      words: words ? words.map((word) => ({ text: word.text, start: inside(word.start), end: inside(word.end) })) : timeFromAudio(text, samples),
    };
  };
  return {
    name: "elevenlabs",
    paid: true,
    settings,
    speak: async (text, choice) => {
      const { samples, words } = await record(text, choice);
      return finish(text, samples, words);
    },
    together: async (texts, choice) => {
      const { samples: { data, rate }, words } = await record(texts.join(" "), choice);
      if (!words) throw new UserError("ElevenLabs did not say when each word is spoken, so its take cannot be cut into lines. Run the command again, or leave out `expressive`.");
      let first = 0;
      const parts = texts.map((text) => ({ text, words: words.slice(first, (first += wordsOf(text).length)) }));
      // Cut in the middle of the silence between two lines.
      const cuts = parts.slice(1).map((part, i) => ((parts[i]?.words.at(-1)?.end ?? 0) + (part.words[0]?.start ?? 0)) / 2);
      return parts.map((part, i) => {
        const from = cuts[i - 1] ?? 0;
        const to = cuts[i] ?? data.length / rate;
        return settle(finish(part.text, { data: data.slice(Math.round(from * rate), Math.round(to * rate)), rate }, part.words, from));
      });
    },
  };
};

/** ElevenLabs if its key is set, otherwise Kokoro. `requested` overrides the choice. */
export const chooseProvider = (
  requested: string | undefined,
  key: string | undefined = process.env.ELEVENLABS_API_KEY,
): VoiceProvider => {
  const trimmed = key?.trim();
  if (requested === "kokoro") return kokoro();
  if (requested !== undefined && requested !== "elevenlabs") {
    throw new UserError(`Unknown provider "${requested}". Valid: elevenlabs, kokoro.`);
  }
  if (trimmed) return elevenlabs(trimmed);
  if (requested) throw new UserError("Set the ELEVENLABS_API_KEY environment variable to use ElevenLabs.");
  return kokoro();
};
