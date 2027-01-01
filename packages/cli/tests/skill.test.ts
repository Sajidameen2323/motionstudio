import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterAll, describe, expect, it } from "vitest";
import { ENGINE, ROOT } from "../src/paths.ts";

const SKILLS = path.join(ROOT, "skills");
const SKILL = path.join(SKILLS, "motion-studio");
const helpers = ["style-pack"];
const kinds = readdirSync(SKILLS).filter((name) => name !== "motion-studio" && !helpers.includes(name));
const scratch = mkdtempSync(path.join(tmpdir(), "motionstudio-skill-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const main = readFileSync(path.join(SKILL, "SKILL.md"), "utf8");
const references = readdirSync(path.join(SKILL, "references"));
const pages = new Map([["SKILL.md", main], ...references.map((name) => [name, readFileSync(path.join(SKILL, "references", name), "utf8")] as const)]);
const kindPages = new Map([...kinds, ...helpers].map((name) => [name, readFileSync(path.join(SKILLS, name, "SKILL.md"), "utf8").replaceAll("\r\n", "\n")]));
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
    for (const [name, text] of [["motion-studio", main.replaceAll("\r\n", "\n")] as const, ...kindPages]) {
      const [, head = ""] = /^---\n([\s\S]*?)\n---\n/.exec(text) ?? [];
      expect(/^name: (.+)$/m.exec(head)?.[1]).toBe(name);
      expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      const description = /^description: (.+)$/m.exec(head)?.[1] ?? "";
      expect(description.length).toBeGreaterThan(100);
      expect(description.length).toBeLessThanOrEqual(1024);
      expect(description).not.toMatch(/[<>]|: /);
    }
    expect(main.split("\n").length).toBeLessThan(500);
  });

  it("links to every reference, and to nothing that is missing", () => {
    const links = [...main.matchAll(/\]\((references\/[^)]+)\)/g)].map(([, link = ""]) => link);
    for (const link of links) expect(existsSync(path.join(SKILL, link)), link).toBe(true);
    expect(new Set(links.map((link) => path.basename(link)))).toEqual(new Set(references));
  });

  it("lists every kind of video, and each leads to pages, a preset and a style that exist", () => {
    const listed = [...main.matchAll(/\]\(\.\.\/([a-z0-9-]+)\/SKILL\.md\) \| .*`([a-z0-9-]+)` preset, `([a-z0-9-]+)` style/g)];
    expect(listed.map(([, name]) => name).toSorted()).toEqual(kinds.toSorted());
    const optionsOf = (name: string) => entries.find((entry) => entry.name === name)?.options ?? [];
    for (const [, name = "", preset = "", style = ""] of listed) {
      const text = kindPages.get(name) ?? "";
      expect(text).toContain(`--preset ${preset} --style ${style} `);
      expect(optionsOf("presets")).toContain(preset);
      expect(optionsOf("styles")).toContain(style);
      const links = [...text.matchAll(/\]\((\.\.\/[^)]+)\)/g)].map(([, link = ""]) => link);
      expect(links).toContain("../motion-studio/SKILL.md");
      for (const link of links) expect(existsSync(path.join(SKILLS, name, link)), `${name}: ${link}`).toBe(true);
    }
  });

  it("sends the user to packs from every page, and explains each command of them", () => {
    for (const text of [main, ...kinds.map((name) => kindPages.get(name) ?? "")]) expect(text).toContain("../style-pack/SKILL.md");
    const text = kindPages.get("style-pack") ?? "";
    for (const procedure of ["Create", "List", "Show", "Update", "Squash", "Use"]) {
      expect(text).toContain(`](#${procedure.toLowerCase()})`);
      expect(text).toContain(`\n## ${procedure}\n`);
    }
    for (const action of ["new", "sheet", "save", "update", "squash", "use"]) expect(text).toContain(`pack <name> ${action}`);
    for (const [, link = ""] of text.matchAll(/\]\((\.\.\/[^)]+)\)/g)) expect(existsSync(path.join(SKILLS, "style-pack", link)), link).toBe(true);
  });

  it("is a plugin whose name is the namespace of the skills", () => {
    const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, ".claude-plugin", file), "utf8")) as { name: string; plugins?: { name: string }[] };
    expect(read("plugin.json").name).toBe("motion-studio");
    expect(read("marketplace.json").plugins?.map(({ name }) => name)).toEqual(["motion-studio"]);
  });

  it("names only parts that the engine has", () => {
    const known = new Set(entries.map(({ name }) => name));
    for (const [page, text] of [...pages, ...kindPages]) {
      const prose = text.replaceAll(/```[\s\S]*?```/g, "");
      for (const [, name = ""] of prose.matchAll(/`<?((?:[A-Z][a-z]+\w*|use[A-Z]\w+))/g)) {
        if (["Cup", "Math", "Date", "Clock", "useFrame", "useId", "useMemo"].includes(name)) continue; // An example, what lint forbids, and React itself.
        expect(known.has(name), `${page}: ${name}`).toBe(true);
      }
    }
  });

  it("explains only helpers for Blender that exist, and all of them", () => {
    const helper = readFileSync(path.join(ROOT, "packages/cli/blender/motionstudio.py"), "utf8");
    const defined = [...helper.matchAll(/^def ([a-z]\w*)\(/gm)].map(([, name = ""]) => name).filter((name) => name !== "color");
    const used = [...(pages.get("blender.md") ?? "").matchAll(/\bms\.(\w+)\(/g)].map(([, name = ""]) => name);
    expect(new Set(used)).toEqual(new Set(defined));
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
        .filter((message) => !/Cannot find module '\.(?:\/scenes\/|\/voice|\.\/art\/)/.test(message));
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

  it("keeps projects in a workspace outside the engine", () => {
    const workspace = path.join(scratch, "work");
    const env = { MOTIONSTUDIO_WORKSPACE: workspace };
    expect(run("motionstudio.mjs", ["create", "demo", "--preset", "comedy"], env)).toMatchObject({ status: 0 });
    for (const file of ["projects/demo/video.ts", "cast/dave.tsx", "node_modules/@motionstudio/engine/package.json"]) expect(existsSync(path.join(workspace, file)), file).toBe(true);
    // An update of the skill moves the engine, and leaves a link that leads nowhere.
    const link = path.join(workspace, "node_modules");
    unlinkSync(link);
    symlinkSync(path.join(scratch, "gone"), link, "junction");
    const good = run("motionstudio.mjs", ["check", "demo"], env);
    expect(good.output).toContain("PASS types");
    expect(good.output).toContain("PASS lint");
    writeFileSync(path.join(workspace, "projects/demo/scenes/Bad.tsx"), 'import { dave } from "../../../cast/dave";\nexport const wrong: number = dave.id;\nexport const luck = Math.random();\n');
    const bad = run("motionstudio.mjs", ["check", "demo"], env);
    expect(bad.status).toBe(1);
    expect(bad.output).toContain("FAIL types");
    expect(bad.output).toContain("Frames would flicker");
  }, 90_000);

  it("installs as a link that still finds the engine, and never replaces anything", () => {
    const folder = path.join(scratch, "skills");
    expect(run("install.mjs", [folder]).output).toContain("Installed");
    expect(run("install.mjs", [folder]).output).toContain("Already installed");
    const installed = spawnSync(process.execPath, [path.join(folder, "motion-studio/scripts/inspect-engine.mjs")], { cwd: scratch, encoding: "utf8" });
    expect(installed.stdout).toContain("MotionStudio engine");
    for (const kind of [...kinds, ...helpers]) expect(existsSync(path.join(folder, kind, "SKILL.md")), kind).toBe(true);
    const taken = path.join(scratch, "taken");
    mkdirSync(path.join(taken, "motion-studio"), { recursive: true });
    expect(run("install.mjs", [taken])).toMatchObject({ status: 1 });
  });
});
