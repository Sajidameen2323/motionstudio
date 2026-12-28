import { setTimeout as sleep } from "node:timers/promises";
import { UserError } from "./paths.ts";

/** A workflow as ComfyUI saves it with "Export (API)": nodes by number. */
export type Workflow = Record<string, { class_type: string; inputs: Record<string, unknown> }>;
export interface PictureOrder { prompt: string; avoid: string; width: number; height: number; seed: number }
export type Shape = "landscape" | "reel" | "square";

/** 8188 is a normal installation, 8000 the desktop app. */
const USUAL = ["http://127.0.0.1:8188", "http://127.0.0.1:8000"];
const PATIENCE_MS = 30 * 60_000;

/** Width and height in steps of 16, which every model accepts, a little over the size of the video where the model can. */
const LARGE: Record<Shape, [number, number]> = { landscape: [1920, 1088], reel: [1088, 1920], square: [1440, 1440] };
const SMALL: Record<Shape, [number, number]> = { landscape: [1344, 768], reel: [768, 1344], square: [1024, 1024] };

const sampler = (order: PictureOrder, settings: { steps: number; cfg: number; sampler: string; scheduler: string }, from: { model: string; negative: string }) => ({
  class_type: "KSampler",
  inputs: {
    seed: order.seed, steps: settings.steps, cfg: settings.cfg, sampler_name: settings.sampler, scheduler: settings.scheduler, denoise: 1,
    model: [from.model, 0], positive: ["positive", 0], negative: [from.negative, 0], latent_image: ["size", 0],
  },
});
/** A preview goes to ComfyUI's temporary folder, so the user's output folder stays theirs. */
const picture = (vae: [string, number]): Workflow => ({
  decode: { class_type: "VAEDecode", inputs: { samples: ["sampler", 0], vae } },
  picture: { class_type: "PreviewImage", inputs: { images: ["decode", 0] } },
});

const zImage = (files: { model: string; clip: string; vae: string }) => (order: PictureOrder): Workflow => ({
  model: { class_type: "UNETLoader", inputs: { unet_name: files.model, weight_dtype: "default" } },
  clip: { class_type: "CLIPLoader", inputs: { clip_name: files.clip, type: "lumina2", device: "default" } },
  vae: { class_type: "VAELoader", inputs: { vae_name: files.vae } },
  shifted: { class_type: "ModelSamplingAuraFlow", inputs: { model: ["model", 0], shift: 3 } },
  positive: { class_type: "CLIPTextEncode", inputs: { clip: ["clip", 0], text: order.prompt } },
  nothing: { class_type: "ConditioningZeroOut", inputs: { conditioning: ["positive", 0] } },
  size: { class_type: "EmptySD3LatentImage", inputs: { width: order.width, height: order.height, batch_size: 1 } },
  sampler: sampler(order, { steps: 8, cfg: 1, sampler: "res_multistep", scheduler: "simple" }, { model: "shifted", negative: "nothing" }),
  ...picture(["vae", 0]),
});

/** One file with everything in it. Schnell is made for four steps and has no use for what to avoid. */
const checkpoint = (file: string) => (order: PictureOrder): Workflow => {
  const quick = /schnell/i.test(file);
  return {
    model: { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: file } },
    positive: { class_type: "CLIPTextEncode", inputs: { clip: ["model", 1], text: order.prompt } },
    negative: { class_type: "CLIPTextEncode", inputs: { clip: ["model", 1], text: quick ? "" : order.avoid } },
    size: { class_type: quick ? "EmptySD3LatentImage" : "EmptyLatentImage", inputs: { width: order.width, height: order.height, batch_size: 1 } },
    sampler: sampler(order, quick ? { steps: 4, cfg: 1, sampler: "euler", scheduler: "simple" } : { steps: 28, cfg: 6, sampler: "dpmpp_2m", scheduler: "karras" }, { model: "model", negative: "negative" }),
    ...picture(["model", 2]),
  };
};

