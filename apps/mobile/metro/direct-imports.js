const { isOurPackage, placeOf } = require("./package-names");

/** One name of an import, from the file it is written in; null for a type, which has no such file. */
function takenFrom(t, source, specifier) {
  if (specifier.importKind === "type") return null;
  const place = placeOf(source.value, specifier.imported.name);
  if (!place) return null;
  const taken = t.importSpecifier(specifier.local, t.identifier(place.name));
  return t.importDeclaration([taken], t.stringLiteral(place.path));
}

function rewriteImport(t, path) {
  const { importKind, source, specifiers } = path.node;
  if (importKind === "type" || !isOurPackage(source.value)) return;
  if (!specifiers.every((specifier) => t.isImportSpecifier(specifier)))
    throw path.buildCodeFrameError("Import AMPM's packages by name");
  const types = [];
  const direct = [];
  for (const specifier of specifiers) {
    const taken = takenFrom(t, source, specifier);
    if (taken) direct.push(taken);
    else types.push(specifier);
  }
  if (types.length > 0) {
    direct.push(Object.assign(t.importDeclaration(types, source), { importKind: "type" }));
  }
  path.replaceWithMultiple(direct);
}

function rewriteExport(t, path) {
  const { exportKind, source, specifiers } = path.node;
  if (exportKind === "type" || !source || !isOurPackage(source.value)) return;
  const values = specifiers.filter((specifier) => specifier.exportKind !== "type");
  path.replaceWithMultiple(
    values.flatMap((specifier) => {
      const place = placeOf(source.value, specifier.local.name);
      if (!place) return [];
      const passed = t.exportSpecifier(t.identifier(place.name), specifier.exported);
      return t.exportNamedDeclaration(null, [passed], t.stringLiteral(place.path));
    }),
  );
}

/**
 * Rewrites `import { Button } from "@ampm/ui"` to take `Button` from the file it is written in.
 *
 * An index names every file of its package, so one import from it put them all into everybody's first visit to the
 * portal. Told where a name really comes from, Metro leaves each file to the pages that use it. Only for the web
 * export (babel.config.js): a phone has every file on it anyway.
 *
 * A type stays on the index and is dropped with it. A value left there would bring the whole package back, so a
 * name that cannot be found stops the build.
 */
module.exports = function directImports({ types: t }) {
  return {
    name: "ampm-direct-imports",
    visitor: {
      // Before every other plugin looks at the file: TypeScript's drops the types that are left.
      Program(program) {
        for (const statement of program.get("body")) {
          if (statement.isImportDeclaration()) rewriteImport(t, statement);
          else if (statement.isExportNamedDeclaration()) rewriteExport(t, statement);
        }
      },
    },
  };
};
