// Runs a MotionStudio command from any folder: node motionstudio.mjs <command> [project] [options]
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { findHome, findWorkspace } from "./find-home.mjs";

const home = findHome();
const [command = "--help", ...rest] = process.argv.slice(2);
const installed = () => existsSync(path.join(home, "node_modules/@motionstudio/engine"));
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const [major = 0] = process.versions.node.split(".").map(Number);
if (major < 24) fail(`MotionStudio needs Node 24 or later. This is ${process.versions.node}.`);

if (command === "setup") {
  if (!installed()) {
    // One string, because on Windows npx is a script that only a shell can start. Nothing in it comes from outside.
    const { status } = spawnSync("npx -y pnpm@10 install --frozen-lockfile", { cwd: home, stdio: "inherit", shell: true });
    if (status !== 0 || !installed()) fail("The installation failed. See the messages above.");
  }
  const missing = ["ffmpeg", "ffprobe"].filter((tool) => spawnSync(tool, ["-version"], { stdio: "ignore" }).status !== 0);
  if (missing.length > 0) fail(`Not found on the PATH: ${missing.join(", ")}. Install FFmpeg, then run setup again.`);
  spawnSync(process.execPath, [path.join(home, "packages/cli/src/index.ts"), "blender"], { stdio: "inherit" });
  console.log(`Ready.\nEngine: ${home}\nProjects and renders: ${await findWorkspace(home)}`);
  process.exit(0);
}
if (!installed()) fail(`Not installed yet. Run: node "${process.argv[1]}" setup`);

// `check` alone tests the engine, `check <project>` one video. Everything else is the `ms` tool.
const args = command === "check" ? ["packages/cli/src/check.ts", ...rest] : ["packages/cli/src/index.ts", command, ...rest];
const workspace = await findWorkspace(home);
console.log(`MotionStudio: ${home}\nWorkspace: ${workspace}`);
const [script = "", ...options] = args;
const { status } = spawnSync(process.execPath, [path.join(home, script), ...options], { cwd: existsSync(workspace) ? workspace : home, stdio: "inherit", env: { ...process.env, MOTIONSTUDIO_CALLER: process.cwd() } });
process.exitCode = status ?? 1;
