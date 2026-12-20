const components = {
  OTP: { label: "رمز", fieldLabel: "رقم" },
  Select: { triggerLabel: "المدينة", searchLabel: "البحث" },
  Alert: { dismissLabel: "إغلاق التنبيه" },
  AlertNotice: { dismissLabel: "إخفاء الملاحظة" },
  Avatar: { name: "ليلى" },
  Breadcrumbs: { ariaLabel: "مسار التنقل" },
  Calendar: { previousMonthLabel: "الشهر السابق", nextMonthLabel: "الشهر التالي" },
  Carousel: { label: "الصور", roleDescription: "معرض صور", rotationStartLabel: "تشغيل", rotationStopLabel: "إيقاف", slideRoleDescription: "شريحة", slidePositionLabel: "{index} من {count}", previousSlideLabel: "السابقة", nextSlideLabel: "التالية", chooseSlideLabel: "اختيار الشريحة" },
  Chip: { dismissLabel: "حذف العنصر" },
  CodeBlock: { code: "const count = 2;" },
  CodeSnippet: { text: "npm test" },
  Command: { placeholder: "ابحث عن أمر", searchLabel: "بحث", emptyMessage: "لا توجد نتائج", label: "الأوامر" },
  Details: { summary: "المزيد من المعلومات" },
  Dialog: { closeLabel: "إغلاق الحوار" },
  Field: { name: "city" },
  Icon: { name: "star" },
  Image: { alt: "مدينة على البحر" },
  Markdown: { content: "## مقدمة" },
  NavTree: { label: "مجلدات" },
  PageNavigator: { label: "الصفحات", pageLabel: "الصفحة", previousLabel: "السابق", nextLabel: "التالي", commitLabel: "انتقال", pageCountLabel: "من {count}" },
  Pagination: { label: "التنقل بين الصفحات" },
  Postcard: { postId: "abc", timestamp: "2031-03-09T00:00:00Z", postLabel: "منشور {name}", likesLabel: "{count} إعجابات", repliesLabel: "{count} ردود", repostsLabel: "{count} مشاركات" },
  RadioGroup: { name: "region" },
  Sheet: { closeLabel: "إغلاق اللوحة" },
  ShowMore: { showMoreLabel: "عرض المزيد", showLessLabel: "عرض أقل" },
  Shuttle: { availableLabel: "المتاح", selectedLabel: "المختار", addLabel: "إضافة", removeLabel: "إزالة" },
  Table: { contentLabel: "البيانات" },
  Toast: { regionLabel: "الإشعارات", dismissLabel: "إخفاء الإشعار" },
  Truncate: { expandText: "توسيع", collapseText: "طي" },
  Walkthrough: { label: "جولة", nextLabel: "التالي", skipText: "تخطي", skipLabel: "تخطي الجولة", previousText: "السابق", previousStepLabel: "الخطوة السابقة" },
};
const requiredProps = {
  CodeBlock: { language: "javascript" },
  Postcard: {
    author: { name: "ليلى", handle: "layla", avatar: "/avatar.png" },
    stats: { likes: 1, replies: 2, reposts: 3 },
  },
  RadioGroup: { options: [] },
  Select: { options: [] },
};

// Public message keys may differ from the directly required property.
const catalogProps = {
  Calendar: { previousMonth: "previousMonthLabel", nextMonth: "nextMonthLabel" },
  Postcard: { likes: "likesLabel", replies: "repliesLabel", reposts: "repostsLabel" },
  Toast: { dismiss: "dismissLabel" },
  Walkthrough: { skip: "skipText", skipTour: "skipLabel", previous: "previousText", previousStep: "previousStepLabel" },
  Carousel: { rotationStart: "rotationStartLabel", rotationStop: "rotationStopLabel", slidePosition: "slidePositionLabel", previousSlide: "previousSlideLabel", nextSlide: "nextSlideLabel", chooseSlide: "chooseSlideLabel" },
  Shuttle: { add: "addLabel", remove: "removeLabel" },
  Dialog: { close: "closeLabel" },
  Sheet: { close: "closeLabel" },
  PageNavigator: { pageCount: "pageCountLabel" },
};
function providerCatalog(name) {
  const messages = { ...components[name] };
  for (const [key, prop] of Object.entries(catalogProps[name] ?? {})) {
    messages[key] = components[name][prop];
  }
  return JSON.stringify({ [name]: messages });
}
const extensions = { react: "tsx", vue: "vue", svelte: "svelte", angular: "ts", lit: "ts" };

function example(framework, name, omit, wrong, value) {
  const catalog = providerCatalog(name);
  const extra = requiredProps[name] ?? {};
  const labelKeys = [...Object.keys(components[name]), ...Object.keys(extra)];
  const props = Object.fromEntries(Object.entries(components[name]).filter(([key]) => key !== omit));
  if (wrong) props[wrong] = value;
  Object.assign(props, extra);
  const attrs = Object.entries(props).map(([key, value]) => {
    const expression = value === undefined ? "undefined" : JSON.stringify(value);
    if (typeof value === "string" && framework !== "svelte" && framework !== "angular") return key + "=" + expression;
    const escaped = expression.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    if (framework === "angular") return "[" + key + ']="' + escaped + '"';
    // vue-tsc parses the binding as TypeScript. Keep JSON quotes literal.
    if (framework === "vue") return ":" + key + "='" + expression.replaceAll("&", "&amp;").replaceAll("'", "&#39;") + "'";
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
    'template: `<fsds-' + name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase() + ' ' + attrs + ' />` })',
    'export class Example {}',
  ].join("\n");
  // Lit templates and Object.assign do not type-check required properties.
  // Exercise the required fields of the installed class at a typed binding.
  if (framework === "lit") return [
    'import { ' + name + 'Element } from "@fsds/lit";',
    'import { setFsdsMessages } from "@fsds/lit";',
    'setFsdsMessages(' + catalog + ');',
    'type Bindings = Pick<' + name + 'Element, ' + labelKeys.map(key => JSON.stringify(key)).join(" | ") + '>;',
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
