import { requireThat } from "./candidate.mjs";

// npm versions and tags are reconciled independently so a retry can repair metadata.
export async function releasePackage(selected, adapter) {
  const states = [];
  const record = state => states.push({ state, name: selected.name, version: selected.version, integrity: selected.integrity });
  try {
  record("verified");
  for (const [name, version] of Object.entries(selected.dependencies)) {
    const remote = await adapter.view(name, version);
    requireThat(remote?.version === version && selected.dependencyIntegrities?.[name] && remote.integrity === selected.dependencyIntegrities[name], "RELEASE_DEPENDENCY", `missing or different published ${name}@${version}`);
  }
  let remote = await adapter.view(selected.name, selected.version);
  requireThat(!remote || remote.integrity === selected.integrity, "RELEASE_CONFLICT", "published bytes differ from candidate");
  const channel = await adapter.channel(selected.name, selected.channel);
  requireThat(remote || !channel || channel === selected.version || compareVersions(channel, selected.version) < 0, "RELEASE_CHANNEL", "refusing a channel downgrade");
  if (!remote) {
    record("publish_attempted");
    let uploadError;
    try { await adapter.publish(selected); } catch (error) { uploadError = error; }
    for (let attempt = 0; attempt < 4; attempt++) {
      remote = await adapter.view(selected.name, selected.version);
      if (remote) break;
      await adapter.wait(attempt);
    }
    if (!remote) {
      const error = new Error(`RELEASE_UNCERTAIN: preserve ${selected.tag} and reconcile registry before retry${uploadError ? ` (${uploadError.message})` : ""}`);
      error.states = states;
      throw error;
    }
    requireThat(remote.integrity === selected.integrity, "RELEASE_CONFLICT", "registry bytes differ after publication");
  } else record("existing_archive_verified");
  record("registry_verified");
  const current = await adapter.channel(selected.name, selected.channel);
  if (current && compareVersions(current, selected.version) > 0) record("newer_channel_preserved");
  else {
    if (current !== selected.version) {
      await adapter.promote(selected);
      record("channel_promoted");
    }
    requireThat(await adapter.channel(selected.name, selected.channel) === selected.version, "RELEASE_CHANNEL", "channel did not converge");
  }
  const existingRelease = await adapter.githubRelease(selected.tag);
  if (existingRelease) {
    requireThat(existingRelease.commit === selected.commit && existingRelease.notes === selected.notes, "RELEASE_GITHUB_CONFLICT", "existing GitHub Release differs");
  } else await adapter.createRelease(selected);
  record("complete");
  return states;
  } catch (error) {
    error.states ??= states;
    throw error;
  }
}

export function compareVersions(a, b) {
  const split = value => { const [core, ...rest] = value.split("-"); return [core.split(".").map(Number), rest.join("-").split(".").filter(Boolean)]; };
  const [ac, ap] = split(a), [bc, bp] = split(b);
  requireThat(ac.length === 3 && bc.length === 3 && [...ac, ...bc].every(Number.isSafeInteger), "RELEASE_CHANNEL", "channel has invalid version");
  for (let i = 0; i < 3; i++) if (ac[i] !== bc[i]) return Math.sign(ac[i] - bc[i]);
  if (!ap.length || !bp.length) return ap.length === bp.length ? 0 : ap.length ? -1 : 1;
  for (let i = 0; i < Math.max(ap.length, bp.length); i++) {
    if (ap[i] === undefined || bp[i] === undefined) return ap[i] === undefined ? -1 : 1;
    if (ap[i] === bp[i]) continue;
    const an = /^\d+$/.test(ap[i]), bn = /^\d+$/.test(bp[i]);
    return an && bn ? Math.sign(Number(ap[i]) - Number(bp[i])) : an !== bn ? an ? -1 : 1 : ap[i] < bp[i] ? -1 : 1;
  }
  return 0;
}
