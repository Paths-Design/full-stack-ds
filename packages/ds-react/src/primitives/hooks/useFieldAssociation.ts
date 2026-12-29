import { Fragment, createContext, isValidElement, useContext, useEffect, useLayoutEffect, type ReactNode } from "react";

// A parent renders before its slot. Carry the IR's native control location
// on the component type so label ownership also works during server rendering.
export const fieldControlRoot = Symbol("fsds.fieldControlRoot");

function ownsControlRoot(type: unknown): boolean {
  // memo preserves the wrapped component and its props.
  if (type && typeof type === "object" && "type" in type) return ownsControlRoot(type.type);
  return typeof type === "function" && fieldControlRoot in type;
}

const labelable = new Set(["button", "input", "meter", "output", "progress", "select", "textarea"]);

export function slottedControlId(control: ReactNode, fallback?: string): string | undefined {
  if (!isValidElement<{ id?: string; children?: ReactNode }>(control)) return fallback;
  const { type, props: { id, children } } = control;
  if (ownsControlRoot(type) || (typeof type === "string" && labelable.has(type))) {
    return id || fallback;
  }
  // A layout element or nested control keeps its own ID. Avoid assigning
  // that ID a second time when the owner also requested it for the input.
  const available = id === fallback ? undefined : fallback;
  if (typeof type === "string" || type === Fragment) return slottedControlId(children, available);
  return available;
}

const useMountedEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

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
  /** Root controls inside opaque slots report their own explicit ID on mount. */
  registerControlId?: (id: string | undefined) => void;
  /** Space-joined describedby id list, or undefined when nothing applies. */
  describedBy: string | undefined;
}

export const FieldAssociationContext = createContext<FieldAssociation | null>(
  null,
);
FieldAssociationContext.displayName = "FieldAssociationContext";

export function useFieldAssociation(explicitId?: string): FieldAssociation | null {
  const field = useContext(FieldAssociationContext);
  const register = field?.registerControlId;
  const override = explicitId && explicitId !== field?.controlId ? explicitId : undefined;
  useMountedEffect(() => {
    if (!register || !override) return;
    register(override);
    return () => register(undefined);
  }, [register, override]);
  return field;
}
