// @vitest-environment jsdom
import { useLayoutEffect, useRef } from "react";
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Calendar } from "../../Calendar/Calendar";
import { OTP } from "../OTP";

it("keeps the submitted range and codes when a parent resets during its first layout effect", () => {
  const dates = [new Date(2031, 2, 7), new Date(2031, 2, 9)];
  const change = vi.fn();
  const otp = { length: 4, defaultValue: "00", label: "الرمز", fieldLabel: "رقم", onChange: change };
  const snapshots: [string, FormDataEntryValue][][] = [];

  function Parent() {
    const ref = useRef<HTMLFormElement>(null);
    useLayoutEffect(() => {
      const form = ref.current!;
      snapshots.push(Array.from(new FormData(form).entries()));
      form.reset();
      snapshots.push(Array.from(new FormData(form).entries()));
    }, []);
    return <form ref={ref}>
      <Calendar name="stay" mode="range" defaultMonth={dates[0]} defaultValue={dates}
        locale="ar-EG" ariaLabel="التاريخ" previousMonthLabel="السابق" nextMonthLabel="التالي" onChange={change} />
      <OTP {...otp} name="code" />
      <OTP {...otp} name="held" value="12" />
    </form>;
  }

  const view = render(<Parent />);
  const expected = [["stay", "2031-03-07"], ["stay", "2031-03-09"], ["code", "00"], ["held", "12"]];
  expect(snapshots).toEqual([expected, expected]);
  expect(Array.from(new FormData(view.container.querySelector("form")!).entries())).toEqual(expected);
  expect(change).not.toHaveBeenCalled();
  view.unmount();
});
