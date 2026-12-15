import { serve } from "./http.mjs";
import { workspace } from "./account.mjs";
import { discover } from "../routes.mjs";

const space = workspace();
const input = discover();
const code = space.issue(input.records.account.name);
const services = await Promise.all(["vue","svelte"].map((target, i) =>
  serve({ target, input, space, port: Number(process.argv[2] ?? 4173) + i })));
for (const service of services) console.log(service.url + "/session");
console.log("Local demo access code (private to this run)", code);
console.log("For SwiftUI set TRAILBOOK_SESSION to this code and launch --server", services[0].url);
