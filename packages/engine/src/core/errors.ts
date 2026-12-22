/**
 * Error thrown for invalid engine input. Messages name the bad value and list the valid ones,
 * so an agent can correct the call without reading engine source.
 * @capability core
 * @example throw new MotionStudioError('Scene "hook" has no duration.')
 */
export class MotionStudioError extends Error {
  constructor(message: string) {
    super(`[MotionStudio] ${message}`);
    this.name = "MotionStudioError";
  }
}

/** Look up a named option, or fail with the list of valid names. */
export const pick = <T>(table: Readonly<Record<string, T>>, name: string, what: string): T => {
  if (Object.hasOwn(table, name)) return table[name] as T;
  throw new MotionStudioError(
    `Unknown ${what} "${name}". Valid: ${Object.keys(table).join(", ")}.`,
  );
};

/** Fail unless the value is a finite number. NaN otherwise spreads silently into blank frames. */
export const finite = (value: number, what: string): number => {
  if (Number.isFinite(value)) return value;
  throw new MotionStudioError(`${what} must be a finite number, got ${String(value)}.`);
};
