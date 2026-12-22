import { createWriteStream, existsSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { pipeline } from "node:stream/promises";
import { InferenceSession, Tensor } from "onnxruntime-node";
import { decodeAudio } from "../media.ts";
import { ROOT, UserError } from "../paths.ts";
import type { Samples } from "./samples.ts";

/** Speaks like a recording does, accent included. MIT licence, runs on this computer. */
const MODEL = "ResembleAI/chatterbox-turbo-ONNX";
const FOLDER = path.join(ROOT, ".cache/models", MODEL);
const PARTS = ["speech_encoder", "embed_tokens", "language_model", "conditional_decoder"] as const;
type Part = (typeof PARTS)[number];

const RATE = 24_000;
const START = 6561;
const STOP = 6562;
const SILENCE = 4299;

/** About 720 MB, once. Written under another name first, so a broken download is never used. */
const download = async (file: string) => {
  const target = path.join(FOLDER, file);
  if (existsSync(target)) return;
  mkdirSync(path.dirname(target), { recursive: true });
  console.log(`  Downloading ${file}`);
  const response = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${file}`).catch(() => null);
  if (!response?.ok || !response.body) throw new UserError(`Could not download the voice model file ${file}.`);
  await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(`${target}.part`));
  renameSync(`${target}.part`, target);
};

/** Same numbers for the same text, so a line can be made again exactly. */
const dice = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
};

const CANDIDATES = 400;
/** Picks the next sound. A little chance is what makes speech lively. */
const choose = (scores: Float32Array, used: ReadonlySet<number>, temperature: number, random: () => number): number => {
  const ranked = Array.from(scores, (score, id) => ({ id, score: used.has(id) ? (score < 0 ? score * 1.2 : score / 1.2) : score }))
    .sort((a, b) => b.score - a.score).slice(0, CANDIDATES);
  const best = ranked[0]?.score ?? 0;
  const odds = ranked.map(({ score }) => Math.exp((score - best) / temperature));
  const total = odds.reduce((sum, value) => sum + value, 0);
  let left = random() * total * 0.95;
  for (const [index, odd] of odds.entries()) {
    left -= odd;
    if (left <= 0) return ranked[index]?.id ?? STOP;
  }
  return ranked[0]?.id ?? STOP;
};

const whole = (values: readonly number[]) => new Tensor("int64", BigInt64Array.from(values, BigInt), [1, values.length]);

export interface Speaker { [name: string]: Tensor }

export interface Cloner {
  /** Reads a voice from a clean recording of 6 to 15 seconds. */
  listen: (file: string) => Promise<Speaker>;
  say: (text: string, speaker: Speaker, options: { seed: number; temperature: number }) => Promise<Samples>;
}

export const loadChatterbox = async (): Promise<Cloner> => {
  for (const part of PARTS) for (const end of ["onnx", "onnx_data"]) await download(`onnx/${part}_q4.${end}`);
  const { AutoTokenizer, env } = await import("@huggingface/transformers");
  env.cacheDir = path.join(ROOT, ".cache/models");
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
  const sessions = new Map<Part, InferenceSession>();
  const session = async (part: Part) => {
    const ready = sessions.get(part) ?? (await InferenceSession.create(path.join(FOLDER, "onnx", `${part}_q4.onnx`)));
    sessions.set(part, ready);
    return ready;
  };
  const run = async (part: Part, feeds: Record<string, Tensor>) => {
    const model = await session(part);
    const results = await model.run(feeds);
    return model.outputNames.map((name) => results[name] as Tensor);
  };

  return {
    listen: async (file) => {
      const audio = await decodeAudio(file, RATE);
      const [condition, prompt, embedding, features] = await run("speech_encoder", { audio_values: new Tensor("float32", audio, [1, audio.length]) });
      // Only needed once per voice, and it is the largest part after the decoder.
      await sessions.get("speech_encoder")?.release();
      sessions.delete("speech_encoder");
      if (!condition || !prompt || !embedding || !features) throw new UserError(`No voice could be read from ${file}.`);
      return { condition, prompt, embedding, features };
    },
    say: async (text, speaker, { seed, temperature }) => {
      const { condition, prompt, embedding, features } = speaker as { condition: Tensor; prompt: Tensor; embedding: Tensor; features: Tensor };
      const random = dice(seed);
      const language = await session("language_model");
      const memoryNames = language.inputNames.filter((name) => name.includes("past_key_values"));
      let memory: Record<string, Tensor> = Object.fromEntries(memoryNames.map((name) => [name, new Tensor("float32", new Float32Array(0), [1, 16, 0, 64])]));
      const { input_ids: ids } = tokenizer(text) as { input_ids: { tolist: () => (bigint | number)[][] } };
      let next = (ids.tolist()[0] ?? []).map(Number);
      const made: number[] = [];
      const used = new Set<number>([START]);
      let length = 0;
      // Speech has 25 sounds a second, and nobody needs more than three quarters of a second per word.
      const limit = Math.min(1000, 40 + text.split(/\s+/).length * 20);
      for (let step = 0; step < limit; step++) {
        let [embedded] = await run("embed_tokens", { input_ids: whole(next) });
        if (!embedded) break;
        if (step === 0) {
          const [, front = 0, width = 0] = condition.dims;
          const joined = new Float32Array(condition.data.length + embedded.data.length);
          joined.set(condition.data as Float32Array);
          joined.set(embedded.data as Float32Array, condition.data.length);
          embedded = new Tensor("float32", joined, [1, front + next.length, width]);
        }
        const size = embedded.dims[1] ?? 0;
        const positions = Array.from({ length: size }, (_, index) => length + index);
        length += size;
        const [logits, ...present] = await run("language_model", {
          inputs_embeds: embedded, attention_mask: whole(Array.from({ length }, () => 1)), position_ids: whole(positions), ...memory,
        });
        if (!logits) break;
        memory = Object.fromEntries(memoryNames.map((name, index) => [name, present[index] as Tensor]));
        const vocabulary = logits.dims.at(-1) ?? 1;
        const token = choose((logits.data as Float32Array).slice(-vocabulary), used, temperature, random);
        if (token === STOP) break;
        made.push(token);
        used.add(token);
        next = [token];
      }
      const heard = [...Array.from(prompt.data as BigInt64Array, Number), ...made.filter((token) => token < START), SILENCE, SILENCE, SILENCE];
      const [sound] = await run("conditional_decoder", { speech_tokens: whole(heard), speaker_embeddings: embedding, speaker_features: features });
      if (!sound) throw new UserError(`The voice model gave no sound for "${text}".`);
      return { data: Float32Array.from(sound.data as Float32Array), rate: RATE };
    },
  };
};
