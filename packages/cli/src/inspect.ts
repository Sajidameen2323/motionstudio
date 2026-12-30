import { writeFileSync } from "node:fs";
import path from "node:path";
import type { VideoPlan } from "../../engine/src/timeline/plan.ts";
import { analyseFrames, type Finding } from "./analyse.ts";
import { balanceFindings, type Closest } from "./balance.ts";
import type { Effect } from "./ends.ts";
import { contactSheets, grayFrames, poseSheets, measureLoudness, probe, type Loudness, type MediaInfo } from "./media.ts";
import { segmentsIn, type Range, type Segment } from "./plan.ts";

/** Written beside every render, so a file can be inspected later without rebuilding its project. */
export interface RenderRecord {
  plan: VideoPlan;
  range: Range;
  scale: number;
  /** Missing in records of older renders. */
  balance?: Closest[];
  effects?: Effect[];
  soundEnds?: Finding[];
  staging?: Finding[];
  poses?: number[];
  /** Frames in a row of the fastest movements. */
  moves?: number[];
}

export const compareToPlan = (
  info: MediaInfo,
  { plan, range, scale }: RenderRecord,
): Finding[] => {
  const problems: string[] = [];
  const width = Math.round(plan.width * scale);
  const height = Math.round(plan.height * scale);
  const frames = range.to - range.from;
  if (info.width !== width || info.height !== height) {
    problems.push(`Size is ${info.width}x${info.height}, expected ${width}x${height}.`);
  }
  if (info.frames !== frames) {
    problems.push(`File has ${info.frames} frames, expected ${frames}.`);
  }
  if (Math.abs(info.fps - plan.fps) > 0.01) {
    problems.push(`Frame rate is ${info.fps}, expected ${plan.fps}.`);
  }
  if (info.codec !== "h264" || info.pixelFormat !== "yuv420p") {
    problems.push(`Encoding is ${info.codec}/${info.pixelFormat}, expected h264/yuv420p.`);
  }
  return problems.map((message) => ({ level: "error", message }));
};

/** Online platforms play at about -14 LUFS and turn louder videos down. */
export const soundFindings = (
  loudness: Loudness | null,
  record: RenderRecord | undefined,
): Finding[] => {
  const speaks = (record?.plan.scenes ?? []).some((scene) =>
    scene.narration.some(({ file, at, seconds }) => {
      const start = scene.from + at * (record?.plan.fps ?? 1);
      return file !== null && start < (record?.range.to ?? 0) && start + seconds * (record?.plan.fps ?? 1) > (record?.range.from ?? 0);
    }),
  );
  if (!loudness || loudness.integrated < -60) {
    if (speaks) return [{ level: "error", message: "Narration is planned here but the file is silent." }];
    return [];
  }
  const findings: Finding[] = [];
  if (loudness.peak > -1) {
    findings.push({ level: "warning", message: `Sound peaks at ${loudness.peak.toFixed(1)} dB and may distort. Lower the music or sound volumes.` });
  }
  if (speaks && loudness.integrated < -22) {
    findings.push({ level: "warning", message: `Sound is quiet: ${loudness.integrated.toFixed(1)} LUFS. Aim for -20 to -14.` });
  }
  if (loudness.integrated > -12) {
    findings.push({ level: "warning", message: `Sound is loud: ${loudness.integrated.toFixed(1)} LUFS. Aim for -20 to -14.` });
  }
  for (const [from, to] of loudness.gaps ?? []) {
    const offset = record ? record.range.from / record.plan.fps : 0;
    findings.push({ level: "warning", message: `Nothing is heard from ${(from + offset).toFixed(1)}s to ${(to + offset).toFixed(1)}s. It sounds like a mistake: shorten the pause, or let a quiet place (Ambience), an action or music fill it.` });
  }
  return findings;
};

export interface InspectionReport {
  file: string;
  info: MediaInfo;
  /** Null if the file has no audio. */
  loudness: Loudness | null;
  findings: Finding[];
  sheets: string[];
  /** Large pictures of every new pose of a character. */
  poses: string[];
  moves: string[];
}

export const inspectVideo = async (
  file: string,
  record?: RenderRecord,
): Promise<InspectionReport> => {
  const info = await probe(file);
  const segments: Segment[] = record
    ? segmentsIn(record.plan, record.range)
    : [{ id: "video", from: 0, to: info.frames }];
  const { count, findings } = await analyseFrames(grayFrames(file, info), info.fps, segments, info.width >= info.height ? 192 : 108);
  if (record) findings.unshift(...compareToPlan(info, record));
  if (count !== info.frames) {
    findings.unshift({ level: "error", message: `Only ${count} of ${info.frames} frames decode.` });
  }
  const loudness = info.hasAudio ? await measureLoudness(file) : null;
  findings.push(...soundFindings(loudness, record), ...balanceFindings(record?.balance ?? []), ...(record?.soundEnds ?? []), ...(record?.staging ?? []));
  const directory = path.join(
    path.dirname(file),
    `${path.basename(file, path.extname(file))}-inspect`,
  );
  const offset = record ? record.range.from / record.plan.fps : 0;
  const sheets = await contactSheets(file, info, segments, directory, offset);
  const poses = await poseSheets(file, info, (record?.poses ?? []).map((frame) => frame - (record?.range.from ?? 0)).filter((frame) => frame >= 0 && frame < info.frames), directory, offset);
  const moves = await poseSheets(file, info, (record?.moves ?? []).map((frame) => frame - (record?.range.from ?? 0)).filter((frame) => frame >= 0 && frame < info.frames), directory, offset, "moves");
  const report = { file, info, loudness, findings, sheets, poses, moves };
  writeFileSync(path.join(directory, "report.json"), JSON.stringify(report, null, 2));
  return report;
};
