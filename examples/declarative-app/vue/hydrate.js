import "@fsds/tokens/tokens.css";
import "@fsds/vue/styles.css";
import "../shell.css";
import { application } from "./tree.js";
import { activate } from "../server/islands.js";
activate((root, tree, prefix, values) => application(tree, prefix, values).mount(root));
