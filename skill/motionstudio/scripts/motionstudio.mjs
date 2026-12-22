// Runs a MotionStudio command from any folder: node motionstudio.mjs <command> [project] [options]
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { findHome } from "./find-home.mjs";

const home = findHome();
const [major = 0] = process.versions.node.split(".").map(Number);
const problem =
  major < 24 ? `MotionStudio needs Node 24 or later. This is ${process.versions.node}.`
  : !existsSync(path.join(home, "node_modules")) ? `Install first. In ${home} run: npx -y pnpm@10 install`
  : undefined;
if (problem) {
  console.error(problem);
  process.exit(1);
}

const [command, ...rest] = process.argv.slice(2);
// `check` tests the whole repository, for changes to the engine. Everything else is the `ms` tool.
const script = command === "check" ? "packages/cli/src/check.ts" : "packages/cli/src/index.ts";
console.log(`MotionStudio: ${home}`);
const { status } = spawnSync(
  process.execPath,
  [path.join(home, script), ...(command === "check" ? rest : [command ?? "--help", ...rest])],
  { cwd: home, stdio: "inherit" },
);
process.exitCode = status ?? 1;
