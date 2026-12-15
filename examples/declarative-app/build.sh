#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
node check.mjs
pnpm --filter @fsds/vue build
pnpm --filter @fsds/svelte build
pnpm --filter @fsds/declarative-vue build
pnpm --filter @fsds/declarative-svelte build
bash swift/build.sh
