import type { Move } from "@motionstudio/engine";

/** What only this character does. Two to four are enough. Beats are counted from `at`, so a move fits on any word. */
export const heroMoves = {
  idea: (at) => [
    { at, look: "up-right", gesture: "think", expression: "suspicious" },
    { at: at + 0.9, look: "ahead", gesture: "point-up", expression: "inspired" },
  ],
} satisfies Record<string, Move>;
