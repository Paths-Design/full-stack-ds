import { test } from "node:test";
import assert from "node:assert/strict";
import { runStages } from "./run.mjs";

async function exercise(refreshInventory, failStage) {
  const commands = [];
  const results = await runStages({
    label: "fixture",
    stageIds: ["generate-all", "godot-inventory", "root-tests"],
    sandboxRepo: "/unused",
    reportDir: "/unused/report",
    refreshInventory,
    commandRunner: async command => {
      commands.push(command.command);
      return { code: command.id === "fixture:" + failStage ? 1 : 0, logPath: command.logPath };
    },
  });
  return { commands, results };
}

test("baseline inventory drift stops the gates without rewriting bytes", async () => {
  const { commands, results } = await exercise(false, "godot-inventory");
  assert.equal(commands.length, 2);
  assert.deepEqual(commands[1], ["node", "packages/ds-codegen/dist/frameworks/godot/capabilities.js", ".", "--check"]);
  assert.equal(results.at(-1).code, 1);
  assert.equal(results.at(-1).stage, "godot-inventory");
});

test("mutants regenerate the inventory before executing semantic tests", async () => {
  const { commands, results } = await exercise(true);
  assert.equal(results.length, 3);
  assert.deepEqual(commands[0], ["pnpm", "run", "generate", "--", "--target=all"]);
  assert.deepEqual(commands[1], ["node", "packages/ds-codegen/dist/frameworks/godot/capabilities.js", ".", "--write"]);
  assert.deepEqual(commands[2], ["pnpm", "test"]);
});

test("generation and inventory failures retain failure status and stop execution", async () => {
  for (const [stage, length] of [["generate-all", 1], ["godot-inventory", 2]]) {
    const { commands, results } = await exercise(true, stage);
    assert.equal(commands.length, length);
    assert.equal(results.at(-1).code, 1);
    assert.equal(results.at(-1).stage, stage);
  }
});

test("semantic failures remain visible after refreshing inventory", async () => {
  const { results } = await exercise(true, "root-tests");
  assert.equal(results.at(-1).stage, "root-tests");
  assert.equal(results.at(-1).code, 1);
  assert.equal(results.at(-1).evidenceClass, "mixed-test");
});

test("restoration regenerates output and inventory in order", async () => {
  const commands = [];
  const results = await runStages({
    label: "fixture-restore",
    stageIds: ["generate-all", "godot-inventory"],
    sandboxRepo: "/unused",
    reportDir: "/unused/report",
    refreshInventory: true,
    commandRunner: async command => {
      commands.push(command.command);
      return { code: 0, logPath: command.logPath };
    },
  });
  assert.equal(results.length, 2);
  assert.deepEqual(commands.map(command => command.at(-1)), ["--target=all", "--write"]);
});
