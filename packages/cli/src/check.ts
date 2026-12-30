import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { findPack } from "./packs.ts";
import { CACHE, ENGINE, prepareWorkspace, projectDir, ROOT, UserError, WORKSPACE } from "./paths.ts";

type Check = [name: string, args: string[]];
const tool = (file: string) => path.join(ROOT, "node_modules", file);

/** `check`: the engine and everything around it. `check <project>`: the types and code rules of one video. `check packs/<name>`: of one pack. */
const id = process.argv[2];
const config = path.join(CACHE, `check-${(id ?? "").replaceAll(/[^a-z0-9-]/g, "-")}-${process.pid}.json`);

const engineChecks: Check[] = [
  ["types", [tool("typescript/bin/tsc"), "--noEmit"]],
  ["lint", [tool("eslint/bin/eslint.js"), ".", "--max-warnings=0"]],
  ["tests", [tool("vitest/vitest.mjs"), "run"]],
  ["manifest", ["packages/cli/src/index.ts", "manifest", "--check"]],
];

const projectChecks = (): Check[] => {
  const directory = id?.startsWith("packs/") ? findPack(id.slice("packs/".length)).directory : projectDir(id);
  prepareWorkspace();
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(config, JSON.stringify({
    extends: path.join(ROOT, "tsconfig.json"),
    include: [directory, path.join(ENGINE, "src/assets.d.ts")],
    exclude: [],
  }));
  return [
    ["types", [tool("typescript/bin/tsc"), "--noEmit", "-p", config]],
    ["lint", [tool("eslint/bin/eslint.js"), path.relative(WORKSPACE, directory), "--config", path.join(ROOT, "eslint.config.js"), "--max-warnings=0"]],
  ];
};

const run = ([name, args]: Check) =>
  new Promise<boolean>((resolve) => {
    const child = spawn(process.execPath, args, { cwd: id === undefined ? ROOT : WORKSPACE, windowsHide: true });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("close", (code) => {
      console.log(`${code === 0 ? "PASS" : "FAIL"} ${name}`);
      if (code !== 0) console.log(output);
      resolve(code === 0);
    });
  });

try {
  const checks = id === undefined ? engineChecks : projectChecks();
  const results: boolean[] = [];
  // Two at a time: most of these load the TypeScript compiler, which adds up on small machines.
  const worker = async () => {
    for (let next = checks.shift(); next; next = checks.shift()) results.push(await run(next));
  };
  await Promise.all([worker(), worker()]);
  process.exitCode = results.every(Boolean) ? 0 : 1;
} catch (error) {
  if (!(error instanceof UserError)) throw error;
  console.error(`ERROR ${error.message}`);
  process.exitCode = 1;
} finally {
  if (existsSync(config)) rmSync(config);
}
