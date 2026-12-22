import { spawn } from "node:child_process";
import { ROOT } from "./paths.ts";

/** Runs every fast check and reports all failures, instead of stopping at the first. */
const checks: [name: string, args: string[]][] = [
  ["types", ["node_modules/typescript/bin/tsc", "--noEmit"]],
  ["lint", ["node_modules/eslint/bin/eslint.js", ".", "--max-warnings=0"]],
  ["tests", ["node_modules/vitest/vitest.mjs", "run"]],
  ["manifest", ["packages/cli/src/index.ts", "manifest", "--check"]],
];

const run = ([name, args]: [string, string[]]) =>
  new Promise<boolean>((resolve) => {
    const child = spawn(process.execPath, args, { cwd: ROOT, windowsHide: true });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("close", (code) => {
      console.log(`${code === 0 ? "PASS" : "FAIL"} ${name}`);
      if (code !== 0) console.log(output);
      resolve(code === 0);
    });
  });

const results: boolean[] = [];
// Two at a time: most of these load the TypeScript compiler, which adds up on small machines.
const worker = async () => {
  for (let next = checks.shift(); next; next = checks.shift()) results.push(await run(next));
};
await Promise.all([worker(), worker()]);
process.exitCode = results.every(Boolean) ? 0 : 1;
