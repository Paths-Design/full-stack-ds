import { createContext, isValidElement, useContext, type ReactNode } from "react";

// A parent renders before its slot. Carry the IR's native control location
// on the component type so label ownership also works during server rendering.
export const fieldControlRoot = Symbol("fsds.fieldControlRoot");

export function slottedControlId(control: ReactNode, fallback?: string): string | undefined {
  if (!isValidElement<{ id?: string }>(control)) return fallback;
  const { id } = control.props;
  if (typeof id !== "string" || !id) return fallback;
  const { type } = control;
  if (typeof type === "string" || (typeof type === "function" && fieldControlRoot in type)) return id;
  // A wrapper keeps its caller ID. If it also equals the requested control
  // ID, leave the native input and label to share the generated one.
  return id === fallback ? undefined : fallback;
}

/**
 * Field-association context (FEAT-A11Y-LABEL-ID-ASSOCIATION-01).
 *
 * A field composer (Field) provides the generated id its label's `for`
 * points at, plus the id list its help/error regions contribute, so the
 * form control slotted into its control region can wire `id` and
 * `aria-describedby` without the consumer threading ids by hand.
 *
 * Controls that declare `fieldAssociation: "control"` in their contract
 * consume this via `useFieldAssociation()` on their declared native control.
 * The control can be the root or a nested input. Standalone controls receive
 * no generated association.
 */
export interface FieldAssociation {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Generated id for the slotted control element (the label's `for` target). */
  controlId: string;
  /** Space-joined describedby id list, or undefined when nothing applies. */
  describedBy: string | undefined;
}

export const FieldAssociationContext = createContext<FieldAssociation | null>(
  null,
);
FieldAssociationContext.displayName = "FieldAssociationContext";

export function useFieldAssociation(): FieldAssociation | null {
  return useContext(FieldAssociationContext);
}
