import { describe, expect, it } from "vitest";
import { buildComponentIR } from "../ir.js";
import { loadCorpusContract } from "./corpus-fixtures.js";
import { swiftMessage } from "./swift/swiftui/messages.js";
import { kotlinMessage } from "./jetpack-compose/messages.js";
import { nativeConsumerText } from "./native-consumer-text.js";

describe("native direct consumer text", () => {
  it("uses direct templates and preserves parameter expressions without catalog precedence", () => {
    const ir = buildComponentIR(loadCorpusContract("Postcard"));
    const message = ir.messages.find(item => item.key === "postLabel")!;
    expect(swiftMessage(ir, message, { name: "authorName" })).toBe('FsdsMessages.format(`postLabel`, ["name": authorName])');
    expect(kotlinMessage(ir, message, { name: "authorName" })).toBe('com.fullstackds.messages.FsdsMessages.format(postLabel, mapOf("name" to authorName))');
    expect(() => swiftMessage(ir, message)).toThrow();
    expect(() => kotlinMessage(ir, message)).toThrow();
  });

  it("requires used Swift message props and leaves unrelated required API names alone", () => {
    const ir = buildComponentIR(loadCorpusContract("Calendar"));
    const source = 'public struct Calendar: View {\n    public init(\n        value: String = ""\n    ) {\n    }\n    public var body: some View { Text(`previousMonthLabel`) }\n}';
    const output = nativeConsumerText(ir, source, "swift");
    expect(output).toContain('private let `previousMonthLabel`: String');
    expect(output).toContain('`previousMonthLabel`: String,');
    expect(output).toContain('self.`previousMonthLabel` = `previousMonthLabel`');
    expect(output).not.toContain('nextMonthLabel');
  });

  it("requires used Kotlin text and never authors an empty default", () => {
    const ir = buildComponentIR(loadCorpusContract("Calendar"));
    const output = nativeConsumerText(ir, '@Composable\nfun Calendar(\n) {\n    Text(previousMonthLabel)\n}', "kotlin");
    expect(output).toContain('previousMonthLabel: String,');
    expect(output).not.toContain('String =');
  });
});
