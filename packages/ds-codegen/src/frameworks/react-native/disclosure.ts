import type { ComponentIR, DomNodeIR } from "../../ir.js";
import { getInteractiveItemPart, getRegionPart } from "../react/hook-source.js";

/** Lower the repeated toggle-item anatomy, retaining hidden panel state. */
export function emitDisclosure(ir: ComponentIR, renderChildren: (node: DomNodeIR) => string): string {
  const name = ir.name;
  const triggerPart = getInteractiveItemPart(ir);
  const regionPart = getRegionPart(ir);
  const channel = ir.behavior.normalizedChannels[0];
  const item = ir.dom?.children?.find(node => node.children?.some(child => child.part === regionPart?.name));
  const header = item?.children?.find(node => node.children?.some(child => child.part === triggerPart?.name));
  const trigger = header?.children?.find(node => node.part === triggerPart?.name);
  const region = item?.children?.find(node => node.part === regionPart?.name);
  const inner = region?.children?.[0];
  if (!channel?.defaultValueProp || !item?.part || !header?.part || !trigger?.part || !region?.part || !inner?.part ||
      !["type", "collapsible", "disabled"].every(key => ir.styledProps.some(prop => prop.name === key))) {
    throw new Error(`Unsupported repeated disclosure anatomy or channel for ${name}`);
  }
  const partName = (part: string) => name + part[0]!.toUpperCase() + part.slice(1);
  const Item = partName(item.part);
  const Trigger = partName(trigger.part);
  const Content = partName(region.part);
  const styles = `const theme = useFsdsTheme();
  const styles = useMemo(() => create${name}Styles(theme), [theme]);`;
  return `// @generated:start component
const [Provider, useDisclosure] = createCompoundContext<{
  disabled: boolean;
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
}>("${name}");

export function ${name}({
  ${channel.valueProp}: controlled, ${channel.defaultValueProp}: initial, ${channel.changeHandlerProp}: notify,
  type = "single", collapsible = false, disabled = false,
  children, style, testID, accessibilityLabel, accessibilityLabelledBy,
}: ${name}Props) {
  ${styles}
  const [local, setLocal] = useState<string | string[]>(initial ?? (type === "multiple" ? [] : ""));
  const current = controlled === undefined ? local : controlled;
  const isOpen = (key: string) => Array.isArray(current) ? current.includes(key) : current === key;
  function toggle(key: string) {
    if (disabled) return;
    let next: string | string[];
    if (type === "multiple") {
      const values = Array.isArray(current) ? current : [];
      next = values.includes(key) ? values.filter(value => value !== key) : [...values, key];
    } else {
      if (current === key && !collapsible) return;
      next = current === key ? "" : key;
    }
    if (controlled === undefined) setLocal(next);
    notify?.(next);
  }
  return (
    <Provider value={{ disabled, isOpen, toggle }}>
      <View style={[styles.root, style]} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityLabelledBy={accessibilityLabelledBy}>
        {renderTextChildren(children)}
      </View>
    </Provider>
  );
}

export interface ${Item}Props {
  children?: ReactNode;
  testID?: string;
}

export function ${Item}({ children, testID }: ${Item}Props) {
  useDisclosure();
  ${styles}
  return <View style={styles.${item.part}} testID={testID}>{renderTextChildren(children)}</View>;
}

export interface ${Trigger}Props extends ${Item}Props {
  value: string;
  accessibilityLabel?: string;
}

export function ${Trigger}({ value, children, testID, accessibilityLabel }: ${Trigger}Props) {
  const { disabled, isOpen, toggle } = useDisclosure();
  ${styles}
  return (
    <View style={styles.${header.part}}>
      <Pressable
        testID={testID}
        style={styles.${trigger.part}}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: isOpen(value), disabled }}
        disabled={disabled}
        onPress={() => toggle(value)}
      >
${renderChildren(trigger)}
      </Pressable>
    </View>
  );
}

export interface ${Content}Props extends ${Item}Props {
  value: string;
}

export function ${Content}({ value, children, testID }: ${Content}Props) {
  const { isOpen } = useDisclosure();
  const hidden = !isOpen(value);
  ${styles}
  return (
    <View
      testID={testID}
      style={[styles.${region.part}, hidden && { display: "none" }]}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      <View style={styles.${inner.part}}>{renderTextChildren(children)}</View>
    </View>
  );
}
// @generated:end`;
}
