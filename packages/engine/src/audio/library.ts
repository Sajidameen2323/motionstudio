import buzz1 from "../../sounds/natural/buzz-1.wav";
import buzz2 from "../../sounds/natural/buzz-2.wav";
import bubble1 from "../../sounds/natural/bubble-1.wav";
import bubble2 from "../../sounds/natural/bubble-2.wav";
import bubble3 from "../../sounds/natural/bubble-3.wav";
import card1 from "../../sounds/natural/card-1.wav";
import card2 from "../../sounds/natural/card-2.wav";
import card3 from "../../sounds/natural/card-3.wav";
import clash from "../../sounds/clash.wav";
import click1 from "../../sounds/natural/click-1.wav";
import click2 from "../../sounds/natural/click-2.wav";
import clink1 from "../../sounds/natural/clink-1.wav";
import clink2 from "../../sounds/natural/clink-2.wav";
import clink3 from "../../sounds/natural/clink-3.wav";
import chime from "../../sounds/chime.wav";
import drift from "../../sounds/drift.wav";
import drop1 from "../../sounds/natural/drop-1.wav";
import drop2 from "../../sounds/natural/drop-2.wav";
import drop3 from "../../sounds/natural/drop-3.wav";
import dusk from "../../sounds/dusk.wav";
import ember from "../../sounds/ember.wav";
import lid1 from "../../sounds/natural/lid-1.wav";
import lid2 from "../../sounds/natural/lid-2.wav";
import message1 from "../../sounds/natural/message-1.wav";
import message2 from "../../sounds/natural/message-2.wav";
import message3 from "../../sounds/natural/message-3.wav";
import page1 from "../../sounds/natural/page-1.wav";
import page2 from "../../sounds/natural/page-2.wav";
import page3 from "../../sounds/natural/page-3.wav";
import paper1 from "../../sounds/natural/paper-1.wav";
import pop1 from "../../sounds/natural/pop-1.wav";
import pop2 from "../../sounds/natural/pop-2.wav";
import pop3 from "../../sounds/natural/pop-3.wav";
import pour1 from "../../sounds/natural/pour-1.wav";
import pulse from "../../sounds/pulse.wav";
import sip from "../../sounds/sip.wav";
import splash1 from "../../sounds/natural/splash-1.wav";
import splash2 from "../../sounds/natural/splash-2.wav";
import step1 from "../../sounds/natural/step-1.wav";
import step2 from "../../sounds/natural/step-2.wav";
import step3 from "../../sounds/natural/step-3.wav";
import sting from "../../sounds/sting.wav";
import riser from "../../sounds/riser.wav";
import romp from "../../sounds/romp.wav";
import scribble1 from "../../sounds/natural/scribble-1.wav";
import scribble2 from "../../sounds/natural/scribble-2.wav";
import scribble3 from "../../sounds/natural/scribble-3.wav";
import tap1 from "../../sounds/natural/tap-1.wav";
import tap2 from "../../sounds/natural/tap-2.wav";
import tap3 from "../../sounds/natural/tap-3.wav";
import thud1 from "../../sounds/natural/thud-1.wav";
import thud2 from "../../sounds/natural/thud-2.wav";
import thud3 from "../../sounds/natural/thud-3.wav";
import tick1 from "../../sounds/natural/tick-1.wav";
import tick2 from "../../sounds/natural/tick-2.wav";
import tick3 from "../../sounds/natural/tick-3.wav";
import typing1 from "../../sounds/natural/typing-1.wav";
import whoosh1 from "../../sounds/natural/whoosh-1.wav";
import whoosh2 from "../../sounds/natural/whoosh-2.wav";
import whoosh3 from "../../sounds/natural/whoosh-3.wav";

/** One recording of a sound: the file, the moment in it that should match the picture, and its length, in seconds. */
export type SoundTake = { src: string; lead: number; seconds: number };

const takes = (...list: [src: string, lead: number, seconds: number][]) => list.map(([src, lead, seconds]): SoundTake => ({ src, lead, seconds }));

