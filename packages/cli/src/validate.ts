import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Finding } from "./analyse.ts";
import { engineVersion } from "./paths.ts";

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
