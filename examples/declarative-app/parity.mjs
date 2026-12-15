import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const directory = process.env.TRAILBOOK_CAPTURE;
assert(directory, "Supply TRAILBOOK_CAPTURE containing fresh native and browser captures");
const source = JSON.parse(readFileSync(new URL("./app.json", import.meta.url)));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [mode, palette] of Object.entries(source.themes)) {
    const server = process.argv.includes("--server");
    const routes = server ? ["detail"] : ["home", "sorted", "filtered", ...source.items.map(item => "trail-" + item.id)];
    for (const route of routes) {
      const name = server ? (mode === "day" ? "detail" : "night") : mode + "-" + route;
      const images = [server ? "native-" : "", "vue-", "svelte-"].map(prefix =>
        readFileSync(join(directory, prefix + name + ".png")).toString("base64"));
      const results = await page.evaluate(async ({ images, palette }) => {
        const frames = await Promise.all(images.map(async data => {
          const img = new Image();
          img.src = "data:image/png;base64," + data;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = 640;
          canvas.height = Math.round(img.height * 640 / img.width);
          const context = canvas.getContext("2d");
          context.drawImage(img, 0, 0, canvas.width, canvas.height);
          return context.getImageData(0, 0, canvas.width, canvas.height);
        }));
        // Compare connected vertical bands of solid token color. Ignore text antialiasing.
        function bands(frame, hex) {
          const rgb = hex.match(/[a-f0-9]{2}/gi).map(part => parseInt(part, 16));
          const runs = [];
          for (let y = 0; y < frame.height; y++) {
            let count = 0;
            for (let x = 0; x < frame.width; x++) {
              const offset = (y * frame.width + x) * 4;
              if (rgb.every((channel, i) => Math.abs(channel - frame.data[offset + i]) <= 3)) count++;
            }
            if (count < 20) continue;
            if (runs.at(-1)?.[1] === y - 1) runs.at(-1)[1] = y;
            else runs.push([y, y]);
          }
          return runs.filter(([top, bottom]) => bottom - top > 8);
        }
        return Object.fromEntries(["accent", "surface", "sky"].map(key =>
          [key, frames.map(frame => bands(frame, palette[key]))]));
      }, { images, palette });
      console.log(name, JSON.stringify(results));
      for (const [token, [native, ...targets]] of Object.entries(results)) for (const web of targets) {
        assert(native.length && native.length === web.length, name + " " + token + " bands");
        native.flat().forEach((edge, i) => {
          assert(Math.abs(edge - web.flat()[i]) <= 8, name + " " + token + " edge " + i);
        });
      }
    }
  }
} finally {
  await browser.close();
}
