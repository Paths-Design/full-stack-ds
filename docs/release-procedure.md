---
doc_id: REF-WEB-RELEASE-001
authority: reference
status: active
title: Web package release procedure
owner: "@darianrosebrook"
updated: 2026-12-25
---

# Web package releases

The release set contains iconography, tokens, React, Vue, Svelte, Angular and Lit under the @fsds scope. A package tag has the form fsds-react-v1.0.0 or fsds-react-v1.0.0-rc.1. Stable versions use latest and prereleases use next. Each package has its own version and changelog. Releases share a qualified candidate manifest and exact archive identities.

## Qualifying consumer evidence

For each supported framework and peer version, identify the source commit,
archive integrities, installed package versions, runner revision and browser.
Keep the failing input, expected effect and observed result together. Check
that the bundled implementation came from the installed package. A workspace
alias or a preview can hide an invalid published entry point.

A focused replay can isolate a repair. A release claim requires a complete
run for each required configuration against the same candidate. Never combine
passing rows from separate failed installations into a passing report.
Recheck the full set after integration, including the production build,
type diagnostics and the [observable consumer effects](architecture/consumer-projection-doctrine.md#prove-a-promise-at-the-point-of-use).
Treat missing, stale or contradictory evidence as an open check.

## Rehearsal and publication

Run node scripts/web-release/cli.mjs rehearse /absolute/path/candidate.json to exercise every package tag and retry using the actual candidate archives in a local registry simulation. This command needs no Git tags, main ancestry or publication approval and has no network adapter. Its JSON output records archive integrity and each simulated state. It does not establish public registry installation, authentication, provenance or GitHub execution.

Merge the complete candidate and versioned changelog sections to main. Run the Web release workflow manually on main to qualify all seven packages. The qualification job installs the pinned toolchain, runs the package consumer verifier and uploads fsds-web-candidate. Preserve the printed commit and candidateSha256 with the qualification evidence. A successful local rehearsal does not establish public registry authentication, OIDC provenance or GitHub environment protection.

Before the first public release, verify organization ownership, tag protection, Release environment approval rules, per-package npm authentication and trusted publisher settings. Each publisher needs direct publication and Allow npm dist-tag permissions. The workflow pins npm 11.21.3 for OIDC publication and distribution tag management. Dist-tag support requires npm 11.21.0 on v11 or 12.2.0 on v12, and the package permission is disabled by default. Configure the protected environment with FSDS_WEB_CANDIDATE_RUN_ID and FSDS_WEB_CANDIDATE_SHA256 from the approved qualification run. Set the repository variable FSDS_WEB_RELEASE_ENABLED and the matching Release environment variable to true only when public publication is authorized. Newly configured npm publisher connections have time-sensitive validation requirements. Check the current [npm publishing documentation](https://docs.npmjs.com/trusted-publishers/) during launch setup.

For an unpublished name, confirm that npm can authorize the first signed upload through the configured workflow. Organization membership alone does not establish that permission. If package settings are unavailable, hold the tag and obtain separate approval for a maintainer-authenticated first release of the exact qualified archive, including a provenance plan. Do not stage a new name as a test. [Staging can create a public placeholder](https://docs.npmjs.com/creating-and-publishing-private-packages/). For subsequent releases, bind the publisher to Paths-Design/full-stack-ds, release.yml and the Release environment. Configure it close to launch because npm requires a successful publish within two days of creating a trusted publisher connection.

Before creating any tag, verify the manifest digest against the approved workflow output and confirm review of the icon ownership records. Set CANDIDATE_COMMIT to the full commit field from that manifest. For example, after explicit release approval, run `git tag -a fsds-iconography-v1.0.0 "${CANDIDATE_COMMIT:?qualified SHA required}" -m "Release @fsds/iconography 1.0.0"` and verify the peeled tag commit matches the manifest before running `git push origin refs/tags/fsds-iconography-v1.0.0`. Publish iconography and tokens first. Then push each framework tag after required dependency versions are visible. Ordinary branch pushes and pull requests do not publish. The release job downloads the approved candidate, checks its identity and publishes its archive without rebuilding.

Publication is disabled by default. Preparation does not include setting these enablement variables, creating live tags or uploading packages. The exact protected GitHub tag event, live remote tag target, candidate commit, main ancestry, source manifest, versioned release notes and approved manifest digest are all required. The workflow preserves all tags, including refused candidates. Wait for a package release to finish before pushing another version of that same package. GitHub concurrency retains one running and one pending job per package.

New uploads use the holding tag fsds-candidate. After verifying the archive integrity, the workflow promotes to next or latest. The holding tag still exposes a public package version. After any attempted upload, inspect the registry before retrying. Matching archive integrity permits metadata repair. Different bytes for an existing version require a new version and candidate. The release process never overwrites a published version and preserves a newer channel while repairing an older matching GitHub Release. A failed GitHub Release creation can be repaired by rerunning the same tag against the same approved candidate.

A partial cohort remains partially published. Keep its candidate manifest and evidence, repair the failed package, and resume only with identical already-published archive identities. Changing any published package requires a new version. Final public acceptance requires downloading every published archive, comparing integrity, inspecting provenance, and installing all five documented web consumers from the public registry.
