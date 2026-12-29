import { describe, expect, it } from "vitest";
import { corpusIR } from "../corpus-fixtures.js";
import { generateReactComponentSource } from "./component-source.js";

const STACK_IMPORT = "../../primitives";

describe("CODEGEN-EMIT-LINT-HYGIENE-01: react root destructure + import hygiene", () => {
  it("Avatar renames its unreferenced intercepted prop and drops its unused ReactNode import", () => {
    const src = generateReactComponentSource(corpusIR("Avatar"), STACK_IMPORT);

    expect(src).toContain("priority: _priority,");
    // Referenced props stay plain.
    expect(src).toMatch(/^ {2}src,$/m);
    expect(src).toMatch(/^ {2}name,$/m);
    expect(src).toMatch(/^ {2}initials,$/m);
    // Interception machinery intact.
    expect(src).toContain('"data-testid": testId,');
    expect(src).toContain("...rest");
    // ReactNode is referenced nowhere in Avatar's emitted text.
    expect(src).not.toContain("ReactNode");
  });

  it("Button forwards title and preserves defaulted props", () => {
    const src = generateReactComponentSource(corpusIR("Button"), STACK_IMPORT);

    expect(src).toMatch(/^ {2}title,$/m);
    expect(src).toContain("title={title}");
    expect(src).toContain('type = "button",');
    expect(src).toContain('size = "medium",');
    // Button's props interface keeps ReactNode (children).
    expect(src).toContain("ReactNode");
  });

  it("Field reads identity and controlled value while leaving the unused setter aliased", () => {
    const src = generateReactComponentSource(corpusIR("Field"), STACK_IMPORT);

    expect(src).toMatch(/^ {2}id,$/m);
    expect(src).toMatch(/^ {2}name,$/m);
    expect(src).toContain('const controlId = slottedControlId(slots?.["control"], id);');
    expect(src).toContain("controlId: controlId ||");
    expect(src).toContain("htmlFor={mountedControlId ?? fieldAssociationValue.controlId}");
    expect(src).toContain("name: name,");
    expect(src).toContain("const { value, setValue: _setValue } = useField({");
    expect(src).toContain("const fieldValue = controlledValue === undefined ? undefined : value;");
    expect(src).toContain("value: fieldValue,");
    expect(src).toContain("onChange: onChange,");
    expect(src).toContain("defaultValue: defaultValue,");
  });

  it("exposes the slot ID only for root controls", () => {
    const text = generateReactComponentSource(corpusIR("Input"), STACK_IMPORT);
    expect(text).toContain("Object.defineProperty(Input, fieldControlRoot, { value: true })");
    expect(text).toContain("useFieldAssociation(rest.id)");
    expect(text).toContain("{...rest} id={rest.id || fieldAssociation?.controlId}");
    for (const name of ["Checkbox", "Switch", "TextField"]) {
      expect(generateReactComponentSource(corpusIR(name), STACK_IMPORT)).not.toContain("fieldControlRoot");
    }
  });

  it("calibration regression: Calendar's date-grid props and hook values are all read and stay plain", () => {
    const src = generateReactComponentSource(corpusIR("Calendar"), STACK_IMPORT);

    // The date grid reads the bounds, locale and caption, and both channels.
    expect(src).toMatch(/^ {2}minDate,$/m);
    expect(src).toMatch(/^ {2}maxDate,$/m);
    expect(src).toMatch(/^ {2}caption,$/m);
    expect(src).toMatch(/^ {2}locale,$/m);
    expect(src).not.toContain('locale = "en-US"');
    expect(src).toContain("const { value, setValue, resetValue, getValueResetTarget, month, setMonth } = useCalendar({");
    expect(src).toContain("onValueChange: setValue, onMonthChange: setMonth");
    expect(src).toContain("fsdsObserveSubmission(element, resetValue)");
    expect(src).toContain("fsdsFormOptions(fsdsFormValues(value, 'date', true), fsdsFormValues(getValueResetTarget(), 'date', true))");
    expect(src).not.toMatch(/: _[A-Za-z]+/);
  });

  it("calibration regression: Image's aspectRatio is referenced via === and stays plain", () => {
    const src = generateReactComponentSource(corpusIR("Image"), STACK_IMPORT);

    expect(src).not.toContain("aspectRatio: _aspectRatio");
    expect(src).toMatch(/aspectRatio === /);
  });

  it("calibration regression: ShowMore's ternary-referenced prop stays plain", () => {
    const src = generateReactComponentSource(corpusIR("ShowMore"), STACK_IMPORT);

    expect(src).not.toContain("showLessLabel: _showLessLabel");
  });

  it("renders the direct empty message only when the consumer indicates no results", () => {
    const src = generateReactComponentSource(corpusIR("Command"), STACK_IMPORT);
    expect(src).toMatch(/noResults \? \([\s\S]*?className="command__empty">\s*\{emptyMessage\}/);
    expect(src).not.toContain("emptyMessage: _emptyMessage");
    expect(src).not.toContain("useFsdsMessages(");
  });
});
