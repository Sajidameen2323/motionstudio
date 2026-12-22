// What is said, and when. Shared by the film (video.ts) and its music (score.ts), so both follow the voice.
export interface Line { text: string; at?: number; pause?: number }

export const SCENES: { id: "sand" | "dam" | "again" | "proof"; seconds: number; narration: Line[] }[] = [
  {
    id: "sand", seconds: 13.1,
    narration: [
      { text: "This looks like wet sand. But that speck is a truck.", at: 0.3 },
      { text: "These ripples are gravel, some as tall as a four-storey building.", pause: 0.5 },
      { text: "From the ground, you'd only see hills.", pause: 0.4 },
      { text: "What kind of water leaves ripples this big?", pause: 0.5 },
    ],
  },
  {
    id: "dam", seconds: 18.2,
    narration: [
      { text: "In the last ice age, a glacier blocked a valley in Idaho.", at: 0.35 },
      { text: "Behind it, a lake rose. Six hundred metres deep.", pause: 0.25 },
      { text: "But ice floats.", pause: 0.5 },
      { text: "The dam lifted.", pause: 1.3 },
      { text: "And the lake tore out, in a matter of days.", pause: 3 },
    ],
  },
  {
    id: "again", seconds: 6.3,
    narration: [{ text: "Then the ice crept back. The lake refilled, and broke again. Dozens of times.", at: 0.2 }],
  },
  {
    id: "proof", seconds: 18.1,
    narration: [
      { text: "In nineteen twenty three, a geologist said a giant flood had torn through the American Northwest.", at: 0.25 },
      { text: "Other experts fought him for decades.", pause: 0.3 },
      { text: "What helped him win? Photographs from the air.", pause: 0.4 },
      { text: "The proof was there all along. It was just too big to see.", pause: 0.5 },
    ],
  },
];
