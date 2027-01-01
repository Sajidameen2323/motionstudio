import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import type { Finding } from "./analyse.ts";
import { isApart, reportDone, runApart } from "./apart.ts";
import { artService, makeArt } from "./art.ts";
import { balanceFindings, type Closest } from "./balance.ts";
import { checkBlenderFiles, findBlender, runBlender } from "./blender.ts";
import { createProject } from "./create.ts";
import { inspectVideo, type RenderRecord } from "./inspect.ts";
import { updateManifest } from "./manifest.ts";
import { stillSheet } from "./media.ts";
import { findMediapipe, motionFindings, readMotion, setupMotion } from "./motion.ts";
import { callerFolder, deliver } from "./deliver.ts";
import { GALLERY, ID, OUT, projectDir, ROOT, UserError, WORKSPACE } from "./paths.ts";
import { approvePack, describePack, describePacks, findPack, newPack, packFindings, packLine, packReminder, packVoices, setPackVoice, updatePack, usePack } from "./packs.ts";
import { ASK_ABOVE, spokenTime, toldSeconds, type ToldTimes } from "./estimate.ts";
import { resolveRange, type Range } from "./plan.ts";
import { withProject, WORTH_COMPARING } from "./renderer.ts";
import { describeSquash, planSquash, squash } from "./squash.ts";
import { allowTool, DEFAULT_QUALITY, deliveryFindings, describeOptions, DESTINATIONS, QUALITIES, qualityOf, readSettings, requireTool, type Tool } from "./settings.ts";
import { makeSheet } from "./sheet.ts";
import { LIBRARY, makeSounds, prepareLibrary, soundService } from "./sound.ts";
import { checkProjectFiles } from "./validate.ts";
import { chooseProvider } from "./voice/providers.ts";
import { accountVoices, audition } from "./voice/audition.ts";
import { checkVoiceFiles, makeVoice } from "./voice/voice.ts";

