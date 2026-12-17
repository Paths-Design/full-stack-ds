import type { ComponentIR } from "../ir.js";

/** Add required text inputs used by an archetype's lowered message expressions. */
export function nativeConsumerText(ir: ComponentIR, source: string, target: "swift" | "kotlin"): string {
  const inputs = ir.styledProps.filter(prop => prop.required && prop.type === "string");
  const lines = source.split("\n");
  for (let start = lines.length - 1; start >= 0; start -= 1) {
    if (target === "swift" ? !/^public struct .*: View \{$/.test(lines[start]!) : !/^(?:private |internal )?fun \w+\(/.test(lines[start]!)) continue;
    const end = lines.indexOf("}", start + 1);
    if (end < 0) throw new Error("nativeConsumerText: missing declaration end");
    const block = lines.slice(start, end + 1);
    for (const prop of inputs) {
      const name = prop.safeName;
      const used = block.some(line => new RegExp("\\b" + name + "\\b").test(line));
      if (!used) continue;
      if (target === "swift") {
        const storedAt = block.findIndex(line => new RegExp("private let `?" + name + "`?: String").test(line));
        const initAt = block.findIndex(line => line.trim() === "public init(");
        if (initAt < 0) continue;
        if (storedAt >= 0) {
          block[storedAt] = block[storedAt]!.replace("String?", "String");
          const paramAt = block.findIndex((line, at) => at > initAt && new RegExp("^\\s+`?" + name + "`?: String").test(line));
          if (paramAt >= 0) block[paramAt] = block[paramAt]!.replace(/String\?(?: = nil)?/, "String");
        } else if (ir.messages.some(message => message.sourceProp === prop.name)) {
          block.splice(1, 0, `    private let \`${name}\`: String`);
          const at = block.findIndex(line => line.trim() === "public init(");
          block.splice(at + 1, 0, `        \`${name}\`: String,`);
          const body = block.findIndex((line, i) => i > at && line.trim() === ") {");
          if (body < 0) throw new Error("nativeConsumerText: unsupported Swift initializer");
          block.splice(body + 1, 0, `        self.\`${name}\` = \`${name}\``);
        }
      } else {
        const paramAt = block.findIndex(line => new RegExp("^\\s+`?" + name + "`?: String").test(line));
        if (paramAt >= 0) block[paramAt] = block[paramAt]!.replace(/String\? = null/, "String").replace(/String = null/, "String");
        else if (ir.messages.some(message => message.sourceProp === prop.name)) {
          // Keep the existing leading modifier parameter stable for positional callers.
          const firstInput = block[1]?.trimStart().startsWith("modifier: Modifier") ? 2 : 1;
          block.splice(firstInput, 0, `    ${name}: String,`);
        }
      }
    }
    lines.splice(start, end - start + 1, ...block);
  }
  let output = lines.join("\n");
  if (target === "swift") for (const prop of ir.styledProps.filter(p => p.required && p.type === "string")) {
    output = output.replace(new RegExp("if let " + prop.safeName + " {", "g"), "if !" + prop.safeName + ".isEmpty {");
    output = output.replace(new RegExp("if let " + prop.safeName + ", ", "g"), "if ");
  }
  return output;
}
