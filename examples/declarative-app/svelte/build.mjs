import { svelte } from "@sveltejs/vite-plugin-svelte";
import { buildWeb } from "../build-web.mjs";
await buildWeb("Trailbook-Svelte.html", [svelte()]);
