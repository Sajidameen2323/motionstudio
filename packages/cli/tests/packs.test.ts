import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProject } from "../src/create.ts";
import { describePack, describePacks, findPack, newPack, packFindings, packFolderOf, packForVideo, packLine, packReminder, packVoices, setPackVoice, stateOf, updatePack, usePack, type PackVersion } from "../src/packs.ts";

let root = "";
let packs = "";
beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "motionstudio-packs-"));
  packs = path.join(root, "packs");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** What `approve` writes, without the pictures that it asks for. The hash comes from the warning-free state. */
const approve = async (pack: PackVersion) => {
  const file = path.join(pack.directory, "pack.json");
  const { createHash } = await import("node:crypto");
  const hash = createHash("sha256");
  for (const name of ["characters.ts", "index.ts", "moves.ts", "style.ts", "voices.json"]) hash.update(name).update(readFileSync(path.join(pack.directory, name)));
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")) as object, approved: hash.digest("hex").slice(0, 16) }));
};
const video = (id: string, options: { pack: string; preset?: string }) => createProject({ id, ...options }, path.join(root, "projects"), packs);
const messages = (project: string) => packFindings(project, packs).map(({ level, message }) => `${level}: ${message}`);

describe("style packs", () => {
  it("starts with a name of its own, and never replaces one", () => {
    const pack = newPack("thenali-raman", { style: "paper-cutout" }, packs);
    const read = (file: string) => readFileSync(path.join(pack.directory, file), "utf8");
    expect(read("index.ts")).toContain('title: "Thenali Raman"');
    expect(read("style.ts")).toContain('extendStyle("paper-cutout"');
    for (const file of ["index.ts", "style.ts", "PACK.md"]) expect(read(file)).not.toMatch(/pack-id|Pack title/);
    expect(() => newPack("thenali-raman", {}, packs)).toThrow(/already exists/);
    expect(() => newPack("Thenali Raman", {}, packs)).toThrow(/kebab-case/);
    expect(() => findPack("nobody", packs)).toThrow(/Available: thenali-raman/);
    expect(() => findPack("../thenali-raman", packs)).toThrow(/No pack/);
  });

  it("is a draft, then approved, and says when it was changed after that", async () => {
    const pack = newPack("tales", {}, packs);
    expect(stateOf(pack)).toBe("draft");
    expect(() => updatePack("tales", "more", packs)).toThrow(/still a draft/);
    await approve(pack);
    expect(stateOf(pack)).toBe("approved");
    appendFileSync(path.join(pack.directory, "PACK.md"), "\nA note.\n");
    expect(stateOf(pack)).toBe("approved");
    appendFileSync(path.join(pack.directory, "style.ts"), "\n");
    expect(stateOf(pack)).toBe("changed");
    expect(() => updatePack("tales", "more", packs)).toThrow(/changed after it was approved/);
  });

  it("lists every pack with a number, what it is about, who is in it and who uses it", async () => {
    expect(describePacks(packs, path.join(root, "projects"))).toEqual([]);
    const pack = newPack("tales", { title: "Village tales" }, packs);
    newPack("woods", {}, packs);
    const list = () => describePacks(packs, path.join(root, "projects")).join("\n");
    expect(list()).toContain("1. Village tales (tales), v1 draft, not saved yet\n   About: not described yet\n   Characters: hero\n   Used by: no video yet");
    expect(list()).toContain("2. Woods (woods)");
    const notes = path.join(pack.directory, "PACK.md");
    writeFileSync(notes, readFileSync(notes, "utf8").replace(/One paragraph:.*/, "Small tales\nof a potter."));
    await approve(pack);
    video("one", { pack: "tales" });
    updatePack("tales", "a dog", packs);
    expect(list()).toContain("v1 saved; v2 draft, not saved yet\n   About: Small tales of a potter.");
    expect(list()).toContain("Used by: one (v1)");
    const shown = describePack(findPack("tales", packs), path.join(root, "projects")).join("\n");
    for (const part of ["Village tales (tales@2)", "ElevenLabs voices: none set", "- v2: a dog", "PACK.md"]) expect(shown).toContain(part);
  });

  it("keeps a video on its version when the pack is updated", async () => {
    const first = newPack("tales", {}, packs);
    await approve(first);
    const project = video("one", { pack: "tales" });
    const before = readFileSync(path.join(first.directory, "pack.json"), "utf8");
    expect(() => updatePack("tales", " ", packs)).toThrow(/what changes/);
    const second = updatePack("tales", "a darker turban", packs);
    expect(second.version).toBe(2);
    expect(stateOf(second)).toBe("draft");
    expect(readFileSync(path.join(second.directory, "PACK.md"), "utf8")).toContain("- v2: a darker turban");
    expect(readFileSync(path.join(first.directory, "pack.json"), "utf8")).toBe(before);
    expect(packFolderOf(project, packs)).toBe(first.directory);
    // Nobody has agreed to the second one yet, so new videos still get the first.
    expect(packForVideo("tales", packs).version).toBe(1);
    expect(packForVideo("tales@2", packs).version).toBe(2);
    expect(packLine(project, packs)).toBe("Pack tales@1");
    expect(packReminder(project)).toContain("Made with pack tales@1. Suggest");
    expect(packReminder(packs)).toBeNull();
    await approve(second);
    expect(packForVideo("tales", packs).version).toBe(2);
    expect(packLine(project, packs)).toContain("Version 2 is newer");
    expect(usePack(second, project)).toBe("tales@1");
    expect(packFolderOf(project, packs)).toBe(second.directory);
  });

  it("comes into a new video with or without a preset, and its voices stay", async () => {
    await approve(newPack("tales", {}, packs));
    const plain = readFileSync(path.join(video("plain", { pack: "tales" }), "video.ts"), "utf8");
    expect(plain).toContain("...pack.video,");
    expect(plain).not.toContain("style:");
    const joke = readFileSync(path.join(video("joke", { pack: "tales", preset: "comedy" }), "video.ts"), "utf8");
    for (const part of ['import { pack } from "./pack";', "...pack.video,", 'preset: "comedy"', "voices: { ...pack.video.voices, "]) expect(joke).toContain(part);
    expect(() => createProject({ id: "x", pack: "tales", style: "anime" }, path.join(root, "projects"), packs)).toThrow(/Leave out --style/);
    expect(existsSync(path.join(root, "projects/x"))).toBe(false);
  });

  it("takes an ElevenLabs voice for each character, and gives it back", async () => {
    const pack = newPack("tales", {}, packs);
    const [one, two] = ["a1B2c3D4e5F6g7H8i9J0", "Z1B2c3D4e5F6g7H8i9J0"];
    setPackVoice(pack, "hero", one);
    setPackVoice(pack, "narrator", two);
    expect(packVoices(pack)).toEqual({ hero: { elevenlabs: one }, narrator: { elevenlabs: two } });
    writeFileSync(path.join(pack.directory, "voices.json"), JSON.stringify({ hero: { elevenlabs: one, speed: 0.9 } }));
    setPackVoice(pack, "hero", "none");
    expect(packVoices(pack)).toEqual({ hero: { speed: 0.9 } });
    for (const wrong of [undefined, "Rachel", "sk_0123456789abcdef0123456789abcdef"]) expect(() => setPackVoice(pack, "hero", wrong)).toThrow(/voice id from ElevenLabs/);
    expect(() => setPackVoice(pack, "nobody", one)).toThrow(/not in index\.ts/);
    await approve(pack);
    expect(() => setPackVoice(pack, "hero", two)).toThrow(/approved.*pack tales update/);
    setPackVoice(updatePack("tales", "a new voice", packs), "hero", two);
    expect(packVoices(pack)).toEqual({ hero: { speed: 0.9 } });
    expect(packVoices(findPack("tales", packs))).toEqual({ hero: { speed: 0.9, elevenlabs: two } });
  });

  it("warns about a draft, and stops for a missing pack or a picture that cannot be found", async () => {
    const pack = newPack("tales", {}, packs);
    const project = video("one", { pack: "tales" });
    expect(messages(project)).toEqual([expect.stringMatching(/^warning: .*draft/)]);
    mkdirSync(path.join(pack.directory, "places"));
    writeFileSync(path.join(pack.directory, "places/Palace.tsx"), 'export const src = asset("palace.png");\n');
    expect(messages(project)[0]).toMatch(/^error: .*places.Palace\.tsx uses asset/);
    rmSync(packs, { recursive: true });
    expect(messages(project)).toEqual([expect.stringMatching(/^error: Pack tales@1 is not in/)]);
  });
});
