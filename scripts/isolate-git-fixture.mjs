import { execFileSync } from "node:child_process";

/**
 * A foreign Git fixture must select its own repository from cwd. Git hooks
 * export local repository variables; every subprocess in this test process
 * (including nested hooks and Node checkers) needs the same clean environment.
 * Ask the installed Git for its authoritative local-variable names. Failure
 * aborts before a fixture can mutate a repository.
 */
export function isolateGitFixture() {
  const names = execFileSync("git", ["rev-parse", "--local-env-vars"], {
    encoding: "utf8",
  }).trim().split(/\r?\n/);
  if (names.length === 0 || names.some(name => !/^GIT_[A-Z0-9_]+$/.test(name))) {
    throw new Error("Cannot determine Git local environment variables for fixture isolation");
  }
  for (const name of names) delete process.env[name];
}