/**
 * Built-in sound effects. Nearly all are recordings of real things, softened and in the public domain, so they need no licence or credit.
 * Choose by what the thing in the picture is made of, and leave out what nothing in the picture would make.
 * Water: `drop`, `bubble`, `splash` (small), `pour` (2 seconds).
 * Paper: `page` turns, `paper` slides, `card` is laid down, `scribble` is a pencil for 0.8 seconds.
 * Wood and hand: `tap` a knuckle on wood, `tick` a fingertip, `thud` something heavy is set down, `step` a footstep on wood.
 * Kitchen: `clink` glass or crockery, `lid` a cap comes off, `sip` a drink.
 * Desk and phone: `click` a mouse button, `typing` (2 seconds), `message` a soft phone tone, `buzz` a phone hums on a table.
 * Air and mouth: `whoosh` something soft passes, `pop` made with the lips.
 * Music, for when the story needs it and not for things: `chime` an answer, `riser` tension that peaks at the reveal, `sting` a joke that fails.
 * @capability audio
 * @example <Sound name="drop" at={landing} />
 */
export const sounds = {
  drop: takes([drop1, 0, 0.3], [drop2, 0.03, 0.37], [drop3, 0, 0.3]),
  bubble: takes([bubble1, 0, 0.5], [bubble2, 0, 0.21], [bubble3, 0, 0.47]),
  splash: takes([splash1, 0, 0.17], [splash2, 0, 0.19]),
  pour: takes([pour1, 0, 2]),
  page: takes([page1, 0.56, 0.86], [page2, 0.51, 1.1], [page3, 0.46, 0.82]),
  paper: takes([paper1, 0, 0.37]),
  card: takes([card1, 0.02, 0.15], [card2, 0.16, 0.31], [card3, 0.17, 0.32]),
  scribble: takes([scribble1, 0, 0.8], [scribble2, 0, 0.8], [scribble3, 0, 0.8]),
  tap: takes([tap1, 0, 0.25], [tap2, 0, 0.27], [tap3, 0, 0.27]),
  tick: takes([tick1, 0, 0.18], [tick2, 0, 0.15], [tick3, 0, 0.18]),
  thud: takes([thud1, 0, 0.28], [thud2, 0, 0.35], [thud3, 0, 0.35]),
  step: takes([step1, 0, 0.16], [step2, 0, 0.06], [step3, 0, 0.2]),
  clink: takes([clink1, 0, 0.19], [clink2, 0, 0.47], [clink3, 0, 0.33]),
  lid: takes([lid1, 0, 0.26], [lid2, 0, 0.25]),
  sip: takes([sip, 0, 0.42]),
  click: takes([click1, 0, 0.13], [click2, 0, 0.13]),
  typing: takes([typing1, 0, 2.18]),
  message: takes([message1, 0, 0.51], [message2, 0, 0.53], [message3, 0, 0.54]),
  buzz: takes([buzz1, 0, 0.69], [buzz2, 0, 0.79]),
  whoosh: takes([whoosh1, 0.07, 0.51], [whoosh2, 0.21, 0.49], [whoosh3, 0.58, 0.79]),
  pop: takes([pop1, 0, 0.26], [pop2, 0, 0.26], [pop3, 0, 0.26]),
  chime: takes([chime, 0, 1.8]),
  riser: takes([riser, 1.17, 1.6]),
  sting: takes([sting, 0, 1.1]),
} satisfies Record<string, SoundTake[]>;

export type SoundName = keyof typeof sounds;

/** Small, fixed differences between one time and the next, as between two knocks of one hand. The same number always gives the same. */
export const variation = (index: number) => {
  const swing = (step: number) => Math.sin((index + 1) * step);
  return { rate: 1 + 0.045 * swing(2.4), volume: 0.88 + 0.12 * swing(4.1) };
};

/** Which take is heard at a moment. Another moment usually gives another one, and a new render of the same video never does. */
export const takeAt = (at: number, count: number): number => Math.floor(Math.abs(at) * 7.3 + 0.5) % count;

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
