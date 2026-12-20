import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { build, compare } from "../scripts/reproduce.mjs";

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const artifact = read("artifacts/ArcluneToken.json");
const legacy = read("artifacts/ArcluneToken.legacy.json");

test("the source rebuilds to the artifact byte for byte", () => {
  const { checks, ok } = compare(build(), artifact);
  assert.ok(ok, JSON.stringify(checks));
});

test("rebuilding twice gives the same hash", () => {
  assert.equal(build().maskedRuntimeSha256, build().maskedRuntimeSha256);
});

test("the ABI has no owner, mint, burn, pause, blacklist or tax function", () => {
  const names = artifact.abi.filter((x) => x.type === "function").map((x) => x.name);
  for (const bad of ["owner", "transferOwnership", "renounceOwnership", "mint", "burn", "pause", "unpause", "blacklist", "setTax", "setFee"]) {
    assert.ok(!names.includes(bad), `unexpected function ${bad}`);
  }
});

test("the ABI is the ERC-20 surface plus creator, pair and meta", () => {
  const names = artifact.abi.filter((x) => x.type === "function").map((x) => x.name).sort();
  assert.deepEqual(names, ["allowance", "approve", "balanceOf", "creator", "decimals", "meta", "name", "pair", "symbol", "totalSupply", "transfer", "transferFrom"]);
});

test("two immutable slots are masked: creator and pair", () => {
  assert.equal(artifact.immutables.length, 2);
  for (const [, length] of artifact.immutables) assert.equal(length, 32);
});

test("the artifact hash is 64 hex characters and not the legacy hash", () => {
  assert.match(artifact.maskedRuntimeSha256, /^[0-9a-f]{64}$/);
  for (const b of legacy) assert.notEqual(b.maskedRuntimeSha256, artifact.maskedRuntimeSha256);
});

test("legacy builds carry the fields Explore needs", () => {
  assert.ok(Array.isArray(legacy) && legacy.length > 0);
  for (const b of legacy) {
    assert.ok(Number.isInteger(b.runtimeLength));
    assert.ok(Array.isArray(b.immutables));
    assert.match(b.maskedRuntimeSha256, /^[0-9a-f]{64}$/);
  }
});