/** A way to make pictures with what this ComfyUI has. */
export interface Recipe { name: string; sizes: Record<Shape, [number, number]>; build: (order: PictureOrder) => Workflow; note?: string }
export interface Files { checkpoints: string[]; diffusion: string[]; encoders: string[]; vae: string[] }

/** Models that are known to be free for commercial use come first and are the only ones taken without being named. */
export const recipeFor = (files: Files, wanted?: string): Recipe | undefined => {
  if (wanted !== undefined) {
    const found = files.checkpoints.find((file) => file === wanted) ?? files.checkpoints.find((file) => file.toLowerCase().includes(wanted.toLowerCase()));
    if (found) return { name: found, sizes: /schnell/i.test(found) ? LARGE : SMALL, build: checkpoint(found), note: "Read the licence of this model before the video earns money." };
    if (!/z.?image/i.test(wanted)) return undefined;
  }
  const model = files.diffusion.find((file) => /z.?image.?turbo/i.test(file));
  const clip = files.encoders.find((file) => /qwen.?3.?4b/i.test(file));
  const vae = files.vae.find((file) => /(^|[\\/])ae\.safetensors$/i.test(file));
  if (model && clip && vae) return { name: "Z-Image Turbo", sizes: LARGE, build: zImage({ model, clip, vae }) };
  if (wanted !== undefined) return undefined;
  const schnell = files.checkpoints.find((file) => /flux.*schnell/i.test(file));
  if (schnell) return { name: "FLUX.1 schnell", sizes: LARGE, build: checkpoint(schnell) };
  const xl = files.checkpoints.find((file) => /sd_xl_base_1/i.test(file));
  return xl ? { name: "Stable Diffusion XL", sizes: SMALL, build: checkpoint(xl) } : undefined;
};

/** Fills `{prompt}`, `{avoid}`, `{seed}`, `{width}` and `{height}` into a workflow of the user. */
export const fillWorkflow = (workflow: unknown, order: PictureOrder): Workflow => {
  const nodes = typeof workflow === "object" && workflow !== null && !Array.isArray(workflow) ? Object.values(workflow) : [];
  if (nodes.length === 0 || !nodes.every((node: unknown) => typeof node === "object" && node !== null && "class_type" in node)) {
    throw new UserError('The workflow is not in the form ComfyUI\'s programs read. In ComfyUI choose File, then "Export (API)".');
  }
  if (!JSON.stringify(workflow).includes("{prompt}")) throw new UserError("The workflow has no {prompt}. Write it in place of the description, and {seed}, {width} and {height} where those numbers are.");
  const fill = (value: unknown): unknown => {
    if (typeof value === "string") {
      const whole = /^\{(seed|width|height)\}$/.exec(value)?.[1] as "seed" | "width" | "height" | undefined;
      // A function, because "$&" in a description would mean something to replace.
      return whole ? order[whole] : value.replaceAll(/\{(prompt|avoid)\}/g, (_, name: "prompt" | "avoid") => order[name]);
    }
    if (Array.isArray(value)) return value.map(fill);
    if (typeof value === "object" && value !== null) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, fill(entry)]));
    return value;
  };
  return fill(workflow) as Workflow;
};

interface Answer { error?: { message?: string; details?: string }; node_errors?: Record<string, { class_type?: string; errors?: { message?: string; details?: string }[] }> }
/** ComfyUI answers a workflow it cannot run with one list for each node. */
const refusal = ({ error, node_errors: nodes = {} }: Answer): string =>
  Object.values(nodes).flatMap(({ class_type: kind = "node", errors = [] }) => errors.map(({ message = "", details = "" }) => `${kind}: ${message} ${details}`.trim())).join("; ").slice(0, 600) ||
  [error?.message, error?.details].filter(Boolean).join(" ") || "no reason given";

interface History {
  outputs?: Record<string, { images?: { filename: string; subfolder?: string; type?: string }[] }>;
  status?: { status_str?: string; messages?: [string, { node_type?: string; exception_message?: string }][] } | null;
}

