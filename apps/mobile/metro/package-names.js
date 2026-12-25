const { parseSync, types: t } = require("@babel/core");
const { createHash } = require("node:crypto");
const { existsSync, readFileSync } = require("node:fs");
const { dirname, join, relative, resolve } = require("node:path");

/** AMPM's own packages, whose `index.ts` only passes on the names of the files beside it. */
const PACKAGES = resolve(__dirname, "../../../packages");
const INDEXES = new Map(
  ["api-client", "core", "policy", "tokens", "ui"].map((name) => [
    `@ampm/${name}`,
    join(PACKAGES, name, "src/index"),
  ]),
);
const ENDINGS = [".ts", ".tsx", "/index.ts"];

/** What each file read so far gives to others, by its path without an ending. */
const read = new Map();

function fileAt(path) {
  const ending = ENDINGS.find((end) => existsSync(path + end));
  if (!ending) throw new Error(`package-names: no file at ${path}`);
  return path + ending;
}

function statementsOf(file) {
  const plugins = ["typescript", "importAttributes", ...(file.endsWith(".tsx") ? ["jsx"] : [])];
  const options = { filename: file, babelrc: false, configFile: false, parserOpts: { plugins } };
  return parseSync(readFileSync(file, "utf8"), options).program.body;
}

/** `export { a, type B } from "./c"`, and `export { a }` of the file itself. */
function* passedOn(node, path, source) {
  // A drawing (`./art/peacock.svg`) is there under its whole name and has nothing inside to look up.
  const isCode = source && !existsSync(source);
  for (const { exportKind, exported, local } of node.specifiers) {
    const isType = node.exportKind === "type" || exportKind === "type";
    const itself = source ? { path: source, name: local.name } : { path, name: exported.name };
    const place = isCode ? namesOf(source).get(local.name) : itself;
    yield [exported.name, isType ? null : place];
  }
}

/** `export const a`, `export function b`, `export interface C`. */
function* declared({ declaration }, path) {
  if (/^TS(Type|Interface)/.test(declaration.type)) yield [declaration.id.name, null];
  else
    for (const name of Object.keys(t.getOuterBindingIdentifiers(declaration)))
      yield [name, { path, name }];
}

/**
 * Every name a file gives to others, with the place it is written, or null for a type.
 *
 *   namesOf("…/packages/ui/src/index").get("Button"); // { path: "…/components/button/button", name: "Button" }
 */
function namesOf(path) {
  const kept = read.get(path);
  if (kept) return kept;
  const names = new Map();
  read.set(path, names);
  const file = fileAt(path);
  for (const node of statementsOf(file)) {
    const from = node.source?.value;
    const source = from?.startsWith(".") ? join(dirname(file), from.replace(/\.js$/, "")) : null;
    let given = [];
    if (t.isExportAllDeclaration(node)) given = source ? namesOf(source) : [];
    else if (t.isExportNamedDeclaration(node))
      given = node.declaration ? declared(node, path) : passedOn(node, path, source);
    // A schema and its type often share a name: the value is the one a page has to fetch.
    for (const [name, place] of given) names.set(name, place ?? names.get(name) ?? null);
  }
  return names;
}

/** Where a package's name is written; null for a type. A name it does not have stops the build. */
function placeOf(packageName, name) {
  const names = namesOf(INDEXES.get(packageName));
  if (!names.has(name)) throw new Error(`package-names: ${packageName} has no "${name}"`);
  return names.get(name);
}

const isOurPackage = (name) => INDEXES.has(name);

/**
 * Changes when a name of the packages moves to another file. Metro keeps a page it has built for as long as the page
 * itself stays the same, so it has to be told that what the page asks for now lives elsewhere.
 */
function placesKey() {
  const hash = createHash("sha256");
  for (const [packageName, index] of INDEXES) {
    for (const [name, place] of namesOf(index)) {
      hash.update(`${packageName} ${name} ${place ? relative(PACKAGES, place.path) : ""}\n`);
    }
  }
  return hash.digest("hex");
}

module.exports = { isOurPackage, placeOf, placesKey };
