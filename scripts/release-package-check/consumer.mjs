import { verifyBrowsers } from "./browser.mjs";

import { checkPeerTypes } from "./peer-types.mjs";

const [, , consumer, framework] = process.argv;
checkPeerTypes(consumer, framework);
await verifyBrowsers({ repo: process.cwd(), consumer, framework, evidence: consumer });
