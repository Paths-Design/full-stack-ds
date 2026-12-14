import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { checkedFile, integrity, readCandidate, requireThat, selectRelease, parseTag, authorizePublication, supportsReleaseNpm, publicationEnvironment } from "./candidate.mjs";
import { releasePackage } from "./release.mjs";
import { rehearseCandidate } from "./rehearsal.mjs";

function command(program, args, options = {}) {
  const result = spawnSync(program, args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, ...options });
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr || result.stdout}`);
  return result.stdout.trim();
}
function registryView(name, version, options) {
  const result = spawnSync("npm", ["view", `${name}@${version}`, "version", "dist.integrity", "--json", "--registry=https://registry.npmjs.org"], { encoding: "utf8", ...options });
  let value;
  try { value = JSON.parse(result.stdout); } catch { throw new Error("RELEASE_REGISTRY: npm returned an unreadable response"); }
  if (result.status !== 0) {
    if (value.error?.code === "E404") return null;
    throw new Error(`RELEASE_REGISTRY: ${value.error?.code ?? result.status}`);
  }
  return { version: value.version, integrity: value["dist.integrity"] };
}
function notesFor(id, version) {
  const text = readFileSync(`packages/ds-${id}/CHANGELOG.md`, "utf8");
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^## \\[${escaped}\\][^\\n]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m").exec(text)?.[1]?.trim() ?? "";
}
let publishDirectory;
try {
  const [action, manifestFile, tag] = process.argv.slice(2);
  requireThat(["verify", "rehearse", "publish"].includes(action) && manifestFile, "RELEASE_USAGE", "cli.mjs verify|rehearse|publish candidate.json [tag]");
  const manifestPath = resolve(manifestFile), root = dirname(manifestPath);
  const digest = createHash("sha256").update(readFileSync(manifestPath)).digest("hex");
  const candidate = readCandidate(manifestPath);
  const result = { commit: candidate.commit, candidateSha256: digest, packages: candidate.packages.map(row => ({ name: row.name, version: row.version, integrity: row.integrity })) };
  if (action === "rehearse") {
    requireThat(!tag, "RELEASE_USAGE", "local rehearsal takes a candidate manifest without a Git tag argument");
    result.rehearsal = await rehearseCandidate(candidate, root);
  }
  let selected;
  if (tag) {
    const id = parseTag(tag).id;
    const ancestry = spawnSync("git", ["merge-base", "--is-ancestor", candidate.commit, "refs/remotes/origin/main"]);
    selected = selectRelease(candidate, tag, {
      refType: process.env.GITHUB_REF_TYPE ?? "tag",
      commit: command("git", ["rev-parse", "HEAD"]),
      tagCommit: command("git", ["rev-parse", `refs/tags/${tag}^{commit}`]),
      onMain: ancestry.status === 0,
      sourceManifest: JSON.parse(readFileSync(`packages/ds-${id}/package.json`, "utf8")),
      notes: notesFor(id, parseTag(tag).version),
    });
    result.selected = selected.name;
  }
  if (action === "publish") {
    authorizePublication(selected, digest, process.env);
    let remoteTag = JSON.parse(command("gh", ["api", `repos/Paths-Design/full-stack-ds/git/ref/tags/${tag}`])).object;
    for (let depth = 0; remoteTag?.type === "tag" && depth < 4; depth++) remoteTag = JSON.parse(command("gh", ["api", `repos/Paths-Design/full-stack-ds/git/tags/${remoteTag.sha}`])).object;
    requireThat(remoteTag?.type === "commit" && remoteTag.sha === selected.commit, "RELEASE_MOVED_TAG", "live tag no longer identifies the approved candidate");
    requireThat(supportsReleaseNpm(command("npm", ["--version"])), "RELEASE_NPM", "OIDC distribution tags require npm >=11.21.0 on v11 or >=12.2.0 on v12");
    requireThat(process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN, "RELEASE_OIDC", "trusted publisher context absent");
    const env = publicationEnvironment(process.env);
    publishDirectory = mkdtempSync(join(tmpdir(), "fsds-publish-"));
    const npmrc = join(publishDirectory, "release.npmrc"), globalNpmrc = join(publishDirectory, "release-global.npmrc");
    writeFileSync(npmrc, "registry=https://registry.npmjs.org/\n", { mode: 0o600 });
    writeFileSync(globalNpmrc, "", { mode: 0o600 });
    env.NPM_CONFIG_USERCONFIG = npmrc;
    env.NPM_CONFIG_GLOBALCONFIG = globalNpmrc;
    const states = await releasePackage(selected, {
      view: (name, version) => registryView(name, version, { env, cwd: publishDirectory }),
      channel: async (name, channel) => {
        const response = spawnSync("npm", ["view", name, "dist-tags", "--json", "--registry=https://registry.npmjs.org"], { encoding: "utf8", env, cwd: publishDirectory });
        const value = JSON.parse(response.stdout);
        if (response.status !== 0) {
          requireThat(value.error?.code === "E404", "RELEASE_REGISTRY", `failed to inspect channel for ${name}`);
          return null;
        }
        return value[channel] ?? null;
      },
      publish: async row => {
        const archive = checkedFile(root, row.archive);
        requireThat(integrity(readFileSync(archive)) === row.integrity, "RELEASE_INTEGRITY", "archive changed after verification");
        command("npm", ["publish", archive, "--ignore-scripts", "--access", "public", "--provenance", "--tag", "fsds-candidate", "--registry=https://registry.npmjs.org"], { env, cwd: publishDirectory });
      },
      promote: async row => command("npm", ["dist-tag", "add", `${row.name}@${row.version}`, row.channel, "--registry=https://registry.npmjs.org"], { env, cwd: publishDirectory }),
      wait: async attempt => new Promise(resolveWait => setTimeout(resolveWait, 1000 * (attempt + 1))),
      githubRelease: async releaseTag => {
        const response = spawnSync("gh", ["api", `repos/${process.env.GITHUB_REPOSITORY}/releases/tags/${releaseTag}`], { encoding: "utf8" });
        if (response.status !== 0) {
          requireThat(/HTTP 404/.test(response.stderr), "RELEASE_GITHUB", "failed to inspect existing GitHub Release");
          return null;
        }
        const value = JSON.parse(response.stdout);
        return { commit: value.target_commitish, notes: value.body };
      },
      createRelease: async row => {
        const path = join(root, "release-notes.md");
        writeFileSync(path, row.notes);
        command("gh", ["release", "create", row.tag, "--target", row.commit, "--title", row.tag, "--notes-file", path, "--verify-tag", ...(row.channel === "next" ? ["--prerelease"] : [])]);
      },
    });
    result.states = states;
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(JSON.stringify({ error: error.message, states: error.states ?? [], tagDisposition: "preserved" }));
  process.exitCode = 1;
} finally {
  if (publishDirectory) rmSync(publishDirectory, { recursive: true, force: true });
}
