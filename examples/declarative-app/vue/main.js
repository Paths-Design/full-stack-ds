import { createApp, shallowRef } from "vue";
import { renderer, appView } from "./render.js";
import "@fsds/tokens/tokens.css";
import "@fsds/vue/styles.css";
import "../shell.css";
import { webSession } from "../web.mjs";
import { starters } from "../starters.mjs";

const state = shallowRef();
const session = webSession(value => { state.value = value; }, starters);

const render = renderer(state, session);

createApp({
  render() {
    return appView(state, render);
  },
}).mount("#app");