const HELP = `MotionStudio
  ms options                         what the user can choose: where it will be watched, and the quality
  ms create <project> [--for youtube|youtube-shorts|instagram-reels|tiktok|feed-post|presentation]
                                     --quality 720p|1080p|4k  what render makes. Default 1080p
                                     --style <name>  --format landscape|reel|square  instead of --for
                                     --preset comedy|educational|science|documentary|storytelling|lore|motion-graphics
                                     --pack <name>  with the characters, style and voices of a pack. name@2 for version 2
  ms pack                            list the packs: characters, style, moves and voices that videos share
  ms pack <name>                     show one: what it is about, who is in it, its changes and its sheet
  ms pack <name> new                 start one. --title "Its Name"  --style <name> to start from
  ms pack <name> sheet               pictures and a film of everybody and every move in it, to look at. Draws only what has changed
  ms pack <name> voice               the ElevenLabs voices set in it
  ms pack <name> voice <who> <id>    give a character, or narrator, an ElevenLabs voice id. "none" takes it back
  ms pack <name> save                the user has seen the sheet and agreed. Changes now need a new version
  ms pack <name> update --note "..."  a new version to change. Videos keep the one they have
  ms pack <name> squash              keep only the newest version. Finished videos are not touched. --yes puts the others aside, in packs/.squashed
  ms pack <name> use <project>       give a video the newest version, or name@2
  ms validate <project>              check storyboard, assets and engine version
  ms voice <project> [--check]       make narration audio, or only show what is missing
                                     ElevenLabs if ELEVENLABS_API_KEY is set, otherwise Kokoro
                                     --provider kokoro|elevenlabs overrides the choice
  ms audition <project> --voices a,b  the longest line in several free voices, to choose by ear
  ms voices                          list the voices of the ElevenLabs account, for free
  ms sound                           say whether ElevenLabs can make music and effects, and the credits left
  ms sound <project> [--check]       make what the project's sounds.json asks for, or only show what is missing
  ms sound --library [--check]       the user's own set of natural sounds, for all videos: list it, or make it
  ms preview <project>               half-size render plus inspection
  ms estimate <project>              how long render will take on this computer, and what would make it faster
  ms render <project>                says how long it will take, and renders at once if that is under a minute
  ms render <project> --yes          the user knows the time and agreed: render in the project's quality plus inspection
                                     --quality for another one
  ms still <project> --at <seconds>  full-size frames. Several at once, with a sheet of all: --at 2,4.5,9
                                     --name before  keeps them in a folder of that name, to compare later
  ms inspect <project | file.mp4>    analyse an existing render again
  ms art                             say whether ComfyUI (paints), rembg (cuts out) and Inkscape (makes shapes) are there
  ms art <project> --allow [tool]    the user agreed to comfyui, rembg or inkscape for this video, or to all. --deny if not
  ms art <project> [--check]         make what the project's art.json asks for, or only show what is missing
  ms motion                          say whether clips of real people can be read. --setup gets what it needs, once
  ms motion <project> <clip> --name kick
                                     read how a person moves in a clip, for any character. --from 1.2 --to 2.5  the seconds of it
                                     --who 2  which person, from the left  --facing left|right|front  --swap  exchange left and right
                                     --climb  for rocks, stairs and walls: keeps how far up or down every step goes
                                     --seated  for somebody behind a table or a desk, whose legs are not seen
                                     --marks arm.json  places of an arm that the reader cannot see, marked by eye
  ms blender                         say whether Blender is installed, and which version
  ms blender <project> --allow       the user agreed to Blender for this video. --deny if they did not
  ms blender <project> <script>      run blender/<script>.py of the project: models and rendered shots
                                     --at 0,1.5 only shows frames.  --draft is fast, small and rough
  ms cast [character...]             sculpt the characters of cast/ in Blender: cast/models/<id>.glb
  ms studio <project>                open the interactive preview
  ms gallery [preview]               render engine previews
  ms manifest [--check]              rebuild the engine catalogue

  Projects, renders and downloaded models are in ${WORKSPACE}
  Set MOTIONSTUDIO_WORKSPACE to use another folder
  A finished video goes to <name>/ in the folder you call from, if that is not one of these

  preview and render: --scene <id>  or  --from <seconds> --to <seconds>
                      --scale <0.1-2> --concurrency <n>
                      --piece <seconds>  render in pieces of this length. Automatic above 45 seconds.
                                         Run an interrupted render again: finished pieces are kept`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    format: { type: "string" },
    for: { type: "string" },
    quality: { type: "string" },
    allow: { type: "boolean", default: false },
    deny: { type: "boolean", default: false },
    style: { type: "string" },
    preset: { type: "string" },
    pack: { type: "string" },
    title: { type: "string" },
    note: { type: "string" },
    scene: { type: "string" },
    from: { type: "string" },
    to: { type: "string" },
    at: { type: "string" },
    name: { type: "string" },
    scale: { type: "string" },
    concurrency: { type: "string" },
    piece: { type: "string" },
    provider: { type: "string" },
    voices: { type: "string" },
    check: { type: "boolean", default: false },
    yes: { type: "boolean", default: false },
    library: { type: "boolean", default: false },
    draft: { type: "boolean", default: false },
    who: { type: "string" },
    facing: { type: "string" },
    swap: { type: "boolean", default: false },
    climb: { type: "boolean", default: false },
    seated: { type: "boolean", default: false },
    marks: { type: "string" },
    setup: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

const parse = (name: string, raw: string): number => {
  const value = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(value) || value < 0) {
    throw new UserError(`--${name} must be zero or more, got "${raw}".`);
  }
  return value;
};

const number = (name: "from" | "to" | "scale" | "concurrency" | "piece"): number | undefined => {
  const raw = values[name];
  return raw === undefined ? undefined : parse(name, raw);
};

const show = (file: string) => path.relative(process.cwd(), file).startsWith("..") ? file : path.relative(process.cwd(), file).replaceAll("\\", "/");

/** Prints findings and fails the command if any is an error. */
const report = (findings: Finding[]): number => {
  for (const { level, message } of findings) {
    console.log(`  ${level === "error" ? "ERROR  " : "WARNING"} ${message}`);
  }
  if (findings.some(({ level }) => level === "error")) process.exitCode = 1;
  return findings.length;
};

const planFindings = (plan: VideoPlan): Finding[] =>
  plan.warnings.map((message) => ({ level: "warning", message }));

/** The closest music and background, so that the numbers can be read and not only the warnings. */
const showBalance = (balance: readonly Closest[]) => {
  if (balance.length === 0) return;
  const parts = [...balance].sort((a, b) => a.below - b.below).map(({ name, below, usual }) => `${name} ${below.toFixed(0)}${usual === undefined ? "" : ` (usually ${usual.toFixed(0)} on a phone)`}`);
  console.log(`  Below the voice at their closest, in dB: ${parts.join(", ")}`);
};

