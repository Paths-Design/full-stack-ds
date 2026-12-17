import { mount } from "svelte";
import "@fsds/tokens/tokens.css";
import "@fsds/svelte/styles.css";
import "../shell.css";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app") });
