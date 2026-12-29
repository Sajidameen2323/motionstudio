/**
 * What the user's own sound library starts with: everyday things that a public recording for the engine could not be found for,
 * or that sound much better made for their place. A description names one thing, what it is made of, where it is and how close.
 */
export const STARTER_SOUNDS: Record<string, { effect: string; seconds: number }> = {
  "water-drop": { effect: "One single drop of water falls into a still bowl of water in a quiet kitchen, close, soft and round", seconds: 1 },
  "tap-drips": { effect: "A kitchen tap drips slowly into a sink with a little water, four drops, irregular, close and soft", seconds: 4 },
  "tea-pour": { effect: "Hot tea is poured from a small pot into a ceramic cup, gently, close, in a quiet room", seconds: 3 },
  "tea-sip": { effect: "One person takes a small quiet sip from a cup, close, natural, then a soft breath out", seconds: 1.5 },
  "cup-down": { effect: "A ceramic cup is set down gently on its saucer on a wooden table, close", seconds: 1 },
  "spoon-stir": { effect: "A teaspoon stirs tea slowly in a ceramic cup, soft and close", seconds: 2.5 },
  "phone-message": { effect: "One gentle phone message tone like two soft marimba notes, from a phone lying on a wooden table in a quiet room", seconds: 1 },
  "phone-buzz": { effect: "A mobile phone vibrates twice on a wooden table, recorded close in a quiet room, soft rattle", seconds: 1.5 },
  "messages-pile-up": { effect: "Phone messages arrive on one phone on a wooden table, first one, then more and faster until they overlap: soft tones and short vibrations, quiet room", seconds: 5 },
  "typing-phone": { effect: "Thumbs type a short message on a phone screen, very soft taps, close", seconds: 2 },
  "door-soft": { effect: "A wooden room door closes gently and the latch falls in, inside a quiet house", seconds: 1.5 },
  "light-switch": { effect: "One old wall light switch is pressed, a small soft click in a quiet room", seconds: 0.5 },
  "book-close": { effect: "A thick hardcover book is closed by hand, soft and full, close", seconds: 1 },
  "chair-back": { effect: "A wooden chair is pushed back a little on a wooden floor, short, not squeaky", seconds: 1 },
  "coat": { effect: "Someone puts on a woollen coat, soft rustle of cloth, close", seconds: 1.5 },
  "breath-out": { effect: "One person breathes out slowly in relief, close and quiet", seconds: 1.5 },
  "match": { effect: "One wooden match is struck on its box and burns softly, close", seconds: 2 },
  "leaves-step": { effect: "Three slow footsteps on dry autumn leaves in a quiet forest, close to the ground", seconds: 2.5 },
  "bird-call": { effect: "One garden songbird sings a short phrase in the morning, not far away, open air", seconds: 2.5 },
};