const recordFile = (video: string) => `${video}.json`;

const inspect = async (file: string, record?: RenderRecord) => {
  const result = await inspectVideo(file, record);
  const { width, height, fps, frames } = result.info;
  console.log(
    `Inspected ${show(file)}: ${width}x${height}, ${fps} fps, ${(frames / fps).toFixed(2)}s`,
  );
  if (result.loudness) {
    const { integrated, peak } = result.loudness;
    console.log(`  Sound: ${integrated.toFixed(1)} LUFS, peak ${peak.toFixed(1)} dB`);
  }
  showBalance(record?.balance ?? []);
  const effects = (record?.effects ?? []).filter(({ above }) => above !== null);
  if (effects.length > 0) console.log(`  Effects against the voice at their loudest, in dB: ${effects.map(({ name, at, above }) => `${name} at ${at.toFixed(1)}s ${(above ?? 0) > 0 ? "+" : ""}${(above ?? 0).toFixed(0)}`).join(", ")}`);
  if (report(result.findings) === 0) console.log("  No faults detected.");
  for (const sheet of result.sheets) console.log(`  Look at: ${show(sheet)}`);
  if (result.poses.length > 0) console.log("  Every pose, large. Look at each hand and elbow, and at what they touch, before anybody sees the video:");
  for (const sheet of result.poses) console.log(`    ${show(sheet)}`);
  if (result.moves.length > 0) console.log("  The fastest movements, frame after frame. The arm has to flow from one to the next, with no jump and no broken elbow:");
  for (const sheet of result.moves) console.log(`    ${show(sheet)}`);
};

const qualityFor = (directory: string) => qualityOf(values.quality ?? readSettings(directory).quality ?? DEFAULT_QUALITY);

/** The part of the usual time that a faster way may take to be offered. */
const WORTH_IT = 0.8;

/** Not a failure, but no video either, so a script must not go on as if there was one. */
const WAITS_FOR_USER = 2;

const timesFile = (name: string) => path.join(OUT, name, "render-time.json");
const readTimes = (name: string): ToldTimes | null => {
  try {
    return JSON.parse(readFileSync(timesFile(name), "utf8")) as ToldTimes;
  } catch {
    return null; // Not measured yet, or an unfinished file: measure again.
  }
};

type Project = Parameters<Parameters<typeof withProject>[1]>[0];

/** Measures, says how long it takes and what would be faster, and remembers what was said. Returns the seconds of the usual way. */
const sayTimes = async (project: Project, name: string, directory: string, range: Range, { scale, concurrency }: { scale: number; concurrency: number | undefined }): Promise<number> => {
  const plan = project.planOf(name);
  const quality = qualityFor(directory);
  const cheaper = number("scale") !== undefined ? undefined : quality === "4k" ? "1080p" : quality === "1080p" ? "720p" : undefined;
  const frames = range.to - range.from;
  console.log(`Measuring short samples of ${name}: ${quality}, ${frames} frames, ${(frames / plan.fps).toFixed(1)}s`);
  const settings = [{ scale, crf: QUALITIES[quality].crf }, ...(cheaper ? [QUALITIES[cheaper]] : [])];
  const estimates = await project.estimate(name, { range, settings, ...(concurrency === undefined ? {} : { concurrency }) });
  const [usual, ...others] = estimates;
  if (!usual) return 0;
  mkdirSync(path.join(OUT, name), { recursive: true });
  writeFileSync(timesFile(name), JSON.stringify({ at: Date.now(), ...range, ways: estimates.map(({ setting, ...way }) => ({ scale: settings[setting]?.scale ?? scale, ...way })) } satisfies ToldTimes));

  const asked = usual.seconds > ASK_ABOVE ? "--yes" : "";
  const part = [values.scene && `--scene ${values.scene}`, values.from && `--from ${values.from}`, values.to && `--to ${values.to}`, values.scale && `--scale ${values.scale}`, values.piece && `--piece ${values.piece}`].filter(Boolean).join(" ");
  const line = (label: string, seconds: number, options: string) =>
    console.log(`  ${label.padEnd(24)} ${spokenTime(seconds).padEnd(26)} render ${[name, part, values.quality && !options.includes("--quality") ? `--quality ${quality}` : "", options, asked].filter(Boolean).join(" ")}`);
  line(`${concurrency === undefined ? "Normal" : "As asked"}, ${usual.concurrency} tabs`, usual.seconds, concurrency === undefined ? "" : `--concurrency ${usual.concurrency}`);
  if (others.length === 0) {
    if (usual.seconds < WORTH_COMPARING) console.log("  Short enough: a faster way would save next to nothing.");
    return usual.seconds;
  }
  // Less than a fifth is within the error of a sample, and not worth a slow computer.
  const faster = others.filter(({ setting, seconds }) => setting === 0 && seconds < usual.seconds * WORTH_IT).toSorted((a, b) => a.seconds - b.seconds)[0];
  if (faster) line(`More power, ${faster.concurrency} tabs`, faster.seconds, `--concurrency ${faster.concurrency}`);
  else if (concurrency === undefined) console.log("  More tabs would save little or nothing on this computer as it is now.");
  const smaller = others.find(({ setting, seconds }) => setting === 1 && seconds < usual.seconds * WORTH_IT);
  if (smaller && cheaper) line(`Lower quality, ${cheaper}`, smaller.seconds, `--quality ${cheaper}`);
  if (faster) console.log("  More power uses more processor and memory: other programs become slow meanwhile.");
  console.log("  Without the time for looking at the result and fixing it.");
  return usual.seconds;
};

