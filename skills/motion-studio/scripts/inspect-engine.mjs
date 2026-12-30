// Shows what the installed engine really offers, from its generated catalogue.
//   node inspect-engine.mjs                  everything, one line each
//   node inspect-engine.mjs show Camera Text props, valid names and an example
//   node inspect-engine.mjs find rain        search names, descriptions, props and valid names
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { findHome, findWorkspace } from "./find-home.mjs";

const home = findHome();
const { engineVersion, entries } = JSON.parse(readFileSync(path.join(home, "packages/engine/manifest.json"), "utf8"));
const byName = new Map(entries.map((entry) => [entry.name, entry]));
const brief = (text) => (/^.*?\.(?=\s|$)/s.exec(text)?.[0] ?? text).replaceAll(/\s+/g, " ");
// Before the first project there is no workspace yet. It starts with the characters that the engine brings.
const own = path.join(await findWorkspace(home), "cast");
const castFolder = existsSync(own) ? own : path.join(home, "cast");
const cast = () => {
  return existsSync(castFolder) ? readdirSync(castFolder).filter((name) => /\.tsx?$/.test(name)) : [];
};

const overview = async () => {
  console.log(`MotionStudio engine ${engineVersion}. Import everything from "@motionstudio/engine".`);
  const values = entries.filter(({ kind }) => kind !== "type");
  for (const system of new Set(values.map((entry) => entry.system))) {
    console.log(`\n${system}`);
    for (const { name, kind, description, options } of values.filter((entry) => entry.system === system)) {
      console.log(`  ${kind === "component" ? `<${name}>` : name}  ${options ? options.join(", ") : brief(description)}`);
    }
  }
  console.log("\ncast (the owner's characters)");
  for (const file of cast()) {
    const source = readFileSync(path.join(castFolder, file), "utf8");
    const name = /export const (\w+)/.exec(source)?.[1];
    const about = /description: "([^"]+)"/.exec(source)?.[1] ?? "";
    console.log(`  ${name}  import { ${name} } from "../../../cast/${file.replace(/\.tsx?$/, "")}"  ${about}`);
  }
  const packs = path.join(await findWorkspace(home), "packs");
  const names = existsSync(packs) ? readdirSync(packs) : [];
  if (names.length > 0) console.log(`\npacks (the owner's series: characters, style, moves)\n  ${names.join(", ")}  motionstudio.mjs pack tells more`);
  console.log("\nDetails: inspect-engine.mjs show <name> [name...]");
};

const printed = new Set();
const show = (entry, depth = 0) => {
  if (printed.has(entry.name)) return;
  printed.add(entry.name);
  console.log(`\n${entry.name} (${entry.kind}, ${entry.system})`);
  if (entry.description) console.log(entry.description);
  if (entry.options) {
    const notes = entry.notes ?? {};
    if (entry.options.some((option) => notes[option])) for (const option of entry.options) console.log(`  ${option}  ${(notes[option] ?? "").replaceAll(/\s+/g, " ")}`);
    else console.log(`Valid names: ${entry.options.join(", ")}`);
  }
  if (entry.signature) console.log(entry.signature);
  for (const { name, type, required, description } of entry.fields ?? []) {
    console.log(`  ${name}${required ? "" : "?"}: ${type.replace(/ \| undefined$/, "")}${description ? `  ${description.replaceAll(/\s+/g, " ")}` : ""}`);
  }
  if (entry.example) console.log(`Example:\n${entry.example}`);
  if (entry.preview) console.log(`Picture: motionstudio.mjs gallery ${entry.preview}`);
  if (depth === 2) return;
  // The shapes that its props and parameters refer to.
  const text = [entry.signature, ...(entry.fields ?? []).map(({ type }) => type)].join(" ");
  for (const [word] of text.matchAll(/\b[A-Z]\w+/g)) {
    const type = byName.get(word);
    if (type?.kind === "type" && type.name !== "StyleDefinition") show(type, depth + 1);
  }
};

const [command, ...words] = process.argv.slice(2);
if (command === undefined) await overview();
else if (command === "show" && words.length > 0) {
  for (const word of words) {
    const name = word.replaceAll(/[<>/]/g, "");
    const entry = byName.get(name) ?? entries.find((other) => other.name.toLowerCase() === name.toLowerCase());
    const owners = entries.filter(({ options }) => options?.includes(name));
    const uses = entries.filter(({ kind, fields }) => kind === "type" && fields?.some((field) => field.name === name));
    if (entry) show(entry);
    else if (owners.length > 0) {
      // A valid name such as "bea" or "cartoon", not a part of its own.
      for (const { name: owner, notes, description, example } of owners) {
        console.log(`\n${name} (one of ${owner})\n${notes?.[name] ?? description}${example ? `\nExample of ${owner}:\n${example}` : ""}`);
      }
    } else if (uses.length > 0) {
      console.log(`\n${name} is a field of:`);
      for (const use of uses) {
        const field = use.fields.find((other) => other.name === name);
        console.log(`  ${use.name}.${name}: ${field.type.replace(/ \| undefined$/, "")}  ${field.description.replaceAll(/\s+/g, " ")}`);
      }
      for (const use of uses) {
        const field = use.fields.find((other) => other.name === name);
        for (const [word] of field.type.matchAll(/\b[A-Z]\w+/g)) if (byName.get(word)?.kind === "type") show(byName.get(word), 1);
      }
    } else {
      console.error(`\nThe engine has no "${name}". Try: inspect-engine.mjs find ${name}`);
      process.exitCode = 1;
    }
  }
} else if (command === "find" && words.length > 0) {
  const wanted = words.map((word) => word.toLowerCase());
  // "rain" must find rain, not grain: a word has to start where a word or a name part starts.
  const starts = wanted.map((word) => new RegExp(`(?<![a-z])${word.replaceAll(/[^a-z0-9-]/g, ".")}`));
  const hits = entries.filter((entry) => {
    const text = JSON.stringify([entry.name.replaceAll(/(?<=[a-z0-9])(?=[A-Z])/g, " "), entry.description, entry.signature, entry.options, entry.notes, entry.fields?.map((field) => [field.name, field.type, field.description])]).toLowerCase();
    return starts.every((start) => start.test(text));
  });
  for (const { name, kind, options, description } of hits) {
    const matches = options?.filter((option) => wanted.some((word) => option.toLowerCase().includes(word))) ?? [];
    console.log(`${name} (${kind})  ${matches.length > 0 ? `has: ${matches.join(", ")}` : brief(description)}`);
  }
  if (hits.length === 0) console.log("Nothing. The engine does not have this yet.");
} else {
  console.error("Use: inspect-engine.mjs | show <name> [name...] | find <word> [word...]");
  process.exitCode = 1;
}
