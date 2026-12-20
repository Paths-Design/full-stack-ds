const components = {
  OTP: { label: "رمز", fieldLabel: "رقم" },
  Select: { triggerLabel: "المدينة", searchLabel: "البحث" },
};
const catalog = JSON.stringify(components);
const extensions = { react: "tsx", vue: "vue", svelte: "svelte", angular: "ts", lit: "ts" };

function example(framework, name, omit, wrong, value) {
  const labelKeys = Object.keys(components[name]);
  const props = Object.fromEntries(Object.entries(components[name]).filter(([key]) => key !== omit));
  if (wrong) props[wrong] = value;
  if (name === "Select") props.options = [];
  const attrs = Object.entries(props).map(([key, value]) => {
    const expression = value === undefined ? "undefined" : JSON.stringify(value);
    if (typeof value === "string") return key + "=" + expression;
    if (framework === "angular") return "[" + key + ']="'+expression+'"';
    if (framework === "vue") return ":" + key + '="'+expression+'"';
    return key + "={" + expression + "}";
  }).join(" ");
  const tag = "<" + name + " " + attrs + " />";
  const source = 'import { ' + name + ' } from "@fsds/' + framework + '";\n' +
    'import { FsdsMessagesProvider } from "@fsds/' + framework + '";\n' +
    'const messages = ' + catalog + ';\n';
  if (framework === "react") return source + 'export const view = <FsdsMessagesProvider messages={messages}>\n' + tag + '\n</FsdsMessagesProvider>;\n';
  if (framework === "vue") return '<script setup lang="ts">\n' + source + '</script>\n<template><FsdsMessagesProvider :messages="messages">\n' + tag + '\n</FsdsMessagesProvider></template>\n';
  if (framework === "svelte") return '<script lang="ts">\n' + source + '</script>\n<FsdsMessagesProvider {messages}>\n' + tag + '\n</FsdsMessagesProvider>\n';
  if (framework === "angular") return [
    'import { Component } from "@angular/core";',
    'import { provideFsdsMessages } from "@fsds/angular";',
    'import { ' + name + 'Component } from "@fsds/angular";',
    '@Component({ standalone: true, imports: [' + name + 'Component],',
    'providers: [provideFsdsMessages(' + catalog + ')],',
    'template: `<fsds-' + name.toLowerCase() + ' ' + attrs + ' />` })',
    'export class Example {}',
  ].join("\n");
  // Lit templates and Object.assign do not type-check required properties.
  // Exercise the required fields of the installed class at a typed binding.
  if (framework === "lit") return [
    'import { ' + name + 'Element } from "@fsds/lit";',
    'import { setFsdsMessages } from "@fsds/lit";',
    'setFsdsMessages(' + catalog + ');',
    'type Bindings = Pick<' + name + 'Element, ' + [...labelKeys, ...(name === "Select" ? ["options"] : [])].map(key => JSON.stringify(key)).join(" | ") + '>;',
    'const bindings: Bindings = {' + Object.entries(props).map(([key, val]) =>
      JSON.stringify(key) + ': ' + (val === undefined ? 'undefined' : JSON.stringify(val))
    ).join(', ') + '};',
    'export const view = Object.assign(new ' + name + 'Element(), bindings);',
  ].join("\n");
  throw new Error("Unsupported type consumer " + framework);
}

export function providerCases(framework) {
  const cases = [];
  for (const [name, labels] of Object.entries(components)) {
    const add = (issue, key, source) => cases.push({
      file: [name, issue, key].filter(Boolean).join("-") + "." + extensions[framework],
      issue, key, source,
    });
    add("valid", null, example(framework, name));
    for (const key of Object.keys(labels)) {
      add("missing", key, example(framework, name, key));
      add("wrong", key, example(framework, name, null, key, 1));
      add("undefined", key, example(framework, name, null, key, undefined));
      add("null", key, example(framework, name, null, key, null));
    }
  }
  return cases;
}