/** What a final render is made with, apart from its range. */
const wayOf = (directory: string) => {
  const scale = number("scale") ?? QUALITIES[qualityFor(directory)].scale;
  if (scale < 0.1 || scale > 2) throw new UserError("--scale must be between 0.1 and 2.");
  const concurrency = number("concurrency");
  return { scale, concurrency: concurrency === undefined ? undefined : Math.max(1, Math.floor(concurrency)) };
};

const estimateCommand = async (id: string | undefined) => {
  const directory = projectDir(id);
  const name = path.basename(directory);
  report(checkProjectFiles(directory));
  if (process.exitCode) throw new UserError("Fix these errors first.");
  await withProject(directory, async (project) => {
    const range = resolveRange(project.planOf(name), { scene: values.scene, from: number("from"), to: number("to") });
    await sayTimes(project, name, directory, range, wayOf(directory));
  });
};

/**
 * A final render never starts before its time was said. A short one says it and starts. A longer one stops here once,
 * so that the user can choose, and starts with --yes. Returns the promised seconds, or null if it has to wait for the user.
 */
const agreedTime = async (project: Project, name: string, directory: string, range: Range): Promise<number | null> => {
  const way = wayOf(directory);
  const told = toldSeconds(readTimes(name), { range, ...way });
  const seconds = told ?? await sayTimes(project, name, directory, range, way);
  if (told !== null) console.log(`Takes ${spokenTime(told)}, as measured before.`);
  if (seconds <= ASK_ABOVE || (values.yes && told !== null)) return seconds;
  console.log(`Nothing is rendered yet. Tell the user this time and the faster ways above, and ask which one they want. Then run that line with --yes.`);
  return null;
};

