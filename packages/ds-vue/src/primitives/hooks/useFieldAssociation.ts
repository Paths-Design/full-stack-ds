import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  useAttrs,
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

interface FieldContext {
  association: ComputedRef<FieldAssociation>;
  setChildId(owner: symbol, id: unknown): void;
}

const FIELD_ASSOCIATION_KEY: InjectionKey<FieldContext> =
  Symbol("fsds-field-association");

export function provideFieldAssociation(
  value: ComputedRef<FieldAssociation>,
): ComputedRef<string> {
  const childId = shallowRef<string>();
  let current: symbol | undefined;
  provide(FIELD_ASSOCIATION_KEY, {
    association: value,
    setChildId(owner, id) {
      if (typeof id === "string" && id) {
        current = owner;
        childId.value = id;
      } else if (owner === current) {
        current = undefined;
        childId.value = undefined;
      }
    },
  });
  return computed(() => childId.value ?? value.value.controlId);
}

export function useFieldAssociation(controlIsRoot = true):
  | ComputedRef<FieldAssociation>
  | undefined {
  const context = inject(FIELD_ASSOCIATION_KEY, undefined);
  if (!context) return undefined;
  if (!controlIsRoot) return context.association;
  // A fallthrough ID overrides the native root binding. Attribute changes
  // are observable in the update hook even though useAttrs is not a ref.
  const attrs = useAttrs();
  const owner = Symbol();
  const sync = () => context.setChildId(owner, attrs.id);
  onMounted(sync);
  onUpdated(sync);
  onBeforeUnmount(() => context.setChildId(owner, undefined));
  return context.association;
}
