import ts from "typescript";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";

export function checkPeerTypes(consumer, framework) {
  const type = framework === "angular" ? "BreadcrumbsComponent" : framework === "lit" ? "BreadcrumbsElement" : "BreadcrumbsProps";
  const file = join(consumer, "peer.mts");
  writeFileSync(file, `import type { ${type} } from "@fsds/${framework}";
type Props = Pick<${type}, "separator">;
const valid: Props = { separator: "日本語" };
const invalid: Props = { separator: 42 };
`);
  const results = {};
  for (const mode of ["Bundler", "NodeNext"]) {
    const program = ts.createProgram([file], { noEmit: true, skipLibCheck: false, strict: true, types: [],
      target: ts.ScriptTarget.ES2022, module: mode === "Bundler" ? ts.ModuleKind.ESNext : ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind[mode] });
    results[mode] = ts.getPreEmitDiagnostics(program).map(d => ({
      file: d.file?.fileName, line: d.file?.getLineAndCharacterOfPosition(d.start).line, code: d.code,
      message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    }));
  }
  writeFileSync(join(consumer, "peer-types.json"), JSON.stringify(results, null, 2));
  for (const diagnostics of Object.values(results)) {
    assert.equal(diagnostics.length, 1, JSON.stringify(diagnostics.slice(0, 3)));
    const [error] = diagnostics;
    assert.ok(error.file === file && error.line === 3 && error.code === 2322 && error.message.includes("number"), JSON.stringify(error));
  }
}