const renderCommand = async (id: string | undefined, kind: "preview" | "final") => {
  const directory = projectDir(id);
  const name = path.basename(directory);
  report([...checkProjectFiles(directory), ...packFindings(directory)]);
  if (process.exitCode) throw new UserError("Fix these errors before rendering.");

  const { scale: full, crf } = QUALITIES[qualityFor(directory)];
  const scale = number("scale") ?? (kind === "preview" ? 0.5 : full);
  if (scale < 0.1 || scale > 2) throw new UserError("--scale must be between 0.1 and 2.");
  const concurrency = number("concurrency");
  const piece = number("piece");
  if (piece !== undefined && piece < 1) throw new UserError("--piece must be at least 1 second.");
  const request = { scene: values.scene, from: number("from"), to: number("to") };

  const made = await withProject(directory, async (project) => {
    const plan = project.planOf(name);
    report([...planFindings(plan), ...deliveryFindings(plan, readSettings(directory)), ...checkVoiceFiles(plan, directory), ...checkBlenderFiles(plan, directory)]);
    if (process.exitCode) throw new UserError("Fix these errors before rendering.");
    const range = resolveRange(plan, request);
    const promised = kind === "final" ? await agreedTime(project, name, directory, range) : null;
    if (kind === "final" && promised === null) return null;
    const partial = range.from !== 0 || range.to !== plan.durationInFrames;
    const suffix = [
      kind === "preview" ? "preview" : "",
      values.scene ?? (partial ? `${range.from}-${range.to}` : ""),
    ].filter(Boolean);
    const output = path.join(OUT, name, `${[name, ...suffix].join("-")}.mp4`);
    console.log(`Rendering ${show(output)} (${range.to - range.from} frames)`);
    const stats = await project.render(name, {
      range,
      scale,
      output,
      crf: kind === "preview" ? 26 : crf,
      ...(piece === undefined ? {} : { pieceFrames: Math.round(piece * plan.fps) }),
      ...(concurrency === undefined ? {} : { concurrency: Math.max(1, Math.floor(concurrency)) }),
    });
    console.log(
      `  ${stats.seconds.toFixed(1)}s, ${stats.framesPerSecond.toFixed(1)} frames/s, ` +
        `concurrency ${stats.concurrency}, memory +${stats.memoryGb.toFixed(1)} GB`,
    );
    if (promised !== null && promised > ASK_ABOVE) console.log(`  Took ${(stats.seconds / 60).toFixed(1)} minutes. Expected: ${spokenTime(promised)}.`);
    const record: RenderRecord = { plan, range, scale, balance: stats.balance, effects: stats.effects, soundEnds: stats.soundEnds, staging: stats.staging, poses: stats.poses, moves: stats.moves };
    writeFileSync(recordFile(output), JSON.stringify(record, null, 2));
    return { output, record, whole: kind === "final" && !partial };
  });
  if (made === null) {
    process.exitCode = WAITS_FOR_USER;
    return;
  }
  await inspect(made.output, made.record);
  // The user looks for it where they called, not among the files of this tool.
  const folder = made.whole ? callerFolder() : null;
  if (folder !== null) console.log(`Finished video: ${deliver(made.output, name, folder)}`);
  const reminder = made.whole ? packReminder(projectDir(name)) : null;
  if (reminder !== null) console.log(reminder);
};

const packCommand = async (name: string | undefined, action: string | undefined) => {
  if (name === undefined) {
    const lines = describePacks();
    console.log(lines.length > 0 ? lines.join("\n") : "No packs yet. Make one: pack <name> new.");
    return;
  }
  if (action === "new") {
    const { directory } = newPack(name, { title: values.title, style: values.style });
    console.log(`Created ${show(directory)}`);
    return;
  }
  if (action === "update") {
    const { directory, version } = updatePack(name, values.note);
    console.log(`Version ${version} to change: ${show(directory)}`);
    return;
  }
  if (action === "squash") {
    const plan = planSquash(name);
    const asked = plan.remove.length > 0 || plan.move.length > 0;
    console.log([`Versions of ${plan.id}:`, ...describeSquash(plan)].join("\n"));
    if (asked && !values.yes) console.log(`Nothing is changed yet. If the user agrees: pack ${plan.id} squash --yes`);
    if (!asked || !values.yes) return;
    const aside = squash(plan);
    if (plan.remove.length > 0) console.log(`Put aside in ${show(aside)}. To render a finished video again as it was, move its version back to packs/${plan.id}/. Delete that folder to free the space.`);
    if (plan.move.length > 0) console.log(`Look at stills of the videos that moved before you go on with them. Their files as they were: ${show(path.join(aside, "videos"))}`);
    return;
  }
  const pack = findPack(name);
  const called = `${pack.id}@${pack.version}`;
  if (action === undefined) {
    console.log(describePack(pack).join("\n"));
  } else if (action === "save" || action === "approve") {
    approvePack(pack);
    console.log(`${called} is saved. New videos use it. To change it: pack ${pack.id} update --note "what changes"`);
  } else if (action === "voice") {
    const [who, voice] = positionals.slice(3);
    if (who !== undefined) setPackVoice(pack, who, voice);
    const set = Object.entries(packVoices(pack)).flatMap(([speaker, { elevenlabs }]) => (elevenlabs ? [`  ${speaker}  ${elevenlabs}`] : []));
    console.log(`ElevenLabs voices set in ${called}:\n${set.length > 0 ? set.join("\n") : "  none, so the voices of the designs count"}`);
    if (set.length > 0 && !process.env.ELEVENLABS_API_KEY?.trim()) console.log("  ELEVENLABS_API_KEY is not set, so for now the free voices speak.");
  } else if (action === "use") {
    const directory = projectDir(positionals[3]);
    const before = usePack(pack, directory);
    console.log(`${path.basename(directory)} now uses ${called}${before ? ` instead of ${before}` : ""}. ${before ? "Look at stills of it again before you render." : `Add ...pack.video to defineVideo in video.ts, and import { pack } from "./pack".`}`);
    report(packFindings(directory));
  } else if (action === "sheet") {
    const { drawn, reused, film } = await makeSheet(pack);
    for (const file of drawn) console.log(`  Look at: ${show(file)}`);
    if (drawn.length === 0) console.log(`  Nothing looks different from the last sheet. All pictures: ${show(path.dirname(film))}`);
    else if (reused > 0) console.log(`  ${reused} other parts look as they did before. All pictures: ${show(path.dirname(film))}`);
    console.log(`  Film for the user: ${show(film)}`);
  } else throw new UserError(`Unknown "${action}". Use: pack <name> new | sheet | voice | save | update | squash | use <project>.`);
};

