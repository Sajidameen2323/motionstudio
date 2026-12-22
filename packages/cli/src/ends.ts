import type { HeardSound } from "../../engine/src/audio/heard.tsx";
import { hushSpans, musicVolumeAt, speechSpans } from "../../engine/src/audio/mix.ts";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import type { Finding } from "./analyse.ts";
import { nameOf, type Load, type Recording } from "./balance.ts";
import type { Range } from "./plan.ts";

/** Music that falls by this much between two moments, in dB, and stays down, was cut and did not end. */
const CUT = 10;
/** An effect that is still this close to its loudest moment, in dB, has not ended yet. */
const RINGING = 18;
/** An effect this far above the voice hurts. */
export const EFFECT_LOUD = 9;
/** While someone speaks, an effect this close below the voice covers the words. */
export const EFFECT_COVERS = 0;
/** Further below the voice than this, in what a phone can play, nobody hears an effect. */
export const EFFECT_LOST = 26;
/** Length of the loudest part of an effect, in seconds. Shorter peaks do not sound loud. */
const LOUDEST = 0.2;
/** Windows for the music, in seconds. */
const STEP = 0.05;

const decibels = (power: number) => 10 * Math.log10(power + 1e-12);
const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
const highest = (values: readonly number[]) => values.reduce((a, b) => Math.max(a, b), 0);

/** Moments at which a sound with these powers, one every `STEP` seconds, stops from one moment to the next. */
export const stopsIn = (powers: readonly number[]): number[] => {
  const usual = decibels(mean(powers));
  const found: number[] = [];
  for (let i = 5; i < powers.length - 7; i++) {
    const before = decibels(mean(powers.slice(i - 5, i)));
    // Short notes with gaps between them are music: only a stretch of quiet counts.
    const after = decibels(highest(powers.slice(i + 1, i + 7)));
    if (before > usual - 8 && before - after >= CUT && i - (found.at(-1) ?? -20) > 8) found.push(i);
  }
  return found.map((i) => i * STEP);
};

export interface Effect {
  name: string;
  /** Second of the video in which it is loudest. */
  at: number;
  /** dB above the average voice. Null if nobody speaks in the video. */
  above: number | null;
}

