import { readFileSync } from "node:fs";
import { checkedFile, integrity, packages, parseTag, requireThat } from "./candidate.mjs";
import { releasePackage } from "./release.mjs";

// This adapter has no registry credentials, network transport or command runner.
export async function rehearseCandidate(candidate, root) {
  const registry = new Map(), channels = new Map(), github = new Map(), releases = [];
  const adapter = {
    view: async (name, version) => registry.get(`${name}@${version}`) ?? null,
    channel: async (name, channel) => channels.get(`${name}/${channel}`) ?? null,
    publish: async selected => {
      const observed = integrity(readFileSync(checkedFile(root, selected.archive)));
      requireThat(observed === selected.integrity, "REHEARSAL_INTEGRITY", "archive changed during rehearsal");
      registry.set(`${selected.name}@${selected.version}`, { version: selected.version, integrity: observed });
      channels.set(`${selected.name}/fsds-candidate`, selected.version);
    },
    promote: async selected => channels.set(`${selected.name}/${selected.channel}`, selected.version),
    wait: async () => {},
    githubRelease: async tag => github.get(tag) ?? null,
    createRelease: async selected => github.set(selected.tag, { commit: selected.commit, notes: selected.notes }),
  };
  for (const id of packages) {
    const row = candidate.packages.find(item => item.name === `@fsds/${id}`);
    const tag = `fsds-${id}-v${row.version}`;
    const dependencyIntegrities = Object.fromEntries(Object.keys(row.dependencies).map(name => [name, candidate.packages.find(item => item.name === name).integrity]));
    const selected = { ...row, ...parseTag(tag), tag, commit: candidate.commit, dependencyIntegrities, notes: `Local archive rehearsal for ${row.name}@${row.version}.` };
    const states = await releasePackage(selected, adapter);
    const retry = await releasePackage(selected, adapter);
    requireThat(retry.some(item => item.state === "existing_archive_verified") && !retry.some(item => item.state === "publish_attempted"), "REHEARSAL_RETRY", "identical retry attempted another upload");
    releases.push({ tag, name: row.name, archive: row.archive, integrity: row.integrity, states, retry });
  }
  return { mode: "local-rehearsal", publicPublication: false, commit: candidate.commit, releases, registryChannels: Object.fromEntries(channels) };
}
