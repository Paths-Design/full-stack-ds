import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { installedIdentity } from "../web-release/qualification.mjs";
import { verifyBrowsers } from "./browser.mjs";

import { checkPeerTypes } from "./peer-types.mjs";

const [, , consumer, framework] = process.argv;
checkPeerTypes(consumer, framework);
const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
const installation = installedIdentity(lock, framework, execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim());
const [observation] = await verifyBrowsers({ repo: process.cwd(), consumer, framework, evidence: consumer });
writeFileSync(join(consumer, "browser-" + framework + ".json"), JSON.stringify({ ...observation, installation }, null, 2));
