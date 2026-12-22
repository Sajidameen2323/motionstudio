import { asset, type SceneInput } from "@motionstudio/engine";
import { FLASH_ONE, FLASH_TWO, type SCENES } from "./timing";

type Id = (typeof SCENES)[number]["id"];
/** Its level against the voice is set in score.ts, part by part. */
export const MUSIC = { src: asset("score.wav"), volume: 1, duckTo: 1, fadeIn: 0, fadeOut: 0 };

/** Seconds from the start of the scene to the light and to the wave. The words are measured in voice.json: see .on() in score.ts. */
const UP = 9.47;
const WHITE = 11.62;

/** All effects are here and none in the scenes, so that every one can ring on over a cut. */
export const SOUNDS: Record<Id, NonNullable<SceneInput["sounds"]>> = {
  train: [{ src: asset("carriage.wav"), at: 0, volume: 0.12, seconds: 5.4 }],
  hiroshima: [
    { src: asset("cicadas.wav"), at: 0, volume: 0.13, seconds: 7.4 },
    { src: asset("tram.wav"), at: 1.1, volume: 0.2 },
    { src: asset("light.wav"), at: UP + FLASH_ONE.light, volume: 0.3 },
    { src: asset("wave-one.wav"), at: UP + FLASH_ONE.wave, volume: 0.42 },
  ],
  after: [
    { src: asset("embers.wav"), at: 0.3, volume: 0.11, seconds: 6.2 },
    { src: asset("steam.wav"), at: 6.1, volume: 0.1 },
  ],
  nagasaki: [
    { src: asset("hammer.wav"), at: 1.0, volume: 0.22 },
    { src: asset("clock.wav"), at: 9.2, volume: 0.3 },
    { src: asset("light.wav"), at: WHITE + FLASH_TWO.light, volume: 0.34 },
    { src: asset("wave-two.wav"), at: WHITE + FLASH_TWO.wave, volume: 0.42 },
  ],
  again: [{ src: asset("paper.wav"), at: 0.35, volume: 0.3 }],
  many: [],
  third: [{ src: asset("river.wav"), at: -0.6, volume: 0.13, seconds: 5.1 }],
};
