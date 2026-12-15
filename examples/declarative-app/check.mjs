import { readFileSync } from "node:fs";
import { validate } from "./validate.mjs";

validate(JSON.parse(readFileSync(new URL("./app.json", import.meta.url))));
