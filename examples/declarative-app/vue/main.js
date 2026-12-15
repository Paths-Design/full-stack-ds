import { createApp, h, nextTick, reactive, ref } from "vue";
import { Stack, Text, Field, Input, Switch, Button, Divider } from "@fsds/vue";
import "@fsds/tokens/tokens.css";
import "@fsds/vue/styles.css";
import "./shell.css";

const app = __APP_DOCUMENT__;
const pages = new Map(app.pages.map(page => [page.name, page.tree]));
const current = ref(app.start);
const values = reactive(new Map());

function navigate(name) {
  current.value = name;
  nextTick(() => {
    document.querySelector("main").focus();
    window.scrollTo(0, 0);
  });
}

function render(node) {
  const [[type, body]] = Object.entries(node);
  const { children, ...props } = body.props ?? {};
  const update = value => values.set(props.name, value);
  switch (type) {
    case "fsds.Stack":
      return h(Stack, props, () => children.map(render));
    case "fsds.Text":
      return h(Text, { ...props, as: props.variant === "headline" ? "h1" : "p" }, () => children);
    case "fsds.Button":
      return h(Button, { ...props, onClick: () => navigate(body.goto) }, () => children);
    case "fsds.Field":
      return h(Field, props, {
        label: () => body.slots.label,
        control: () => render(body.slots.control),
      });
    case "fsds.Input":
      return h(Input, { ...props, value: values.get(props.name) ?? "", onChange: update });
    case "fsds.Switch":
      return h(Switch, {
        name: props.name, checked: values.get(props.name) ?? props.defaultChecked, onChange: update,
      });
    case "fsds.Divider":
      return h(Divider);
    default:
      throw Error("Unsupported component " + type);
  }
}

document.title = app.title;
createApp({ render: () => h("section", { key: current.value }, [render(pages.get(current.value))]) }).mount("#app");
