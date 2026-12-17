import { serve } from "./http.mjs";
import { workspace } from "./account.mjs";
import { discover } from "../routes.mjs";

import { database, persistentSpace, profile } from "./store.mjs";
const input = discover();
const ref = process.env.TRAILBOOK_PROJECT;
const identity = ref && profile(ref);
const name = input.records.account.name;
const space = ref ? await persistentSpace(database(ref), identity, name) : workspace();
const code = ref ? undefined : space.issue(name);
const services = await Promise.all(["vue","svelte"].map((target, i) =>
  serve({ target, input, space, port: Number(process.argv[2] ?? 4173) + i })));
for (const service of services) console.log(service.url + "/session");
if (identity) console.log("Read the code from your private profile", identity.file);
else console.log("Local demo access code (private to this run)", code);
console.log("For SwiftUI set TRAILBOOK_SESSION to this code and launch --server", services[0].url);
