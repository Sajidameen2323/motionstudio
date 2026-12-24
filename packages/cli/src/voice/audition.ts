import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { VideoPlan } from "../../../engine/src/timeline/plan.ts";
import { wordsOf } from "../../../engine/src/timeline/speech.ts";
import { UserError } from "../paths.ts";
import type { VoiceProvider } from "./providers.ts";
import { levelVoice, toWav, type Samples } from "./samples.ts";

/** How high a voice is, in Hz: the middle of all voiced moments. Null if nothing in it has a pitch. */
export const pitchOf = ({ data, rate }: Samples): number | null => {
  // Every fourth sample or so is enough for a voice, and 16 times faster.
  const skip = Math.max(1, Math.floor(rate / 6000));
  const low = Float32Array.from({ length: Math.floor(data.length / skip) }, (_, i) => data.subarray(i * skip, (i + 1) * skip).reduce((a, v) => a + v, 0) / skip);
  const speed = rate / skip;
  const size = Math.round(speed * 0.04);
  const loudest = low.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const [shortest, longest] = [Math.floor(speed / 350), Math.ceil(speed / 60)];
  const found: number[] = [];
  for (let from = 0; from + size + longest < low.length; from += size) {
    const fits = Array.from({ length: longest - shortest + 1 }, (_, i) => {
      const lag = shortest + i;
      let [together, a, b] = [0, 1e-9, 1e-9];
      for (let k = from; k < from + size; k++) { const [x, y] = [low[k] ?? 0, low[k + lag] ?? 0]; together += x * y; a += x * x; b += y * y; }
      return a / size < (loudest * 0.08) ** 2 ? 0 : together / Math.sqrt(a * b);
    });
    const best = Math.max(...fits);
    // The shortest period that fits nearly as well: a voice also repeats after two.
    if (best > 0.75) found.push(speed / (shortest + fits.findIndex((fit, i) => fit > best - 0.08 && fit >= (fits[i + 1] ?? 0))));
  }
  return found.length === 0 ? null : (found.toSorted((a, b) => a - b)[Math.floor(found.length / 2)] ?? null);
};

export interface Candidate { voice: string; file: string; seconds: number; wordsPerMinute: number; pitch: number | null }

/** The same line of a project in several free voices, equally loud, so that somebody can choose by ear. */
export const audition = async (plan: VideoPlan, folder: string, provider: VoiceProvider, voices: readonly string[]): Promise<{ text: string; candidates: Candidate[] }> => {
  if (provider.paid) throw new UserError("An audition uses the free local voices.");
  if (voices.length === 0) throw new UserError("Name the voices: --voices bm_george,am_fenrir,bm_lewis");
  // The longest line shows most of a voice.
  const line = plan.scenes.flatMap(({ narration }) => narration).filter(({ recording }) => recording === null).toSorted((a, b) => b.text.length - a.text.length)[0];
  if (!line) throw new UserError("No scene has narration to try a voice with.");
  const choice = { ...plan.voices[line.speaker] };
  delete choice.like;
  mkdirSync(folder, { recursive: true });
  const candidates: Candidate[] = [];
  for (const voice of new Set(voices)) {
    const { samples } = await provider.speak(line.say, { ...choice, kokoro: voice });
    const seconds = samples.data.length / samples.rate;
    const file = path.join(folder, `${voice}.wav`);
    writeFileSync(file, toWav(levelVoice(samples)));
    candidates.push({ voice, file, seconds, wordsPerMinute: (wordsOf(line.text).length / seconds) * 60, pitch: pitchOf(samples) });
  }
  return { text: line.text, candidates };
};

export interface AccountVoice { id: string; name: string; about: string }

/** The voices of an ElevenLabs account with what the service says about them. Costs nothing. */
export const accountVoices = async (key = process.env.ELEVENLABS_API_KEY, request: typeof fetch = fetch): Promise<AccountVoice[]> => {
  const trimmed = key?.trim();
  if (!trimmed) throw new UserError("ELEVENLABS_API_KEY is not set, so the free Kokoro voices speak. Compare them with: ms audition <project> --voices bm_george,am_fenrir");
  const response = await request("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": trimmed }, signal: AbortSignal.timeout(30_000) }).catch((error: unknown) => {
    throw new UserError(`Could not reach ElevenLabs: ${error instanceof Error ? error.message : "unknown error"}.`);
  });
  if (!response.ok) throw new UserError(`ElevenLabs answered ${response.status}. The key may not be allowed to list voices.`);
  const { voices } = (await response.json()) as { voices: { voice_id: string; name: string; labels?: Record<string, string> | null }[] };
  return voices.map(({ voice_id: id, name, labels }) => ({
    id, name, about: ["gender", "age", "accent", "descriptive", "description", "use_case"].flatMap((label) => labels?.[label] ?? []).map((text) => text.replaceAll("_", " ")).join(", "),
  }));
};
