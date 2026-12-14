/**
 * Barrel file generator for the `@fsds/angular` package.
 *
 * Angular standalone components are exported by class name with a
 * `Component` suffix (e.g. `ButtonComponent`), matching Angular conventions.
 * Compound parts can share the parent module or occupy sibling
 * `.component.ts` modules. Export their component classes and public types
 * from each generated module in the admitted component directory.
 */
import fs from "node:fs";
import path from "node:path";

const COMPOUND_EXPORT_RE = /^export class (\w+Component)/gm;

export function generateAngularBarrel(
  componentNames: string[],
  componentsRoot?: string,
): string {
  const lines: string[] = [];
  for (const n of [...componentNames].sort()) {
    const exports: string[] = [`${n}Component`];

    if (componentsRoot) {
      const filePath = path.join(componentsRoot, n, `${n}.component.ts`);
      if (fs.existsSync(filePath)) {
        const contents = fs.readFileSync(filePath, "utf8");
        const found = new Set<string>();
        for (const m of contents.matchAll(COMPOUND_EXPORT_RE)) {
          found.add(m[1]);
        }
        for (const cls of [...found].sort()) {
          if (cls !== `${n}Component`) exports.push(cls);
        }
      }
    }

    lines.push(
      `export { ${exports.join(", ")} } from "./${n}/${n}.component.js";`,
    );
    lines.push(`export type * from "./${n}/${n}.component.js";`);

    const directory = componentsRoot && path.join(componentsRoot, n);
    if (directory && fs.existsSync(directory)) {
      const siblings = fs.readdirSync(directory)
        .filter(file => file.endsWith(".component.ts") && file !== `${n}.component.ts`)
        .sort();
      for (const sibling of siblings) {
        const contents = fs.readFileSync(path.join(directory, sibling), "utf8");
        const classes = [...new Set([...contents.matchAll(COMPOUND_EXPORT_RE)].map(match => match[1]))].sort();
        const modulePath = `./${n}/${sibling.replace(/\.ts$/, ".js")}`;
        if (classes.length > 0) lines.push(`export { ${classes.join(", ")} } from "${modulePath}";`);
        lines.push(`export type * from "${modulePath}";`);
      }
    }
  }
  return lines.join("\n") + "\n";
}
