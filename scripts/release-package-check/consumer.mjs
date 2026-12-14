import { verifyBrowsers } from "./browser.mjs";

const [, , consumer, framework] = process.argv;
await verifyBrowsers({ repo: process.cwd(), consumer, framework, evidence: consumer });
