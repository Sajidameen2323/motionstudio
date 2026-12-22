// Makes the skill available to Claude Code: node install.mjs
// For Codex: node install.mjs ~/.agents/skills
// Default folder: ~/.claude/skills, for every project. It links instead of copying, so there is one version to maintain.
import { lstatSync, mkdirSync, realpathSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const skill = path.dirname(import.meta.dirname);
const link = path.join(path.resolve(process.argv[2] ?? path.join(homedir(), ".claude/skills")), path.basename(skill));

if (lstatSync(link, { throwIfNoEntry: false })) {
  let target = "";
  try {
    target = realpathSync(link);
  } catch {
    // A link whose target has moved: reported below.
  }
  if (target === realpathSync(skill)) console.log(`Already installed: ${link}`);
  else {
    console.error(`${link} already exists and is something else. Nothing was changed.`);
    process.exitCode = 1;
  }
} else {
  mkdirSync(path.dirname(link), { recursive: true });
  // A junction needs no administrator rights on Windows. Elsewhere the type is ignored.
  symlinkSync(skill, link, "junction");
  console.log(`Installed: ${link}\nIt leads to ${skill}. Start a new session of Claude Code or Codex to use it.`);
}
