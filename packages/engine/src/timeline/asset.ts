import { staticFile } from "remotion";

/**
 * URL of a file in the project's `public/` folder. Pass a plain string, not a variable:
 * `ms validate` scans for these calls to find missing files before rendering.
 * @capability timeline
 * @example <image href={asset("logo.svg")} width={200} height={200} />
 */
export const asset = (path: string): string => staticFile(path);
