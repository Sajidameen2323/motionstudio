// Makes the skill available to a coding agent, for every project:
//   node install.mjs            Claude Code. As a plugin, so the kinds of video are /motion-studio:<kind>
//   node install.mjs codex      Codex, in ~/.agents/skills. The kinds of video are $<kind>
//   node install.mjs <folder>   any other agent that reads Agent Skills from a folder
// It links instead of copying, so there is one version to maintain.
import { lstatSync, mkdirSync, readdirSync, readlinkSync, realpathSync, symlinkSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const skills = path.resolve(import.meta.dirname, "../..");
const home = path.dirname(skills);
const agent = process.argv[2] ?? "claude";
const claude = path.join(homedir(), ".claude/skills");

const install = (target, link) => {
  if (lstatSync(link, { throwIfNoEntry: false })) {
    let leads = "";
    try {
      leads = realpathSync(link);
    } catch {
      // A link whose target has moved: reported below.
    }
    if (leads === realpathSync(target)) console.log(`Already installed: ${link}`);
    else {
      console.error(`${link} already exists and is something else. Nothing was changed there.`);
      process.exitCode = 1;
    }
    return;
  }
  mkdirSync(path.dirname(link), { recursive: true });
  // A junction needs no administrator rights on Windows. Elsewhere the type is ignored.
  symlinkSync(target, link, "junction");
  console.log(`Installed: ${link}`);
};

/** Up to version 0.9 the skill was one link to `skill/motionstudio`, which no longer exists. */
const removeOld = (folder) => {
  const link = path.join(folder, "motionstudio");
  if (!lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) return;
  if (path.relative(path.join(home, "skill/motionstudio"), readlinkSync(link)) !== "") return;
  unlinkSync(link); // Not rmSync: on Windows that leaves a link whose target is gone.
  console.log(`Removed the link of the old version: ${link}`);
};

if (agent === "claude") {
  removeOld(claude);
  install(home, path.join(claude, "motion-studio"));
} else {
  const folder = agent === "codex" ? path.join(homedir(), ".agents/skills") : path.resolve(agent);
  removeOld(folder);
  for (const name of readdirSync(skills)) install(path.join(skills, name), path.join(folder, name));
}
console.log("Start a new session of your agent to use it.");
