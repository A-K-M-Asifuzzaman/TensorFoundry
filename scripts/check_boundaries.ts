/**
 * Keeps numerical code pure and deterministic (ADR-0002, ADR-0004).
 *
 *     node scripts/check_boundaries.ts
 *
 * The compiler resolves every name in the folders below to its declaration, so an alias, a
 * destructured property or a re-export is seen for what it is. Only listed names of the language
 * are allowed: a global that a later version adds is refused until someone lists it. DOM names are
 * already type errors, because these projects are compiled without the DOM library.
 *
 * This stops mistakes, not attackers: code that hides a name behind a computed string can pass.
 * The test "draws nothing from the platform" covers that case at run time.
 *
 * It uses TypeScript's API, which is marked unstable. The version is pinned and the self-test
 * plants faults, so a change in the API is noticed.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import type { Node } from "typescript/unstable/ast";
import {
  isCallExpression,
  isElementAccessExpression,
  isExportDeclaration,
  isExpressionWithTypeArguments,
  isIdentifier,
  isImportDeclaration,
  isImportExpression,
  isImportTypeNode,
  isMetaProperty,
  isPropertyAccessExpression,
  isShorthandPropertyAssignment,
  isStringLiteral,
  isTypeNode,
} from "typescript/unstable/ast/is";
import { API } from "typescript/unstable/sync";

const ROOT = join(import.meta.dirname, "..");

/** Folder, the project that compiles it, and the packages it may import. */
const PURE = [
  { folder: "packages/kernels/src", project: "packages/kernels/tsconfig.json", packages: [] },
  {
    folder: "packages/runtime/src/core",
    project: "packages/runtime/tsconfig.json",
    packages: ["@tensorfoundry/kernels"],
  },
];

const ALLOWED_GLOBALS = new Set(
  `Array ArrayBuffer Boolean DataView Error Float32Array Float64Array Infinity Int32Array JSON Map
  Math NaN Number Object RangeError Set String Symbol TypeError Uint8Array Uint32Array undefined`.split(
    /\s+/,
  ),
);
const REFUSED_MEMBERS: Record<string, string> = {
  random: "uncontrolled randomness; use the streams that the kernel receives",
  constructor: "can build code from text",
  toLocaleString: "depends on the language of the device",
  localeCompare: "depends on the language of the device",
};

const problems: string[] = [];
const api = new API({ cwd: ROOT });
const snapshot = api.updateSnapshot({ openProjects: PURE.map((p) => join(ROOT, p.project)) });
let count = 0;

for (const { folder, project, packages } of PURE) {
  const base = join(ROOT, folder);
  const { program, checker } =
    snapshot.getProject(join(ROOT, project)) ?? fail(`cannot open ${project}`);
  const files = readdirSync(base, { recursive: true, encoding: "utf8" }).filter(
    (f) => /\.[cm]?[jt]sx?$/.test(f) && !/(^|\/)\._/.test(f),
  );
  for (const name of files) {
    count++;
    const path = join(base, name);
    const file =
      program.getSourceFile(path) ?? fail(`${project} does not compile ${folder}/${name}`);
    const report = (node: Node, text: string) => {
      const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
      problems.push(`${relative(ROOT, path)}:${line}: ${text}`);
    };
    const checkImport = (node: Node, from: Node | undefined) => {
      if (!from || !isStringLiteral(from)) return report(node, "import of a computed address");
      if (from.text.startsWith(".")) {
        const target = resolve(dirname(path), from.text);
        if (relative(base, target).startsWith("..")) report(node, `import from outside ${folder}`);
      } else if (!(packages as string[]).includes(from.text)) {
        report(node, `import of "${from.text}"`);
      }
    };

    const visit = (node: Node): void => {
      if (isImportDeclaration(node)) checkImport(node, node.moduleSpecifier);
      else if (isExportDeclaration(node) && node.moduleSpecifier)
        checkImport(node, node.moduleSpecifier);
      else if (isImportTypeNode(node)) report(node, "import of a type by address");
      else if (isMetaProperty(node) && node.getText(file).startsWith("import"))
        report(node, "import.meta");
      else if (isCallExpression(node) && isImportExpression(node.expression))
        report(node, "dynamic import");
      // Types vanish before the code runs, so names inside them are harmless.
      if (isTypeNode(node) && !isExpressionWithTypeArguments(node)) return;

      const parent = node.parent;
      const isMember = isPropertyAccessExpression(parent) && parent.name === node;
      const isKey = isElementAccessExpression(parent) && parent.argumentExpression === node;
      if (isIdentifier(node) || (isKey && isStringLiteral(node))) {
        const symbol = isShorthandPropertyAssignment(parent)
          ? checker.getShorthandAssignmentValueSymbol(parent)
          : checker.getSymbolAtLocation(node);
        const owner = symbol?.getParent();
        // globalThis and undeclared names have no declaration at all.
        const declarations = symbol?.declarations ?? [];
        const builtIn =
          declarations.length === 0 ||
          declarations.some((d) => {
            const declared = program.getSourceFile(d.path);
            return declared !== undefined && program.isSourceFileDefaultLibrary(declared);
          });
        const reason = REFUSED_MEMBERS[node.text];
        if (reason && Object.hasOwn(REFUSED_MEMBERS, node.text) && (builtIn || isMember || isKey)) {
          report(node, `${owner ? `${owner.name}.` : ""}${node.text}: ${reason}`);
        } else if (!symbol && isMember) {
          report(node, `"${node.text}" cannot be resolved, so it cannot be checked`);
        } else if (builtIn && !owner && !isMember && !isKey) {
          if (!ALLOWED_GLOBALS.has(node.text)) report(node, `global "${node.text}"`);
          // Passed around as a value, Math could reach code that reads a property by a computed name.
          else if (
            node.text === "Math" &&
            !(isPropertyAccessExpression(parent) && parent.expression === node)
          )
            report(node, "Math may only be used as Math.name");
        }
      }
      node.forEachChild(visit);
    };
    file.forEachChild(visit);

    readFileSync(path, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (/biome-ignore|@ts-(ignore|expect-error|nocheck)/.test(line))
          problems.push(`${relative(ROOT, path)}:${i + 1}: a check is switched off`);
      });
  }
}
api.close();

function fail(text: string): never {
  console.error(`FAIL  ${text}`);
  process.exit(1);
}

for (const p of problems) console.error(`FAIL  ${p}`);
console.log(`${count} files of pure code, ${problems.length} problems`);
process.exit(problems.length || count === 0 ? 1 : 0);