/** Finds music and effects that end as if someone pulled the plug, and effects that are too loud or not heard. */
export const measureEnds = async (plan: VideoPlan, heard: readonly HeardSound[], load: Load, range?: Range): Promise<{ effects: Effect[]; findings: Finding[] }> => {
  const { fps, music } = plan;
  const total = plan.durationInFrames / fps;
  const findings: Finding[] = [];
  const warn = (message: string) => { if (!findings.some((known) => known.message === message)) findings.push({ level: "warning", message }); };
  const recordings = new Map<string, Promise<Recording | null>>();
  const open = (src: string) => {
    const known = recordings.get(src) ?? load(src);
    recordings.set(src, known);
    return known;
  };
  const inside = (second: number) => !range || (second * fps >= range.from && second * fps < range.to);

  const track = music && music.volume > 0 ? await open(music.src) : null;
  if (music && track) {
    const [speech, hush] = [speechSpans(plan), hushSpans(plan)];
    const raw = Array.from({ length: Math.floor(total / STEP) }, (_, i) => track.power(i * STEP, STEP, true, true));
    // The volume itself only moves gradually (audio/mix.ts), so a dead stop can only be in the music.
    for (const at of stopsIn(raw)) {
      if (inside(at)) warn(`Music ${track.name ?? nameOf(music.src)} stops dead at ${at.toFixed(1)}s. Let the last notes ring for about a second, or end it on a hit that rings.`);
    }
    const powers = raw.map((power, i) => power * musicVolumeAt(i * STEP, total, music, speech, hush) ** 2);
    const last = decibels(mean(powers.slice(-2)));
    if (inside(total - 1 / fps) && last > decibels(mean(powers)) - 12) warn(`Music ${track.name ?? nameOf(music.src)} is cut off at the end of the video. Give it a last chord that dies away, or a fadeOut of 1.5 seconds.`);
  }

  // How loud the voice is on average.
  let [loud, quiet, spoken] = [0, 0, 0];
  const lines: [from: number, to: number][] = [];
  for (const scene of plan.scenes) {
    for (const line of scene.narration) {
      const recording = line.file === null ? null : await open(line.file);
      if (!recording) continue;
      loud += recording.power(0, line.seconds) * line.seconds;
      quiet += recording.power(0, line.seconds, false, true) * line.seconds;
      spoken += line.seconds;
      lines.push([scene.from / fps + line.at, scene.from / fps + line.at + line.seconds]);
    }
  }

  const played = new Map<string, HeardSound[]>();
  for (const sound of heard) {
    if (sound.ambience) continue;
    const key = `${sound.src} ${sound.start}`;
    played.set(key, [...(played.get(key) ?? []), sound]);
  }
  const effects: Effect[] = [];
  for (const sounds of played.values()) {
    // The same frame can be reported twice if it was drawn again.
    const frames = [...new Map(sounds.map((sound) => [sound.frame, sound])).values()].sort((a, b) => a.frame - b.frame);
    const [first, last] = [frames[0], frames.at(-1)];
    const recording = first && (await open(first.src));
    if (!first || !last || !recording) continue;
    const name = recording.name ?? nameOf(first.src);
    const own = frames.map(({ second, rate }) => recording.power(second, rate / fps));
    // Ended before the part of the video that was rendered: nothing of it to judge.
    if (highest(own) === 0) continue;
    const peak = decibels(highest(own));
    const until = (last.frame + 1) / fps;
    const left = recording.seconds - last.second - last.rate / fps;
    const whole = !range || last.frame < range.to - 1 || range.to === plan.durationInFrames;
    // A fade counts too: it is in the volume, not in the recording.
    const faded = decibels(highest(frames.map(({ volume }) => volume ** 2))) - decibels(last.volume ** 2);
    const still = peak - decibels(recording.power(last.second, 0.1)) + faded;
    if (left > 0.15 && whole && still < RINGING) {
      const scene = plan.scenes.find(({ from, durationInFrames }) => last.frame + 1 === from + durationInFrames);
      warn(last.frame >= plan.durationInFrames - 1
        ? `Sound ${name} is cut off by the end of the video. Start it ${left.toFixed(1)}s earlier, or let the last picture stay longer.`
        : scene
          ? `Sound ${name} is cut off at ${until.toFixed(1)}s, where scene "${scene.id}" ends, ${left.toFixed(1)}s before its own end. Move it to the \`sounds\` of that scene in video.ts, so that it rings on.`
          : `Sound ${name} is cut off at ${until.toFixed(1)}s, ${left.toFixed(1)}s before its own end. Use its \`seconds\` for a soft end.`);
    } else if (left <= 0.15 && peak - decibels(recording.power(recording.seconds - 0.04, 0.03)) < RINGING - 4) {
      warn(`The file ${name} stops abruptly. Give it an end that dies away, or play it with \`seconds\`.`);
    }

    // The loudest stretch, as a level against the voice.
    const width = Math.max(1, Math.round(LOUDEST * fps));
    let best = { power: 0, onPhone: 0, frame: first.frame };
    frames.forEach((_, i) => {
      const part = frames.slice(i, i + width);
      const level = (onPhone: boolean) => part.reduce((sum, { second, rate, volume }) => sum + recording.power(second, rate / fps, false, onPhone) * volume ** 2, 0) / width;
      if (level(false) > best.power) best = { power: level(false), onPhone: level(true), frame: part[0]?.frame ?? first.frame };
    });
    if (best.power === 0) continue;
    const at = best.frame / fps;
    const above = spoken > 0 ? decibels(best.power) - decibels(loud / spoken) : null;
    effects.push({ name, at, above: above === null ? null : Math.round(above * 10) / 10 });
    if (above === null) continue;
    const over = lines.some(([from, to]) => at + LOUDEST > from && at < to);
    const lost = decibels(quiet / spoken) - decibels(best.onPhone);
    const factor = (aim: number) => (10 ** ((aim - above) / 20)).toFixed(2);
    if (over && above > EFFECT_COVERS) warn(`Sound ${name} at ${at.toFixed(1)}s covers the voice: ${above.toFixed(0)} dB louder. Multiply its volume by ${factor(-6)}, or move it between the words.`);
    else if (above > EFFECT_LOUD) warn(`Sound ${name} at ${at.toFixed(1)}s is ${above.toFixed(0)} dB louder than the voice, which hurts. Multiply its volume by ${factor(6)}.`);
    else if (lost > EFFECT_LOST) warn(`Sound ${name} at ${at.toFixed(1)}s cannot be heard on a phone: ${lost.toFixed(0)} dB below the voice. Raise it, choose a sound with more middle range, or leave it out.`);
  }
  return { effects: effects.sort((a, b) => a.at - b.at), findings };
};
