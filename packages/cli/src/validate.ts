import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Finding } from "./analyse.ts";
import { engineVersion } from "./paths.ts";

/** Sounds that fit anything, and therefore say nothing. Fine now and then. */
const GENERAL = new Set(["whoosh", "pop", "thud", "tick", "chime", "riser"]);

/** Finds a video whose effects come from the animation and not from the things in the picture. */
const genericSounds = (directory: string): Finding | null => {
  const names = globSync("{video.ts,scenes/**/*.tsx}", { cwd: directory }).flatMap((file) => {
    const source = readFileSync(path.join(directory, file), "utf8");
    const used = [...source.matchAll(/<Sounds?\b[^>]*?\bname="(\w+)"/g), ...source.matchAll(/\bname:\s*"(\w+)",\s*at:/g)];
    return used.map(([, name = ""]) => name);
  });
  const general = names.filter((name) => GENERAL.has(name));
  if (general.length < 4 || general.length < names.length * 0.6) return null;
  return {
    level: "warning",
    message: `${general.length} of ${names.length} built-in effects are ${[...new Set(general)].join(", ")}, which fit anything. For each ask what the thing in the picture is made of: use its real sound (drop, page, card, tap, clink, message ...), or none.`,
  };
};

/** Checks that need the project's files: missing assets and engine version drift. */
export const checkProjectFiles = (directory: string): Finding[] => {
  const findings: Finding[] = [];
  for (const file of globSync("**/*.{ts,tsx}", { cwd: directory })) {
    const source = readFileSync(path.join(directory, file), "utf8");
    for (const [, argument = ""] of source.matchAll(/\b(?:asset|staticFile)\(\s*([^)]*?)\s*\)/g)) {
      const name = /^(["'`])([^"'`$]+)\1$/.exec(argument)?.[2];
      if (!name) {
        findings.push({
          level: "warning",
          message: `${file}: cannot check asset(${argument}). Use a plain string.`,
        });
      } else if (!existsSync(path.join(directory, "public", name))) {
        findings.push({ level: "error", message: `${file}: public/${name} does not exist.` });
      }
    }
  }

  const generic = genericSounds(directory);
  if (generic) findings.push(generic);

  const recordFile = path.join(directory, "project.json");
  if (!existsSync(recordFile)) {
    findings.push({
      level: "warning",
      message: "project.json is missing, so the engine version is unknown.",
    });
    return findings;
  }
  const built = (JSON.parse(readFileSync(recordFile, "utf8")) as { engineVersion?: string })
    .engineVersion;
  if (built !== engineVersion()) {
    findings.push({
      level: "warning",
      message: `Made with engine ${built ?? "unknown"}, now ${engineVersion()}. Check the changelog, then update project.json.`,
    });
  }
  return findings;
};
