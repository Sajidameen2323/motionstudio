import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterAll, describe, expect, it } from "vitest";
import { ENGINE, ROOT } from "../src/paths.ts";

const SKILL = path.join(ROOT, "skill/motionstudio");
const scratch = mkdtempSync(path.join(tmpdir(), "motionstudio-skill-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const main = readFileSync(path.join(SKILL, "SKILL.md"), "utf8");
const references = readdirSync(path.join(SKILL, "references"));
const pages = new Map([["SKILL.md", main], ...references.map((name) => [name, readFileSync(path.join(SKILL, "references", name), "utf8")] as const)]);
const { entries } = JSON.parse(readFileSync(path.join(ENGINE, "manifest.json"), "utf8")) as {
  entries: { name: string; options?: string[]; fields?: { name: string; type: string }[] }[];
};
const run = (script: string, args: string[], env: Record<string, string> = {}) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(SKILL, "scripts", script), ...args], {
    cwd: scratch, encoding: "utf8", env: { ...process.env, ...env },
  });
  return { status, output: stdout + stderr };
};

describe("skill text", () => {
  it("follows the Agent Skills format", () => {
    const [, head = ""] = /^---\n([\s\S]*?)\n---\n/.exec(main.replaceAll("\r\n", "\n")) ?? [];
    expect(/^name: (.+)$/m.exec(head)?.[1]).toBe(path.basename(SKILL));
    const description = /^description: (.+)$/m.exec(head)?.[1] ?? "";
    expect(description.length).toBeGreaterThan(100);
    expect(description.length).toBeLessThanOrEqual(1024);
    expect(description).not.toMatch(/[<>]|: /);
    expect(main.split("\n").length).toBeLessThan(500);
  });

  it("links to every reference, and to nothing that is missing", () => {
    const links = [...main.matchAll(/\]\((references\/[^)]+)\)/g)].map(([, link = ""]) => link);
    for (const link of links) expect(existsSync(path.join(SKILL, link)), link).toBe(true);
    expect(new Set(links.map((link) => path.basename(link)))).toEqual(new Set(references));
  });

  it("names only parts that the engine has", () => {
    const known = new Set(entries.map(({ name }) => name));
    for (const [page, text] of pages) {
      const prose = text.replaceAll(/```[\s\S]*?```/g, "");
      for (const [, name = ""] of prose.matchAll(/`<?((?:[A-Z][a-z]+\w*|use[A-Z]\w+))/g)) {
        if (["Cup", "Math", "Date", "Clock", "useFrame", "useId", "useMemo"].includes(name)) continue; // An example, what lint forbids, and React itself.
        expect(known.has(name), `${page}: ${name}`).toBe(true);
      }
    }
  });

  it("offers every style, preset and reason to choose it, and no others", () => {
    const firstCells = (page: string) => [...(pages.get(page) ?? "").matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map(([, name]) => name);
    const optionsOf = (name: string) => entries.find((entry) => entry.name === name)?.options ?? [];
    expect(firstCells("visual-styles.md")).toEqual(optionsOf("styles"));
    const presets = [...(pages.get("storyboard.md") ?? "").matchAll(/^\| [^|]+ \| `([a-z-]+)` \|/gm)].map(([, name]) => name);
    expect(presets.toSorted()).toEqual(optionsOf("presets").toSorted());
  });

  it("shows only code that compiles", () => {
    const { config } = ts.readConfigFile(path.join(ROOT, "tsconfig.json"), (file) => ts.sys.readFile(file)) as { config: object };
    const { options } = ts.parseJsonConfigFileContent(config, ts.sys, ROOT);
    const files = new Map<string, string>();
    for (const [page, text] of pages) {
      for (const [i, [, code = ""]] of [...text.matchAll(/```tsx\r?\n([\s\S]*?)```/g)].entries()) {
        files.set(path.join(ROOT, "projects/example/scenes", `${page}-${i}.tsx`).replaceAll("\\", "/"), code);
      }
    }
    expect(files.size).toBeGreaterThan(4);
    const host = ts.createCompilerHost(options);
    const { fileExists, getSourceFile, readFile } = host;
    host.fileExists = (name) => files.has(name) || fileExists(name);
    host.readFile = (name) => files.get(name) ?? readFile(name);
    host.getSourceFile = (name, language, ...rest) => {
      const code = files.get(name);
      return code === undefined ? getSourceFile(name, language, ...rest) : ts.createSourceFile(name, code, language, true);
    };
    const program = ts.createProgram([...files.keys(), path.join(ENGINE, "src/assets.d.ts")], options, host);
    const problems = [...files.keys()].flatMap((name) => {
      const file = program.getSourceFile(name);
      return [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)]
        .map(({ messageText }) => `${path.basename(name)}: ${ts.flattenDiagnosticMessageText(messageText, " ")}`)
        // The other files of the example project.
        .filter((message) => !/Cannot find module '\.\/(?:scenes\/|voice)/.test(message));
    });
    expect(problems).toEqual([]);
  }, 60_000);
});

// Each of these starts Node once or more, which is slow on a busy computer.
describe("skill scripts", { timeout: 30_000 }, () => {
  it("shows what the engine has, from any folder", () => {
    const { status, output } = run("inspect-engine.mjs", []);
    expect(status).toBe(0);
    for (const text of ["<Camera>", "paper-cutout", "cast/dave"]) expect(output).toContain(text);
    const details = run("inspect-engine.mjs", ["show", "Camera"]).output;
    for (const text of ["shots?", "Shot (type", "zoom?"]) expect(details).toContain(text);
  });

  it("explains one character, style or prop", () => {
    expect(run("inspect-engine.mjs", ["show", "bea"]).output).toContain("baker");
    expect(run("inspect-engine.mjs", ["show", "cartoon"]).output).toMatch(/accent #[0-9A-F]{6}/i);
    const music = run("inspect-engine.mjs", ["show", "music"]).output;
    for (const text of ["VideoInput.music", "duckTo?"]) expect(music).toContain(text);
  });

  it("finds whole words, and admits what is missing", () => {
    const rain = run("inspect-engine.mjs", ["find", "rain"]).output;
    expect(rain).toContain("WeatherName");
    expect(rain).not.toContain("Grain");
    expect(run("inspect-engine.mjs", ["find", "dinosaur"]).output).toContain("does not have this");
    expect(run("inspect-engine.mjs", ["show", "Dinosaur"])).toMatchObject({ status: 1 });
  });

  it("passes commands and failures through", () => {
    const { status, output } = run("motionstudio.mjs", ["validate", "no-such-project"]);
    expect(status).toBe(1);
    expect(output).toContain('No project "no-such-project"');
    const help = run("motionstudio.mjs", ["--help"]).output;
    for (const [, command = ""] of main.matchAll(/`(create|validate|voice|still|preview|render)`/g)) expect(help).toContain(`ms ${command}`);
  });

  it("says so when it cannot find MotionStudio", () => {
    expect(run("motionstudio.mjs", ["--help"], { MOTIONSTUDIO_HOME: scratch })).toMatchObject({ status: 1 });
  });

  it("installs as a link that still finds the engine, and never replaces anything", () => {
    const folder = path.join(scratch, "skills");
    expect(run("install.mjs", [folder]).output).toContain("Installed");
    expect(run("install.mjs", [folder]).output).toContain("Already installed");
    const installed = spawnSync(process.execPath, [path.join(folder, "motionstudio/scripts/inspect-engine.mjs")], { cwd: scratch, encoding: "utf8" });
    expect(installed.stdout).toContain("MotionStudio engine");
    const taken = path.join(scratch, "taken");
    mkdirSync(path.join(taken, "motionstudio"), { recursive: true });
    expect(run("install.mjs", [taken])).toMatchObject({ status: 1 });
  });
});
