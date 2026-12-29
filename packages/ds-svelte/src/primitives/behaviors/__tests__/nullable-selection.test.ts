import { expect, it } from "vitest";
import { createControllableState } from "../createControllableState.svelte.js";

it("retains controlled null across a refused selection and silent reset", () => {
  const requests: (Date | null)[] = [];
  const start = new Date(2031, 2, 7);
  const edit = new Date(2031, 2, 10);
  const s = createControllableState<Date | null>({
    defaultValue: start,
    controlled: () => null,
    onChange: value => requests.push(value),
  });
  expect(s.value).toBeNull();
  s.set(edit);
  expect(s.value).toBeNull();
  expect(s.getResetTarget()).toBeNull();
  expect(s.reset()).toBeNull();
  expect(s.value).toBeNull();
  expect(requests).toEqual([edit]);
});

it("treats only undefined as an absent controlled selection", () => {
  const s = createControllableState<Date | null>({
    defaultValue: null,
    controlled: () => undefined,
  });
  const edit = new Date(2031, 2, 10);
  expect(s.value).toBeNull();
  s.set(edit);
  expect(s.value).toEqual(edit);
  expect(s.getResetTarget()).toBeNull();
  s.reset();
  expect(s.value).toBeNull();
});
