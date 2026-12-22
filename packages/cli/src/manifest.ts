import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ENGINE, engineVersion, GALLERY, ROOT, UserError } from "./paths.ts";

interface Field {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

interface Entry {
  name: string;
  kind: "component" | "hook" | "function" | "constant" | "class" | "type";
  system: string;
  description: string;
  signature?: string;
  fields?: Field[];
  /** Valid names, for lookup tables such as tokens and styles. */
  options?: string[];
  /** What each option means, where the source says so. */
  notes?: Record<string, string>;
  example?: string;
  preview?: string;
}

const FILE = path.join(ENGINE, "manifest.json");
const FULL = ts.TypeFormatFlags.NoTruncation;

const galleryPreviews = (): Set<string | undefined> => {
  const source = readFileSync(path.join(GALLERY, "index.ts"), "utf8");
  return new Set([...source.matchAll(/\b(?:preview\(\s*|defineVideo\(\{\s*id: )"([^"]+)"/g)].map((match) => match[1]));
};

const kindOf = (name: string, symbol: ts.Symbol, callable: boolean): Entry["kind"] => {
  if (symbol.flags & ts.SymbolFlags.Class) return "class";
  if (!callable) return "constant";
  if (/^use[A-Z]/.test(name)) return "hook";
  return /^[A-Z]/.test(name) ? "component" : "function";
};

/** The object literal behind an option such as `juno` in `characters`. */
const literalOf = (property: ts.Symbol, checker: ts.TypeChecker): ts.ObjectLiteralExpression | undefined => {
  const bare = (node: ts.Expression | undefined): ts.Expression | undefined =>
    node && (ts.isSatisfiesExpression(node) || ts.isAsExpression(node)) ? bare(node.expression) : node;
  const declaration = property.valueDeclaration;
  if (!declaration) return undefined;
  let value: ts.Expression | undefined;
  let named: ts.Symbol | undefined;
  if (ts.isShorthandPropertyAssignment(declaration)) named = checker.getShorthandAssignmentValueSymbol(declaration);
  else if (ts.isPropertyAssignment(declaration)) {
    value = bare(declaration.initializer);
    if (value && ts.isIdentifier(value)) named = checker.getSymbolAtLocation(value);
  }
  const source = named?.valueDeclaration;
  if (source && ts.isVariableDeclaration(source)) value = bare(source.initializer);
  return value && ts.isObjectLiteralExpression(value) ? value : undefined;
};

/** Its own `description`, and the main colours if it has a palette. */
const describe = (literal: ts.ObjectLiteralExpression | undefined): string => {
  const fields = (object: ts.ObjectLiteralExpression) => new Map(
    object.properties.filter(ts.isPropertyAssignment).map((field) => [field.name.getText(), field.initializer] as const),
  );
  if (!literal) return "";
  const own = fields(literal);
  const text = (node: ts.Expression | undefined) => (node && ts.isStringLiteral(node) ? node.text : "");
  const palette = own.get("palette");
  const colors = palette && ts.isObjectLiteralExpression(palette) ? fields(palette) : undefined;
  const named = colors ? ["background", "ink", "accent"].map((name) => `${name} ${text(colors.get(name))}`).join(", ") : "";
  return [text(own.get("description")), named && `Colours: ${named}.`].filter(Boolean).join(" ");
};

/** Reads the engine's real exports with the TypeScript compiler, so the catalogue cannot lie. */
const buildEntries = (): { entries: Entry[]; problems: string[] } => {
  const { config } = ts.readConfigFile(path.join(ROOT, "tsconfig.json"), ts.sys.readFile) as {
    config: object;
  };
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, ROOT);
  const indexFile = path.join(ENGINE, "src/index.ts");
  const program = ts.createProgram([indexFile, path.join(ENGINE, "src/assets.d.ts")], options);
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(indexFile);
  const moduleSymbol = source && checker.getSymbolAtLocation(source);
  if (!moduleSymbol) throw new UserError("Could not read the engine's index.ts.");

  const previews = galleryPreviews();
  const doc = (symbol: ts.Symbol) =>
    ts.displayPartsToString(symbol.getDocumentationComment(checker));
  const fieldsOf = (type: ts.Type, at: ts.Node): Field[] =>
    type.getProperties().map((property) => ({
      name: property.name,
      type: checker.typeToString(checker.getTypeOfSymbolAtLocation(property, at), undefined, FULL),
      required: !(property.flags & ts.SymbolFlags.Optional),
      description: doc(property),
    }));

  const entries: Entry[] = [];
  const problems: string[] = [];
  for (const exported of checker.getExportsOfModule(moduleSymbol)) {
    const symbol =
      exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    const declaration = symbol.declarations?.[0];
    if (!declaration) continue;
    const { name } = exported;
    const tags = new Map(
      symbol
        .getJsDocTags(checker)
        .map((tag) => [tag.name, ts.displayPartsToString(tag.text).trim()]),
    );
    const folder = path.basename(path.dirname(declaration.getSourceFile().fileName));
    const system = tags.get("capability") ?? folder;
    const description = doc(symbol);

    if (!(symbol.flags & ts.SymbolFlags.Value)) {
      const type = checker.getDeclaredTypeOfSymbol(symbol);
      const entry: Entry = { name, kind: "type", system, description };
      if (type.isClassOrInterface()) entry.fields = fieldsOf(type, declaration);
      else {
        entry.signature = checker.typeToString(
          type,
          undefined,
          ts.TypeFormatFlags.InTypeAlias | FULL,
        );
      }
      entries.push(entry);
      continue;
    }

    const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
    const call = type.getCallSignatures()[0];
    const kind = kindOf(name, symbol, call !== undefined);
    const entry: Entry = { name, kind, system, description };
    if (kind === "component") {
      const props = call?.getParameters()[0];
      if (props) {
        const propsType = checker.getTypeOfSymbolAtLocation(props, declaration);
        entry.fields = fieldsOf(propsType, declaration);
      }
    } else if (call) {
      entry.signature = checker.signatureToString(call, undefined, FULL);
    } else if (kind === "constant") {
      entry.options = type.getProperties().map((property) => property.name);
      const notes = type.getProperties().map((property) => [property.name, doc(property) || describe(literalOf(property, checker))] as const).filter(([, note]) => note !== "");
      if (notes.length > 0) entry.notes = Object.fromEntries(notes);
    }
    const example = tags.get("example");
    const preview = tags.get("preview");
    if (example) entry.example = example;
    if (preview) entry.preview = preview;
    entries.push(entry);

    if (!tags.has("capability")) problems.push(`${name}: missing @capability tag.`);
    if (!description) problems.push(`${name}: missing description.`);
    if (!example) problems.push(`${name}: missing @example.`);
    if (kind === "component" && !preview) problems.push(`${name}: component has no @preview.`);
    if (preview && !previews.has(preview)) {
      problems.push(`${name}: preview "${preview}" is not in the gallery.`);
    }
    for (const field of kind === "component" ? (entry.fields ?? []) : []) {
      if (!field.description && field.name !== "children") {
        problems.push(`${name}.${field.name}: prop has no description.`);
      }
    }
  }
  entries.sort(
    (a, b) => a.system.localeCompare(b.system, "en") || a.name.localeCompare(b.name, "en"),
  );
  return { entries, problems };
};

/** Writes the manifest, or with `check` only confirms that the saved one is current. */
export const updateManifest = (check: boolean): number => {
  const { entries, problems } = buildEntries();
  if (problems.length > 0) {
    throw new UserError(`Incomplete engine documentation:\n  ${problems.join("\n  ")}`);
  }
  const content = `${JSON.stringify({ engineVersion: engineVersion(), entries }, null, 2)}\n`;
  const saved = existsSync(FILE) ? readFileSync(FILE, "utf8").replaceAll("\r\n", "\n") : "";
  if (check && saved !== content) {
    throw new UserError("manifest.json is out of date. Run: pnpm manifest");
  }
  if (!check) writeFileSync(FILE, content);
  return entries.length;
};
