import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { artJobs, makeArt } from "../src/art.ts";
import { fillWorkflow, findComfy, recipeFor, type Files, type PictureOrder, type Workflow } from "../src/comfy.ts";
import { keepSubject } from "../src/cutout.ts";
import { probe } from "../src/media.ts";
import { allowTool } from "../src/settings.ts";

let directory = "";
beforeEach(() => { directory = mkdtempSync(path.join(os.tmpdir(), "motionstudio-art-")); });
afterEach(() => { vi.unstubAllEnvs(); rmSync(directory, { recursive: true, force: true }); });

const order: PictureOrder = { prompt: "a valley", avoid: "text", width: 1920, height: 1088, seed: 7 };
const none: Files = { checkpoints: [], diffusion: [], encoders: [], vae: [] };
const zImage: Files = { ...none, diffusion: ["z_image_turbo_bf16.safetensors"], encoders: ["qwen_3_4b.safetensors"], vae: ["ae.safetensors"] };
const draw = (file: string, filter: string) => { execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", filter, "-frames:v", "1", file]); return file; };
const wish = (wishes: unknown) => { writeFileSync(path.join(directory, "art.json"), JSON.stringify(wishes)); };

describe("recipes", () => {
  it("connects only nodes that are there", () => {
    for (const files of [zImage, { ...none, checkpoints: ["flux1-schnell-fp8.safetensors"] }, { ...none, checkpoints: ["sd_xl_base_1.0.safetensors"] }]) {
      const workflow = recipeFor(files)?.build(order) ?? {};
      expect(Object.keys(workflow).length).toBeGreaterThan(5);
      for (const { inputs } of Object.values(workflow)) for (const value of Object.values(inputs)) if (Array.isArray(value)) expect(workflow).toHaveProperty(String(value[0]));
      expect(JSON.stringify(workflow)).toContain("a valley");
    }
  });

  it("takes a model with an unknown licence only when it is named", () => {
    const files = { ...none, checkpoints: ["flux1-dev-fp8.safetensors", "pretty.safetensors"] };
    expect(recipeFor(files)).toBeUndefined();
    expect(recipeFor(files, "pretty")).toMatchObject({ name: "pretty.safetensors", note: expect.stringContaining("licence") as string });
    expect(recipeFor(files, "other")).toBeUndefined();
    expect(recipeFor({ ...zImage, encoders: [] })).toBeUndefined();
  });

  it("fills a workflow of the user, whatever the description contains", () => {
    const own = { 3: { class_type: "KSampler", inputs: { seed: "{seed}", model: ["4", 0] } }, 6: { class_type: "CLIPTextEncode", inputs: { text: "best, {prompt}" } } };
    const filled = fillWorkflow(own, { ...order, prompt: 'a "red" $& door' });
    expect(filled).toEqual({ 3: { class_type: "KSampler", inputs: { seed: 7, model: ["4", 0] } }, 6: { class_type: "CLIPTextEncode", inputs: { text: 'best, a "red" $& door' } } });
    expect(() => fillWorkflow({ nodes: [] }, order)).toThrow("Export (API)");
    expect(() => fillWorkflow({ 1: { class_type: "SaveImage", inputs: {} } }, order)).toThrow("{prompt}");
  });
});

describe("art.json", () => {
  it("explains what is wrong with a wish", () => {
    const jobs = (wishes: unknown) => () => artJobs(wishes, directory, "reel");
    expect(jobs({ Bad: { prompt: "a" } })).toThrow("lower-case");
    expect(jobs({ a: { prompt: "a", from: "b.png" } })).toThrow("either");
    expect(jobs({ a: { prompt: "a", size: 3 } })).toThrow("unknown: size");
    expect(jobs({ a: { prompt: "a", cutout: "cat" } })).toThrow("thing, anime, person");
    expect(jobs({ a: { from: "../secret.png", cutout: "thing" } })).toThrow("outside the project");
    expect(jobs({ a: { from: "none.png", cutout: "thing" } })).toThrow("does not exist");
    expect(() => artJobs({ a: { prompt: "a" } }, directory)).toThrow("needs `shape`");
    expect(artJobs({ a: { prompt: "a" } }, directory, "reel")[0]).toMatchObject({ shape: "reel" });
  });
});

it("keeps the subject with its soft edge, and clears what lies around it", () => {
  const width = 100;
  const alpha = new Uint8Array(width * 100);
  const fill = (x: number, y: number, w: number, h: number, value: number) => { for (let j = y; j < y + h; j++) alpha.fill(value, j * width + x, j * width + x + w); };
  fill(30, 40, 20, 50, 255);
  fill(50, 40, 1, 50, 60); // A soft edge.
  fill(51, 45, 2, 2, 255); // A lock of hair.
  fill(20, 2, 40, 1, 200); // A curtain rod.
  fill(70, 60, 20, 20, 50); // A pale smudge.
  const kept = keepSubject(alpha, width);
  expect(kept?.subject).toMatchObject({ x: 30, y: 40, width: 23, height: 50 });
  const at = (x: number, y: number) => kept?.alpha[y * width + x];
  expect([at(35, 50), at(50, 50), at(52, 45), at(30, 2), at(75, 65)]).toEqual([255, 60, 255, 0, 0]);
  expect(keepSubject(new Uint8Array(50), 10)).toBeNull();
});

/** Answers as ComfyUI's server.py does. */
describe("with a stand-in for ComfyUI", () => {
  let server: Server;
  let sent: Workflow[] = [];
  let freed = 0;
  let mode: "good" | "refuse" | "break" = "good";
  let polls = 0;
  beforeEach(async () => {
    [sent, freed, mode, polls] = [[], 0, "good", 0];
    const picture = readFileSync(draw(path.join(directory, "source.png"), "color=red:s=64x64"));
    server = createServer((request, response) => {
      const url = new URL(request.url ?? "", "http://localhost");
      const json = (value: unknown, status = 200) => { response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value)); };
      let body = "";
      request.on("data", (chunk: Buffer) => (body += chunk.toString()));
      request.on("end", () => {
        if (url.pathname === "/system_stats") json({ system: { comfyui_version: "1.2" }, devices: [{ name: "Test card" }] });
        else if (url.pathname === "/models/diffusion_models") json(zImage.diffusion);
        else if (url.pathname === "/models/text_encoders") json(zImage.encoders);
        else if (url.pathname === "/models/vae") json(zImage.vae);
        else if (url.pathname === "/prompt" && mode === "refuse") json({ error: { message: "Prompt outputs failed validation" }, node_errors: { 1: { class_type: "UNETLoader", errors: [{ message: "Value not in list", details: "unet_name" }] } } }, 400);
        else if (url.pathname === "/prompt") { sent.push((JSON.parse(body) as { prompt: Workflow }).prompt); json({ prompt_id: "p1", number: 1, node_errors: {} }); }
        else if (url.pathname === "/history/p1" && polls++ % 2 === 0) json({});
        else if (url.pathname === "/history/p1" && mode === "break") json({ p1: { outputs: {}, status: { status_str: "error", completed: false, messages: [["execution_error", { node_type: "KSampler", exception_message: "out of memory\n" }]] } } });
        else if (url.pathname === "/history/p1") json({ p1: { outputs: { picture: { images: [{ filename: "a b.png", subfolder: "", type: "temp" }] } }, status: { status_str: "success", completed: true, messages: [] } } });
        else if (url.pathname === "/view" && url.searchParams.get("filename") === "a b.png" && url.searchParams.get("type") === "temp") response.end(picture);
        else if (url.pathname === "/free") { freed++; response.end(); }
        else response.writeHead(404).end();
      });
    });
    await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
    vi.stubEnv("COMFYUI_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  });
  afterEach(() => new Promise((resolve) => server.close(resolve)));
  const quiet = { pause: 5, log: () => undefined };

  it("asks first, paints once, keeps every take, and gives the graphics card back", async () => {
    wish({ valley: { prompt: "a valley", shape: "reel" } });
    expect(await makeArt(directory, { ...quiet, check: true })).toMatchObject({ made: 0, missing: 1 });
    await expect(makeArt(directory, quiet)).rejects.toThrow("ComfyUI needs the user's permission");
    expect(sent).toEqual([]);
    allowTool(directory, "comfyui", true);
    expect(await makeArt(directory, quiet)).toMatchObject({ made: 1, reused: 0, missing: 0 });
    expect(sent[0]?.size?.inputs).toMatchObject({ width: 1088, height: 1920 });
    expect(freed).toBe(1);
    expect(await probe(path.join(directory, "public/art/valley.png"))).toMatchObject({ width: 64, height: 64 });
    expect(await makeArt(directory, quiet)).toMatchObject({ made: 0, reused: 1 });
    wish({ valley: { prompt: "a valley", shape: "reel", take: 2 } });
    expect(await makeArt(directory, quiet)).toMatchObject({ made: 1 });
    expect(sent.map(({ sampler }) => sampler?.inputs.seed)[0]).not.toBe(sent[1]?.sampler?.inputs.seed);
    expect(readdirSync(path.join(directory, "art"))).toHaveLength(2);
  });

  it("cuts out and trims to the figure, without painting it again when only the cut changes", async () => {
    const figure = draw(path.join(directory, "figure.png"), "color=blue:s=20x30,format=rgba,pad=64:64:10:12:color=black@0");
    const cut = vi.fn((_: string, output: string) => { copyFileSync(figure, output); return Promise.resolve(); });
    allowTool(directory, "comfyui", true);
    wish({ hero: { prompt: "a hero", shape: "square", cutout: "anime" } });
    await expect(makeArt(directory, { ...quiet, cut })).rejects.toThrow("rembg needs the user's permission");
    expect(sent).toEqual([]);
    allowTool(directory, "rembg", true);
    expect(await makeArt(directory, { ...quiet, cut })).toMatchObject({ made: 1 });
    expect(await probe(path.join(directory, "public/art/hero.png"))).toMatchObject({ width: 20, height: 30 });
    wish({ hero: { prompt: "a hero", shape: "square", cutout: "thing" } });
    expect(await makeArt(directory, { ...quiet, cut })).toMatchObject({ made: 1 });
    expect(sent).toHaveLength(1);
    expect(cut.mock.calls.map((call: unknown[]) => call[2])).toEqual(["anime", "thing"]);
  });

  it("cuts out a picture of the user without ComfyUI", async () => {
    allowTool(directory, "rembg", true);
    wish({ mug: { from: "source.png", cutout: "thing" } });
    const said: string[] = [];
    await makeArt(directory, { ...quiet, log: (line) => said.push(line), cut: (input, output) => { copyFileSync(input, output); return Promise.resolve(); } });
    expect(said.join("\n")).toContain("almost nothing was cut away");
    expect(sent).toEqual([]);
  });

  it("says why a picture was not made, and leaves no half file", async () => {
    allowTool(directory, "comfyui", true);
    wish({ valley: { prompt: "a valley", shape: "reel" } });
    mode = "refuse";
    await expect(makeArt(directory, quiet)).rejects.toThrow("UNETLoader: Value not in list unet_name");
    mode = "break";
    await expect(makeArt(directory, quiet)).rejects.toThrow("KSampler: out of memory");
    expect(readdirSync(path.join(directory, "art"))).toEqual([]);
    expect(existsSync(path.join(directory, "public/art/valley.png"))).toBe(false);
  });

  it("says so when nothing answers", async () => {
    expect(await findComfy(fetch, "http://127.0.0.1:9")).toContain("does not answer");
  });
});
