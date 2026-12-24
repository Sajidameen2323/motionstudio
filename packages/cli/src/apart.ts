import { fork } from "node:child_process";

/** Set in the process that does the work. */
const MARK = "MOTIONSTUDIO_APART";
export const isApart = (): boolean => process.env[MARK] === "1" && process.send !== undefined;

/**
 * Runs a script again in a process of its own, and ends that process as soon as it reports that it is done.
 * On Windows a process that has loaded the speech model sometimes freezes while it shuts down, after all its work
 * (4 of 18 runs on a busy computer). Ended from outside it never gets that far. Resolves to its exit code.
 */
export const runApart = (script: string, args: readonly string[]): Promise<number> =>
  new Promise((resolve, reject) => {
    const child = fork(script, args, { env: { ...process.env, [MARK]: "1" }, stdio: "inherit" });
    let code: number | undefined;
    child.on("message", (message) => {
      code = Number(message);
      child.kill("SIGKILL");
    });
    child.on("error", reject);
    // Without a report it ended by itself: a crash, or somebody stopped it.
    child.on("exit", (own) => { resolve(code ?? own ?? 1); });
  });

/** In the process of its own: everything is printed and written, so it may be ended now. */
export const reportDone = async (): Promise<void> => {
  for (const stream of [process.stdout, process.stderr]) await new Promise<void>((done) => stream.write("", () => { done(); }));
  // Waits to be ended. If the other process is gone, nobody will do it.
  setInterval(() => { if (!process.connected) process.kill(process.pid, "SIGKILL"); }, 500);
  process.send?.(Number(process.exitCode ?? 0));
};
