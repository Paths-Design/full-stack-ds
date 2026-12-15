import { createSSRApp, h } from "vue";
import { Dialog, Field, Input } from "@fsds/vue";

export function application() {
  return createSSRApp({
    render: () => h(Dialog, { defaultOpen: true, dismissible: true }, {
      title: () => "Planner",
      default: () => h(Field, { name: "time" }, {
        label: () => "Departure", control: () => h(Input, { name: "time" }),
      }),
    }),
  });
}
