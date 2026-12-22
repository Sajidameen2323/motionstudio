import { loadFont } from "@remotion/fonts";
import { createContext, useContext, useState, type ReactNode } from "react";
import { cancelRender } from "remotion";
import { MotionStudioError } from "../core/errors";
import { resolveStyle, type StyleName } from "./library";
import type { StyleDefinition } from "./types";

const StyleContext = createContext<StyleDefinition | null>(null);
const loading = new Map<string, { promise: Promise<unknown>; done: boolean }>();

/** Fonts block rendering until ready, so no frame is ever captured in a fallback font. */
export const fontsOf = (style: StyleDefinition): { promise: Promise<unknown>; done: boolean } => {
  const all = style.type.fonts.map((font) => {
    const known = loading.get(font.url);
    if (known) return known;
    const entry = { promise: Promise.resolve() as Promise<unknown>, done: false };
    entry.promise = loadFont({ ...font, format: "woff2" }).then(
      () => { entry.done = true; },
      (error: unknown) => cancelRender(error),
    );
    loading.set(font.url, entry);
    return entry;
  });
  return { promise: Promise.all(all.map(({ promise }) => promise)), done: all.every(({ done }) => done) };
};

export interface StyleProviderProps {
  /** Built-in style name or a custom style. */
  style: StyleName | StyleDefinition;
  children: ReactNode;
}

/**
 * Applies a style to everything inside it and loads its fonts. `defineVideo` adds one for you:
 * use it directly only to show two styles in the same scene.
 * @capability styles
 * @preview styles
 * @example <StyleProvider style="cartoon"><Panel /></StyleProvider>
 */
export const StyleProvider = ({ style, children }: StyleProviderProps) => {
  const resolved = resolveStyle(style);
  useState(() => fontsOf(resolved));
  return <StyleContext.Provider value={resolved}>{children}</StyleContext.Provider>;
};

/** For the clock, which also works outside any style. */
export const useMaybeStyle = (): StyleDefinition | null => useContext(StyleContext);

/**
 * The active style. Read colours, fonts and shape values from here instead of hardcoding them.
 * @capability styles
 * @example const { palette, type } = useStyle()
 */
export const useStyle = (): StyleDefinition => {
  const style = useContext(StyleContext);
  if (!style) {
    throw new MotionStudioError("No active style. Wrap the component in <StyleProvider>.");
  }
  return style;
};
