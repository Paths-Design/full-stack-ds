import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Calendar } from "./Calendar";
import { OTP } from "../OTP/OTP";

afterEach(cleanup);
const labels = { previousMonthLabel: "الشهر السابق", nextMonthLabel: "الشهر التالي", ariaLabel: "التاريخ", locale: "ar-EG" };

describe("assembled values in native forms", () => {
  it("submits accepted calendar dates with repeated keys for a range", () => {
    const start = new Date(2031, 2, 7);
    const end = new Date(2031, 2, 9);
    const view = render(<form><Calendar {...labels} name="stay" mode="range" value={[start, end]} /></form>);
    const form = view.container.querySelector("form")!;
    expect([...new FormData(form)]).toEqual([["stay", "2031-03-07"], ["stay", "2031-03-09"]]);
    view.rerender(<form><Calendar {...labels} name="stay" mode="range" value={[end]} /></form>);
    expect([...new FormData(form)]).toEqual([["stay", "2031-03-09"]]);
    view.rerender(<form><Calendar {...labels} name="stay" value={null} /></form>);
    expect([...new FormData(form)]).toEqual([]);
  });

  it("submits initial uncontrolled values and omits disabled and unnamed controls", () => {
    const date = new Date(2031, 2, 7);
    const view = render(<form><Calendar {...labels} name="day" defaultValue={date} /><OTP name="code" defaultValue="0012" length={4} label="الرمز" fieldLabel="رقم" /></form>);
    const form = view.container.querySelector("form")!;
    expect([...new FormData(form)]).toEqual([["day", "2031-03-07"], ["code", "0012"]]);
    view.rerender(<form><Calendar {...labels} name="day" value={date} disabled /><OTP name="code" value="0012" label="الرمز" fieldLabel="رقم" disabled /></form>);
    expect([...new FormData(form)]).toEqual([]);
    view.rerender(<form><Calendar {...labels} value={date} /><OTP value="0012" label="الرمز" fieldLabel="رقم" /></form>);
    expect([...new FormData(form)]).toEqual([]);
  });

  it("submits one assembled OTP entry and preserves leading zeros", () => {
    const view = render(<form><OTP name="code" value="0012" length={4} label="الرمز" fieldLabel="رقم" /></form>);
    const form = view.container.querySelector("form")!;
    expect([...new FormData(form)]).toEqual([["code", "0012"]]);
    view.rerender(<form><OTP name="code" value="12" length={4} label="الرمز" fieldLabel="رقم" /></form>);
    expect([...new FormData(form)]).toEqual([["code", "12"]]);
    view.rerender(<form><OTP name="code" value="" length={4} label="الرمز" fieldLabel="رقم" /></form>);
    expect([...new FormData(form)]).toEqual([["code", ""]]);
  });
});
