import { createApp, h } from "vue";
import { Dialog, Text, Button, Toast } from "@fsds/vue";

export function mount(target, tree, close) {
  const toast = tree["fsds.Toast"];
  const dialog = tree["fsds.Dialog"];
  const onOpenChange = open => { if (!open) close(); };
  const app = createApp({ render() {
    if (toast) return h(Toast,{...toast.props,onOpenChange});
    const { children, ...props } = dialog.props;
    const body = children["fsds.Text"].props;
    const footer = dialog.slots.footer["fsds.Button"];
    return h(Dialog, {...props,onOpenChange}, {
      title: () => dialog.slots.title,
      default: () => h(Text,{variant:body.variant},()=>body.children),
      footer: () => h(Button,{variant:footer.props.variant,onClick:()=>close(footer.action)},()=>footer.props.children)
    });
  }});
  app.mount(target);
  return () => app.unmount();
}
