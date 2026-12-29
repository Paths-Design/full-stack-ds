import { describe, expect, it, beforeEach } from "@jest/globals";
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FieldComponent } from "../Field.component";
import { InputComponent } from "../../Input/Input.component";

/**
 * FEAT-A11Y-LABEL-ID-ASSOCIATION-01 — end-to-end field association
 * (Angular). Pins the cross-component mechanism: Field provides
 * FieldAssociationService at its component injector, the projected Input
 * resolves the same instance through the element-injector chain and binds
 * id / aria-describedby on its root element.
 */
@Component({
  standalone: true,
  imports: [FieldComponent, InputComponent],
  template: `<fsds-field [name]="fieldName()" [id]="controlId()" [value]="value()" [onChange]="request" [status]="status()">
    <span slot="label">Email address</span>
    <fsds-input slot="control" data-testid="control"></fsds-input>
    <span slot="help">Help text.</span>
    <span slot="error">That address is not valid.</span>
  </fsds-field>`,
})
class HostComponent {
  readonly fieldName = signal("email");
  readonly controlId = signal<string | undefined>(undefined);
  readonly value = signal<string | undefined>(undefined);
  edits: string[] = [];
  request = (next: string) => this.edits.push(next);
  readonly status = signal<"idle" | "validating" | "valid" | "invalid" | undefined>(undefined);
}

@Component({
  standalone: true,
  imports: [FieldComponent, InputComponent],
  template: `<form>
    <fsds-field name="email" id="account" defaultValue="primary" [onChange]="request">
      <span slot="label">الحساب</span>
      <div slot="control" [attr.id]="layoutId()"><fsds-input [attr.id]="hostId()"></fsds-input></div>
      <div slot="help"><fsds-input defaultValue="extra"></fsds-input></div>
    </fsds-field>
  </form>`,
})
class WrappedHost {
  readonly hostId = signal<string | null>("account");
  readonly layoutId = signal<string | null>(null);
  edits: string[] = [];
  request = (next: string) => this.edits.push(next);
}

describe("Field ↔ Input association", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent, WrappedHost, InputComponent] });
  });

  function renderHost(status?: "invalid") {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.status.set(status);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it("keeps identity on the wrapped control, preserving the host ID and independent help", async () => {
    const fixture = TestBed.createComponent(WrappedHost);
    const host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    const form = host.querySelector("form")!;
    const input = form.querySelector<HTMLInputElement>(".field__control input")!;
    const help = form.querySelector<HTMLInputElement>(".field__help input")!;
    const label = form.querySelector<HTMLLabelElement>(".field__label")!;
    expect(form.querySelector(".field__control fsds-input")!.id).toBe("account");
    expect(host.querySelectorAll('[id="account"]')).toHaveLength(1);
    expect(label.control).toBe(input);
    expect(input.value).toBe("primary");
    expect(input.name).toBe("email");
    expect(help.name).toBe("");
    expect(help.value).toBe("extra");
    expect(help.hasAttribute("aria-describedby")).toBe(false);
    expect(new FormData(form).getAll("email")).toEqual(["primary"]);
    help.value = "other";
    help.dispatchEvent(new Event("input", { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.edits).toEqual([]);
    input.value = "current";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.edits).toEqual(["current"]);
    for (const id of ["alternate", "account", null]) {
      fixture.componentInstance.hostId.set(id);
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
      expect(label.control).toBe(input);
      expect(input.id).not.toBe(id);
      if (id !== "account") expect(input.id).toBe("account");
      expect(new FormData(form).getAll("email")).toEqual(["current"]);
    }
    form.reset();
    await Promise.resolve();
    fixture.detectChanges();
    expect(new FormData(form).getAll("email")).toEqual(["primary"]);
    expect(fixture.componentInstance.edits).toEqual(["current"]);
    fixture.destroy();
  });

  it("keeps the label on the native input while a layout wrapper reserves the Field ID", async () => {
    const fixture = TestBed.createComponent(WrappedHost);
    const owner = fixture.componentInstance;
    owner.hostId.set(null);
    owner.layoutId.set("account");
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>(".field__control input")!;
    const label = host.querySelector<HTMLLabelElement>(".field__label")!;
    for (const layout of ["account", "other", "account", null]) {
      owner.layoutId.set(layout);
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
      expect(host.querySelector('[slot="control"]')!.getAttribute("id")).toBe(layout);
      expect(host.querySelectorAll('[id="account"]')).toHaveLength(1);
      expect(input.id === "account").toBe(layout !== "account");
      expect(label.control).toBe(input);
      expect(new FormData(host.querySelector("form")!).getAll("email")).toEqual(["primary"]);
    }
    fixture.destroy();
  });

  it("updates the existing control description when only the validation status changes", () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector("input")!;
    for (const status of ["idle", "invalid", "valid"] as const) {
      fixture.componentInstance.status.set(status);
      fixture.detectChanges();
      expect(host.querySelector("input")).toBe(input);
      const target = host.querySelector(status === "invalid" ? ".field__error" : ".field__help")!;
      expect(input.getAttribute("aria-describedby")).toBe(target.id);
    }
    fixture.destroy();
  });

  it("wires label[for] → projected input id through the service", () => {
    const host = renderHost();
    const label = host.querySelector("label.field__label");
    const input = host.querySelector("input");
    const forId = label?.getAttribute("for");
    expect(forId).toBeTruthy();
    expect(input?.getAttribute("id")).toBe(forId);
  });

  it("reflects accepted text and the current control identity on the projected input", () => {
    const fixture = TestBed.createComponent(HostComponent);
    const owner = fixture.componentInstance;
    owner.value.set("قبل");
    owner.controlId.set("account");
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector("input")!;
    expect(input.id).toBe("account");
    expect(input.name).toBe("email");
    expect(input.value).toBe("قبل");
    expect(host.querySelector("label")!.control).toBe(input);
    input.value = "بعد";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    fixture.detectChanges();
    expect(owner.edits).toEqual(["بعد"]);
    expect(input.value).toBe("قبل");
    owner.value.set("بعد");
    owner.controlId.set("current");
    owner.fieldName.set("updated");
    fixture.detectChanges();
    expect(input.value).toBe("بعد");
    expect(input.name).toBe("updated");
    expect(input.id).toBe("current");
    expect(host.querySelector("label")!.control).toBe(input);
  });

  it("delivers the help id to the control's aria-describedby while not invalid", () => {
    const host = renderHost();
    const helpId = host.querySelector(".field__help")?.getAttribute("id");
    expect(helpId).toBeTruthy();
    expect(host.querySelector("input")?.getAttribute("aria-describedby")).toBe(
      helpId,
    );
  });

  it("switches aria-describedby to the error id when status=invalid", () => {
    const host = renderHost("invalid");
    const errorId = host.querySelector(".field__error")?.getAttribute("id");
    expect(errorId).toBeTruthy();
    expect(host.querySelector("input")?.getAttribute("aria-describedby")).toBe(
      errorId,
    );
  });

  it("renders a standalone Input without generated ids (no provider)", () => {
    const fixture = TestBed.createComponent(InputComponent);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector("input");
    expect(input?.getAttribute("id")).toBeNull();
    expect(input?.getAttribute("aria-describedby")).toBeNull();
  });
});
