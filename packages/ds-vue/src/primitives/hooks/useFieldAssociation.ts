import {
  computed,
  Fragment,
  inject,
  isVNode,
  onBeforeUpdate,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  useAttrs,
  useId,
  useSlots,
  type VNode,
  type ComputedRef,
  type InjectionKey,
} from "vue";

/**
 * Field-association context (FEAT-A11Y-LABEL-ID-ASSOCIATION-01).
 *
 * A field composer (Field) provides the generated id its label's `for`
 * points at, plus the id list its help/error regions contribute, so the
 * form control slotted into its control region can wire `id` and
 * `aria-describedby` without the consumer threading ids by hand.
 *
 * Controls that declare `fieldAssociation: "control"` in their contract
 * consume this via `useFieldAssociation()` and bind the values onto their
 * native control. Outside a provider the hook returns `undefined` and the
 * control renders no generated ids — standalone usage is unchanged.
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

export interface FieldContext {
  association: ComputedRef<FieldAssociation>;
  setChildId(owner: symbol, id: unknown, controlIsRoot: boolean): void;
}

export const FIELD_ASSOCIATION_KEY: InjectionKey<FieldContext | undefined> =
  Symbol("fsds-field-association");

export function provideFieldAssociation(
  value: ComputedRef<FieldAssociation>,
): ComputedRef<string> {
  const { fieldContext, fieldLabelTarget } = createFieldContext(value);
  provide(FIELD_ASSOCIATION_KEY, fieldContext);
  return fieldLabelTarget;
}

/** Keep auxiliary slots independent even when a composer is itself projected. */
export function createFieldScope(value: ComputedRef<FieldAssociation>, slot: string) {
  provide(FIELD_ASSOCIATION_KEY, undefined);
  const slots = useSlots();
  // Slot functions can change on a parent update. Evaluate the current
  // function in render and share the same nodes between inspection and
  // projection, including the server render before any child can register.
  const render = shallowRef(slots[slot]);
  onBeforeUpdate(() => { render.value = slots[slot]; });
  const nodes = computed(() => render.value?.() ?? []);
  return {
    ...createFieldContext(value, nodes),
    FieldControlContent: () => nodes.value,
  };
}

function projectedIds(nodes: unknown) {
  const reserved = new Set<string>();
  let nativeId: string | undefined;
  function inspect(value: unknown): void {
    if (Array.isArray(value)) {
      value.forEach(inspect);
      return;
    }
    if (!isVNode(value)) return;
    const { type, props, children } = value;
    const id = typeof props?.id === "string" && props.id ? props.id : undefined;
    if (typeof type === "object" && "fsdsFieldControlRoot" in type && type.fsdsFieldControlRoot) {
      nativeId = id;
      return;
    }
    if (id) reserved.add(id);
    // Walk transparent wrappers. Never call a component to guess its output.
    if (typeof type === "string" || type === Fragment) inspect(children);
  }
  inspect(nodes);
  return { nativeId, reserved };
}

function createFieldContext(value: ComputedRef<FieldAssociation>, nodes?: ComputedRef<VNode[]>) {
  const instanceId = useId();
  const child = shallowRef<{ owner: symbol; id: string; controlIsRoot: boolean }>();
  // Vue forwards caller attributes to the component root. When that root
  // wraps the control, its ID is reserved and cannot also label the input.
  const projected = computed(() => projectedIds(nodes?.value));
  const association = computed(() => {
    const field = value.value;
    const host = child.value;
    if (projected.value.reserved.has(field.controlId) ||
        (host && !host.controlIsRoot && host.id === field.controlId)) {
      return { ...field, controlId: field.controlId + "-" + instanceId + "-control" };
    }
    return field;
  });
  const fieldContext: FieldContext = {
    association,
    setChildId(owner, id, controlIsRoot) {
      const current = child.value;
      if (typeof id === "string" && id) {
        if (owner !== current?.owner || id !== current.id) {
          child.value = { owner, id, controlIsRoot };
        }
      } else if (owner === current?.owner) {
        child.value = undefined;
      }
    },
  };
  const fieldLabelTarget = computed(() => projected.value.nativeId ??
    (child.value?.controlIsRoot ? child.value.id : association.value.controlId));
  return { fieldContext, fieldLabelTarget };
}

export function useFieldAssociation(controlIsRoot = true):
  | ComputedRef<FieldAssociation>
  | undefined {
  const context = inject(FIELD_ASSOCIATION_KEY, undefined);
  if (!context) return undefined;
  // Attribute changes are observable in the update hook even though
  // useAttrs is not a ref.
  const attrs = useAttrs();
  const owner = Symbol();
  const sync = () => context.setChildId(owner, attrs.id, controlIsRoot);
  onMounted(sync);
  onUpdated(sync);
  onBeforeUnmount(() => context.setChildId(owner, undefined, controlIsRoot));
  return context.association;
}
