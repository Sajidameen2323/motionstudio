// What is said, and when. Shared by the film (video.ts) and its music (score.ts), so both follow the voice.
// Lines of one scene are read in one take. One scene can hold several shots.
export interface Line { text: string; say?: string; at?: number; pause?: number }

export const SCENES: { id: "train" | "hiroshima" | "after" | "nagasaki" | "again" | "many" | "third"; seconds: number; narration: Line[] }[] = [
  { id: "train", seconds: 4.9, narration: [{ text: "He survived an atomic bomb. Then he took the train home. To Nagasaki.", at: 0.1 }] },
  {
    id: "hiroshima", seconds: 11.75,
    narration: [
      { text: "Hiroshima, August sixth, nineteen forty five. Tsutomu Yamaguchi, a young engineer from Nagasaki, is here for work.", at: 0.15 },
      { text: "At eight fifteen, he looks up.", say: "At eight fifteen... he looks up.", pause: 0.2 },
    ],
  },
  {
    id: "after", seconds: 9.2,
    narration: [
      { text: "Three kilometres from the blast, burned and half deaf, he lives. Most of the city is gone.", at: 0.25 },
      { text: "The next day, he finds that train.", say: "The next day... he finds that train.", pause: 0.25 },
    ],
  },
  {
    id: "nagasaki", seconds: 14.0,
    narration: [
      { text: "Nagasaki is still whole. On the third day, bandaged, he goes to work.", at: 0.1 },
      { text: "He tells his boss that one bomb destroyed a city. His boss doesn't believe him.", pause: 0.15 },
      { text: "He's still explaining, when the room turns white.", pause: 0.15 },
    ],
  },
  { id: "again", seconds: 6.0, narration: [{ text: "Again, three kilometres. Again, he lives. Tens of thousands do not.", at: 0.25 }] },
  {
    id: "many", seconds: 9.5,
    narration: [
      { text: "About a hundred and sixty five people are thought to have survived both. Japan officially recognised just one.", at: 0.1 },
      { text: "He spent his last years asking for a world without these weapons.", pause: 0.2 },
    ],
  },
  { id: "third", seconds: 4.6, narration: [{ text: "Two cities. There has never been a third.", at: 0.15 }] },
];

/** The two flashes and their pressure waves, in seconds after a spoken word begins. Pictures, effects and music all use these. */
export const FLASH_ONE = { word: "up", light: 0.38, wave: 1.13 };
export const FLASH_TWO = { word: "white", light: 0.08, wave: 1.28 };
