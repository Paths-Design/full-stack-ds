import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it } from "vitest";
import { FsdsMessagesProvider } from "../../../primitives/messages";
import { Alert } from "../../Alert/Alert";
import { Chip } from "../../Chip/Chip";
import { AlertNotice } from "../AlertNotice";

for (const [name, Control] of Object.entries({ Alert, AlertNotice, Chip })) {
  it(`uses the direct ${name} dismissal name inside a provider and activates once`, () => {
    let calls = 0;
    render(
      <FsdsMessagesProvider messages={{ [name]: { dismiss: "Provider label" } }}>
        <Control dismissible dismissLabel="إغلاق" onDismiss={() => { calls++; }}>تنبيه</Control>
      </FsdsMessagesProvider>,
    );
    expect(screen.queryByRole("button", { name: "Provider label" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));
    expect(calls).toBe(1);
  });
}