const commands: Record<string, (target: string | undefined, detail: string | undefined) => Promise<void> | void> = {
  options: () => console.log(describeOptions()),
  create: (id) => {
    const directory = createProject({ id, format: values.format, destination: values.for, quality: values.quality, style: values.style, preset: values.preset, pack: values.pack });
    console.log(`Created ${show(directory)}`);
    const line = packLine(directory);
    if (line) console.log(`  ${line}`);
    report(packFindings(directory));
  },
  pack: packCommand,
  validate: async (id) => {
    const directory = projectDir(id);
    const name = path.basename(directory);
    await withProject(directory, async (project) => {
      const plan = project.planOf(name);
      const seconds = (frames: number) => `${(frames / plan.fps).toFixed(2)}s`;
      console.log(
        `${name}: ${plan.width}x${plan.height}, ${plan.fps} fps, ${seconds(plan.durationInFrames)}, style ${plan.style}`,
      );
      const settings = readSettings(directory);
      console.log(`  For ${settings.destination ? DESTINATIONS[settings.destination].label : "no chosen destination"}, rendered at ${settings.quality ?? DEFAULT_QUALITY}`);
      for (const { id: scene, from, durationInFrames, transitionOut: out } of plan.scenes) {
        const next = out ? ` -> ${out.type} ${seconds(out.durationInFrames)}` : "";
        console.log(`  ${seconds(from).padStart(7)}  ${scene} (${seconds(durationInFrames)})${next}`);
      }
      const packed = packLine(directory);
      if (packed) console.log(`  ${packed}`);
      const files = [...checkProjectFiles(directory), ...packFindings(directory), ...planFindings(plan), ...deliveryFindings(plan, settings), ...checkVoiceFiles(plan, directory), ...checkBlenderFiles(plan, directory)];
      const balance = files.some(({ level }) => level === "error") ? [] : await project.musicBalance(name);
      const ends = balance.length === 0 ? [] : (await project.musicEnds(name)).findings;
      showBalance(balance);
      if (report([...files, ...balanceFindings(balance), ...ends]) === 0) {
        console.log("  Valid.");
      }
    });
  },
  voice: async (id) => {
    const directory = projectDir(id);
    const provider = chooseProvider(values.provider);
    const plan = await withProject(directory, async (project) => project.planOf(path.basename(directory)));
    console.log(`Voice: ${provider.name}`);
    const { made, reused, missing, paidCharacters } = await makeVoice(plan, directory, provider, { check: values.check });
    if (values.check) {
      const cost = paidCharacters > 0 ? ` (${paidCharacters} paid characters)` : "";
      console.log(`  ${missing} to make${cost}, ${reused} ready.`);
      return;
    }
    console.log(`  ${made} made, ${reused} reused. Wrote ${show(path.join(directory, "voice.json"))}`);
    if (!/voice\.json/.test(readFileSync(path.join(directory, "video.ts"), "utf8"))) {
      console.log('  Add to video.ts: import voice from "./voice.json"; then `voice` in defineVideo.');
    }
  },
  audition: async (id) => {
    const directory = projectDir(id);
    const name = path.basename(directory);
    const plan = await withProject(directory, async (project) => project.planOf(name));
    const voices = (values.voices ?? "").split(",").map((voice) => voice.trim()).filter(Boolean);
    const { text, candidates } = await audition(plan, path.join(OUT, name, "audition"), chooseProvider("kokoro"), voices);
    console.log(`  "${text}"`);
    for (const { voice, file, seconds, wordsPerMinute, pitch } of candidates) {
      console.log(`  ${voice.padEnd(12)} ${seconds.toFixed(1)}s, ${wordsPerMinute.toFixed(0)} words a minute, ${pitch === null ? "no pitch found" : `${pitch.toFixed(0)} Hz`}  Listen to: ${show(file)}`);
    }
  },
  voices: async () => {
    for (const { id, name, about } of await accountVoices()) console.log(`  ${id}  ${name}: ${about || "nothing said about it"}`);
  },
  sound: async (id) => {
    if (values.library) {
      const folder = prepareLibrary();
      const { made, reused, missing } = await makeSounds(folder, { check: values.check });
      console.log(values.check ? `  ${missing} to make, ${reused} ready. In ${show(LIBRARY)}` : `  ${made} made, ${reused} reused.`);
      return;
    }
    if (id === undefined) {
      console.log((await soundService()).message);
      return;
    }
    const { made, reused, missing } = await makeSounds(projectDir(id), { check: values.check });
    console.log(values.check ? `  ${missing} to make, ${reused} ready.` : `  ${made} made, ${reused} reused.`);
  },
  estimate: estimateCommand,
  art: async (id, tool) => {
    if (id === undefined) {
      for (const line of await artService()) console.log(line);
      return;
    }
    const directory = projectDir(id);
    if (values.allow && values.deny) throw new UserError("Use either --allow or --deny, not both.");
    if (values.allow || values.deny) {
      const painters: Tool[] = ["comfyui", "rembg", "inkscape"];
      const tools = tool === undefined ? painters : painters.filter((name) => name === tool);
      if (tools.length === 0) throw new UserError(`Unknown tool "${tool}". Available: ${painters.join(", ")}.`);
      for (const name of tools) allowTool(directory, name, values.allow);
      console.log(`${tools.join(", ")}: ${values.allow ? "allowed" : "not wanted"} for ${path.basename(directory)}.`);
      return;
    }
    if (tool !== undefined) throw new UserError(`"${tool}" needs --allow or --deny.`);
    const { made, reused, missing, look } = await makeArt(directory, { check: values.check });
    console.log(values.check ? `  ${missing} to make, ${reused} ready.` : `  ${made} made, ${reused} reused.`);
    for (const file of look) console.log(`Look at: ${show(file)}`);
  },
  preview: (id) => renderCommand(id, "preview"),
  render: (id) => renderCommand(id, "final"),
  still: async (id) => {
    const directory = projectDir(id);
    const name = path.basename(directory);
    if (values.name !== undefined && !ID.test(values.name)) throw new UserError(`--name must be lower-case words with dashes, got "${values.name}".`);
    const folder = path.join(OUT, name, values.name ?? "");
    const times = (values.at ?? "0").split(",").map((part) => parse("at", part));
    await withProject(directory, async (project) => {
      const { fps, durationInFrames, width, height } = project.planOf(name);
      if (times.some((at) => Math.round(at * fps) >= durationInFrames)) {
        throw new UserError(`--at must be below ${(durationInFrames / fps).toFixed(2)} seconds.`);
      }
      const stills: { file: string; at: number }[] = [];
      for (const at of times) {
        const output = path.join(folder, `still-${at.toFixed(2)}s.png`);
        stills.push({ at, file: await project.still(name, Math.round(at * fps), output) });
        console.log(`${times.length > 1 ? "  Full size" : "Look at"}: ${show(output)}`);
      }
      if (stills.length > 1) console.log(`Look at: ${show(await stillSheet(stills, height > width, path.join(folder, "stills.png")))}`);
    });
  },
  inspect: async (target) => {
    if (!target) throw new UserError("Name a project or an .mp4 file.");
    const file = ID.test(target)
      ? path.join(OUT, target, `${target}.mp4`)
      : path.resolve(target);
    if (!existsSync(file)) throw new UserError(`${show(file)} does not exist. Render it first.`);
    const record = recordFile(file);
    await inspect(
      file,
      existsSync(record) ? (JSON.parse(readFileSync(record, "utf8")) as RenderRecord) : undefined,
    );
  },
  motion: async (id, clip) => {
    if (id === undefined) {
      console.log(values.setup ? await setupMotion() : findMediapipe() ? "Clips can be read, with MediaPipe on this computer." : "Reading clips of real people needs MediaPipe. It is optional and free, takes about 450 MB, and runs on this computer. After a yes of the user: motion --setup");
      return;
    }
    const directory = projectDir(id);
    if (clip === undefined || values.name === undefined) throw new UserError("Give a clip and a name: motion <project> <clip.mp4> --name kick");
    const { file, sheet, read } = readMotion(directory, { clip: path.resolve(callerFolder() ?? process.cwd(), clip), name: values.name, from: values.from === undefined ? 0 : parse("from", values.from), to: values.to === undefined ? undefined : parse("to", values.to), who: values.who === undefined ? undefined : parse("who", values.who), facing: values.facing, swap: values.swap, climb: values.climb, seated: values.seated, marks: values.marks === undefined ? undefined : path.resolve(callerFolder() ?? process.cwd(), values.marks) });
    console.log(`  Made ${show(file)}: ${read.seconds} seconds, ${read.way === 0 ? "seen from the front" : `turned to the ${read.way < 0 ? "left" : "right"}`}. The busier hand is the ${read.busy} one`);
    for (const finding of motionFindings(read)) console.log(`  WARNING ${finding}`);
    console.log(`Look at: ${show(sheet)}  (orange is left, blue is right)`);
  },
  blender: async (id, script) => {
    if (id === undefined) {
      const found = findBlender();
      console.log(found ? `Blender ${found.version}: ${found.file}` : "Blender was not found. It is optional, and free at blender.org. If it is installed elsewhere, set BLENDER to its program file.");
      return;
    }
    const directory = projectDir(id);
    if (values.allow && values.deny) throw new UserError("Use either --allow or --deny, not both.");
    if (values.allow || values.deny) {
      allowTool(directory, "blender", values.allow);
      console.log(`Blender is ${values.allow ? "allowed" : "not wanted"} for ${path.basename(directory)}.`);
      if (script === undefined) return;
    }
    requireTool(directory, "blender");
    const plan = await withProject(directory, async (project) => project.planOf(path.basename(directory)));
    const at = values.at === undefined ? [] : values.at.split(",").map((part) => parse("at", part));
    const { made, look } = await runBlender(plan, directory, { script, draft: values.draft, at });
    for (const file of made) console.log(`  Made ${show(file)}: asset("blender/${path.basename(file)}")${values.draft && file.endsWith(".webm") ? ", a draft" : ""}`);
    for (const file of look) console.log(`Look at: ${show(file)}`);
  },
  cast: async () => {
    // Loaded here, because nothing else needs its tools.
    const { makeCast } = await import("./cast.ts");
    await makeCast(positionals.slice(1));
  },
  studio: (id) => {
    const directory = projectDir(id);
    const { status } = spawnSync(
      process.execPath,
      [
        path.join(ROOT, "node_modules/@remotion/cli/remotion-cli.js"),
        "studio",
        path.join(directory, "index.ts"),
        `--public-dir=${path.join(directory, "public")}`,
      ],
      { cwd: ROOT, stdio: "inherit" },
    );
    process.exitCode = status ?? 1;
  },
  gallery: async (only) => {
    await withProject(GALLERY, async (project) => {
      for (const id of only ? [only] : project.ids) {
        const { durationInFrames } = project.planOf(id);
        const output = path.join(OUT, "gallery", `${id}.png`);
        await project.still(id, Math.floor(durationInFrames * 0.45), output, 0.5);
        console.log(`  Look at: ${show(output)}`);
      }
    });
  },
  manifest: () => {
    const count = updateManifest(values.check);
    console.log(`Manifest ${values.check ? "is current" : "written"}: ${count} entries.`);
  },
};

const [command, target, detail] = positionals;
const run =
  command !== undefined && Object.hasOwn(commands, command) ? commands[command] : undefined;
if (values.help || !run) {
  console.log(HELP);
  if (!values.help) process.exitCode = 1;
} else if (process.platform === "win32" && (command === "voice" || command === "audition") && !isApart()) {
  process.exitCode = await runApart(import.meta.filename, process.argv.slice(2));
} else {
  try {
    await run(target, detail);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Engine errors surface through the browser with a long internal stack; the message is enough.
    const expected = error instanceof UserError || message.includes("[MotionStudio]");
    console.error(expected ? `ERROR ${message.split("\n    at ")[0]}` : error);
    process.exitCode = 1;
  }
  if (isApart()) await reportDone();
}
