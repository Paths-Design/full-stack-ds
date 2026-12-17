import { render as ssr } from "svelte/server";
import Tree from "./ServerTree.svelte";
export function render(tree, prefix) { return ssr(Tree, { props: { tree }, idPrefix: prefix }).body; }
