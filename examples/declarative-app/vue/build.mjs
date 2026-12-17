import { buildWeb } from "../build-web.mjs";
import { starterPlugin, starters } from "../starters.mjs";
await buildWeb("Trailbook.html", [starterPlugin], starters);