export interface Comfy {
  url: string;
  about: string;
  files: Files;
  make: (workflow: Workflow) => Promise<Buffer>;
  /** Gives the memory of the graphics card back, which the render needs. */
  release: () => Promise<void>;
}

/** The ComfyUI that is running, or why there is none. It is never started from here. */
export const findComfy = async (request: typeof fetch = fetch, chosen = process.env.COMFYUI_URL, pause = 1000): Promise<Comfy | string> => {
  const get = async (address: string, wait = 60_000) => {
    const response = await request(address, { signal: AbortSignal.timeout(wait) });
    if (!response.ok) throw new UserError(`ComfyUI answered ${response.status} for ${new URL(address).pathname}.`);
    return response;
  };
  for (const url of (chosen?.trim() ? [chosen.trim()] : USUAL).map((address) => address.replace(/\/+$/, ""))) {
    let stats: { system?: { comfyui_version?: string }; devices?: { name?: string }[] };
    try {
      stats = await (await get(`${url}/system_stats`, 3000)).json() as typeof stats;
    } catch {
      continue;
    }
    // Another program can be at the same address.
    if (!stats.system) continue;
    const list = async (folder: string) => {
      const response = await request(`${url}/models/${folder}`, { signal: AbortSignal.timeout(60_000) });
      return response.ok ? await response.json() as string[] : [];
    };
    const [checkpoints, diffusion, encoders, vae] = await Promise.all([list("checkpoints"), list("diffusion_models"), list("text_encoders"), list("vae")]);
    return {
      url,
      about: `ComfyUI ${stats.system.comfyui_version ?? ""} at ${url}${stats.devices?.[0]?.name ? `, ${stats.devices[0].name}` : ""}`,
      files: { checkpoints, diffusion, encoders, vae },
      release: async () => {
        await request(`${url}/free`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ unload_models: true, free_memory: true }) }).catch(() => undefined);
      },
      make: async (workflow) => {
        const sent = await request(`${url}/prompt`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: workflow }), signal: AbortSignal.timeout(60_000),
        });
        const text = await sent.text();
        let answer: Answer & { prompt_id?: string } = {};
        try {
          answer = JSON.parse(text) as typeof answer;
        } catch { /* Told below. */ }
        if (!sent.ok || !answer.prompt_id) throw new UserError(`ComfyUI refused the picture: ${refusal(answer)}`);
        const { prompt_id: id } = answer;
        const until = Date.now() + PATIENCE_MS;
        while (Date.now() < until) {
          const entry = (await (await get(`${url}/history/${id}`)).json() as Record<string, History>)[id];
          if (entry) {
            const fault = entry.status?.messages?.find(([kind]) => kind === "execution_error")?.[1];
            if (entry.status?.status_str === "error") throw new UserError(`ComfyUI could not finish the picture. ${fault?.node_type ?? ""}: ${fault?.exception_message?.trim() ?? "see its window"}`);
            const images = Object.values(entry.outputs ?? {}).flatMap(({ images = [] }) => images);
            // A workflow can show steps on the way. What it saves is meant.
            const image = images.find(({ type }) => type === "output") ?? images.at(-1);
            if (!image) throw new UserError("The workflow ended without a picture. It needs a node that saves or previews one.");
            const query = new URLSearchParams({ filename: image.filename, subfolder: image.subfolder ?? "", type: image.type ?? "output" });
            return Buffer.from(await (await get(`${url}/view?${query.toString()}`)).arrayBuffer());
          }
          await sleep(pause);
        }
        throw new UserError("ComfyUI did not finish a picture within 30 minutes. Look at its window.");
      },
    };
  }
  return chosen?.trim()
    ? `ComfyUI does not answer at ${chosen.trim()}. Start it, or correct COMFYUI_URL.`
    : "ComfyUI is not running. If it is installed, start it. If not: it is optional, and free at comfy.org. COMFYUI_URL sets another address.";
};
