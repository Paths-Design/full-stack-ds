import { renderToString } from "vue/server-renderer";
import { application } from "./tree.js";
export function render(tree, prefix) { return renderToString(application(tree, prefix)); }
