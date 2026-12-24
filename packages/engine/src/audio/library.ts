import clash from "../../sounds/clash.wav";
import clink from "../../sounds/clink.wav";
import chime from "../../sounds/chime.wav";
import drift from "../../sounds/drift.wav";
import dusk from "../../sounds/dusk.wav";
import ember from "../../sounds/ember.wav";
import pop from "../../sounds/pop.wav";
import pour from "../../sounds/pour.wav";
import pulse from "../../sounds/pulse.wav";
import sip from "../../sounds/sip.wav";
import step from "../../sounds/step.wav";
import sting from "../../sounds/sting.wav";
import riser from "../../sounds/riser.wav";
import romp from "../../sounds/romp.wav";
import scribble from "../../sounds/scribble.wav";
import thud from "../../sounds/thud.wav";
import tick from "../../sounds/tick.wav";
import whoosh from "../../sounds/whoosh.wav";

/**
 * Built-in sound effects. Made by the engine, partly from recorded instruments in the public domain, so they need no licence or credit.
 * `lead` is the time from the start of the file to the moment that should match the picture.
 * - `whoosh`: fast movement, camera moves, transitions.
 * - `pop`: something small appears.
 * - `tick`: a counter step, a pointer, a detail.
 * - `thud`: something heavy lands.
 * - `chime`: success, an answer, an idea.
 * - `riser`: tension before a reveal, which is where it peaks.
 * - `scribble`: a line drawing itself.
 * - `clink`: a cup or glass is put down or touched.
 * - `step`: one footstep. `pour`: 1.6 seconds of liquid into a cup. `sip`: a drink.
 * - `sting`: three low notes that go down. A joke that lands, a plan that fails.
 * @capability audio
 * @example <Sound name="thud" at={landing} />
 */
export const sounds = {
  whoosh: { src: whoosh, lead: 0.2, seconds: 0.5 },
  pop: { src: pop, lead: 0, seconds: 0.16 },
  tick: { src: tick, lead: 0, seconds: 0.14 },
  thud: { src: thud, lead: 0, seconds: 0.9 },
  chime: { src: chime, lead: 0, seconds: 1.8 },
  riser: { src: riser, lead: 1.17, seconds: 1.6 },
  scribble: { src: scribble, lead: 0, seconds: 0.6 },
  clink: { src: clink, lead: 0, seconds: 0.5 },
  step: { src: step, lead: 0, seconds: 0.16 },
  pour: { src: pour, lead: 0, seconds: 1.6 },
  sip: { src: sip, lead: 0, seconds: 0.42 },
  sting: { src: sting, lead: 0, seconds: 1.1 },
} satisfies Record<string, { src: string; lead: number; seconds: number }>;

export type SoundName = keyof typeof sounds;

/**
 * Built-in music: our own tunes. Loops without a seam. Choose by the feeling of the story, not by its topic.
 * - `drift`: piano and marimba over warm strings. Explainers. 96 beats a minute, 40 seconds.
 * - `romp`: plucked strings, tuba, clarinet and bassoon, in good humour. Comedy. 132 beats a minute, 29 seconds.
 * - `ember`: slow piano over strings. Documentaries and stories. 66 beats a minute, 58 seconds.
 * - `pulse`: drums and short, hard strings that grow. Adverts. 120 beats a minute, 32 seconds: a beat every 0.5 seconds.
 * - `dusk`: plucked koto, bamboo flute and low bowed strings. Loss, mystery, old Japan. 72 beats a minute, 53 seconds.
 * - `clash`: war drums and driving strings, with a theme from the ninth bar. Battles, rivals. 138 beats a minute, 42 seconds.
 * @capability audio
 * @example defineVideo({ music: { src: tracks.drift }, ... })
 */
export const tracks = { drift, romp, ember, pulse, dusk, clash } satisfies Record<string, string>;
