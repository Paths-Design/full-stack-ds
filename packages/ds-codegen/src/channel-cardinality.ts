import type { ComponentContract, ContractChannel } from "./contract.js";
import type { ResolvedPropIR } from "./ir.js";

export type ChannelCardinality = NonNullable<ContractChannel["cardinality"]> & {
  defaultMode: string;
  itemType: string;
};

export function resolveCardinality(
  contract: ComponentContract, name: string, channel: ContractChannel, props: ResolvedPropIR[],
): ChannelCardinality {
  const { prop, single, multiple } = channel.cardinality!;
  function invalid(reason: string): never {
    throw new Error(`[CHANNEL_CARDINALITY] ${contract.name}.${name}: ${reason}`);
  }
  const get = (key: string) => props.find(p => p.name === key) ?? invalid(`unknown prop ${key}`);
  const mode = get(prop);
  const definition = contract.types?.[mode.type];
  const options = definition?.values;
  if (!single || !multiple || single === multiple || definition?.kind !== "union" ||
      options?.length !== 2 || !options.includes(single) || !options.includes(multiple)) {
    invalid(`${prop} must be a union of the two distinct modes`);
  }
  const defaultMode = options.find(value => JSON.stringify(value) === mode.defaultExpr);
  if (!defaultMode) invalid(`${prop} needs a declared mode as its default`);

  const arms = (channel.valueType ?? "").split("|").map(arm => arm.trim());
  const itemType = arms.find(arm => /^(string|number|boolean)$/.test(arm));
  if (!itemType || arms.length !== 2 || !arms.includes(itemType + "[]")) {
    invalid("valueType must pair a primitive with its array");
  }
  function matches(type: string) {
    const parts = type.split("|").map(arm => arm.trim());
    return parts.length === 2 && arms.every(arm => parts.includes(arm));
  }
  if (!matches(get(channel.value).type) ||
      (channel.defaultValue && !matches(get(channel.defaultValue).type))) {
    invalid("controlled and initial props must match the channel value");
  }
  const callback = /^\(\s*\w+\s*:\s*([^()]+)\)\s*=>\s*void$/.exec(get(channel.onChange).type);
  if (channel.callbackKind === "event" || !callback || !matches(callback[1]!)) {
    invalid("change handler must receive the channel value");
  }
  return { prop, single, multiple, defaultMode, itemType };
}

/** A conditional over the mode parameter distributes over dynamic mode unions. */
export function channelValueType(shape: ChannelCardinality, parameter: string): string {
  return `${parameter} extends ${JSON.stringify(shape.multiple)} ? ${shape.itemType}[] : ${shape.itemType}`;
}
