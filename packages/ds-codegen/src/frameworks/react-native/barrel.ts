import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

// Only compound hosts expose their named child components. A module can
// also export helpers and context hooks that are internal to the package.
function compoundParts(root: string, name: string): string[] {
  const file = join(root, name, name + ".tsx");
  const source = readFileSync(file, "utf8");
  if (!source.includes("createCompoundContext")) return [];
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  const compound = parsed.statements.some(node =>
    ts.isVariableStatement(node) && node.declarationList.declarations.some(({ initializer }) =>
      initializer && ts.isCallExpression(initializer) &&
      ts.isIdentifier(initializer.expression) && initializer.expression.text === "createCompoundContext"));
  if (!compound) return [];
  return parsed.statements.flatMap(node => {
    if (!ts.isFunctionDeclaration(node) || !node.name ||
        !node.modifiers?.some(mod => mod.kind === ts.SyntaxKind.ExportKeyword)) return [];
    const id = node.name.text;
    return id.startsWith(name) && /^[A-Z]/.test(id.slice(name.length)) ? [id] : [];
  });
}

export function generateReactNativeBarrel(
  componentNames: string[],
  componentsRoot?: string,
): string {
  const lines: string[] = [];
  for (const name of componentNames.sort()) {
    const values = componentsRoot ? [name, ...compoundParts(componentsRoot, name)] : [name];
    lines.push(`export { ${values.join(", ")} } from "./${name}/${name}";`);
    lines.push(`export type { ${name}Props } from "./${name}/${name}";`);
    lines.push(`export type * from "./${name}/${name}";`);
  }
  lines.push("");
  return lines.join("\n");
}
