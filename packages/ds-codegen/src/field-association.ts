import type { FieldAssociationProviderIR, NormalizedChannelIR } from "./ir.js";

/** Render provider values once so the actual control and the label agree. */
export function fieldProviderAdapter(
  provider: FieldAssociationProviderIR,
  read: (prop: string) => string,
  generated: string,
) {
  const { controlIdProp, controlNameProp, textChannel } = provider;
  const entries: string[] = [];
  const dependencies: string[] = [];
  let id = generated;
  if (controlNameProp) {
    const name = read(controlNameProp);
    dependencies.push(name);
    entries.push(`name: ${name},`);
    id = `(${name} ? ${name}.replace(/\\s+/g, "-") + "-" : "") + ${id}`;
  }
  if (controlIdProp) {
    const explicit = read(controlIdProp);
    dependencies.push(explicit);
    id = `${explicit} || ${id}`;
  }
  if (textChannel) {
    const value = read(textChannel.valueProp);
    const request = read(textChannel.changeHandlerProp);
    dependencies.push(value, request);
    entries.push(`value: ${value},`, `onChange: ${request},`);
    if (textChannel.defaultValueProp) {
      const initial = read(textChannel.defaultValueProp);
      dependencies.push(initial);
      entries.push(`defaultValue: ${initial},`);
    }
  }
  return { entries: [`controlId: ${id},`, ...entries], dependencies };
}

/** A child's own default opts it out of inherited controlled input. */
export function fieldTextAdapter(
  channel: NormalizedChannelIR,
  read: (prop: string) => string,
  association: string,
) {
  const value = read(channel.valueProp);
  const request = read(channel.changeHandlerProp);
  const initial = channel.defaultValueProp && read(channel.defaultValueProp);
  const inherited = initial ? `(${initial} === undefined ? ${association}?.value : undefined)` : `${association}?.value`;
  return {
    value: `${value} ?? ${inherited}`,
    initial: initial && `${initial} ?? ${association}?.defaultValue`,
    request: `next => { const child = ${request}; const owner = ${association}?.onChange; child?.(next); if (owner !== child) owner?.(next); }`,
  };
}
