import "@fsds/tokens/tokens.css";
import "@fsds/svelte/styles.css";
import "../shell.css";
import { hydrate, flushSync } from "svelte";
import Tree from "./ServerTree.svelte";
import { activate } from "../server/islands.js";
activate((target, tree, prefix, existing) => {
  hydrate(Tree, { target, props: { tree, existing }, recover: false });
  flushSync();
});
