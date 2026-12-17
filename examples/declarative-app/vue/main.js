import { createApp, h, shallowRef } from "vue";
import { renderer } from "./render.js";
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
    const { style, mode, current, status, tree } = state.value;
    return h("div", { style, "data-theme": mode }, [
      h("section", { key: current }, [
        status && h("div", { role: "status" }, status), render(tree),
      ]),
    ]);
  },
}).mount("#app");
