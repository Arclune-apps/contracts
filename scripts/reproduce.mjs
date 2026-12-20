// Rebuild src/ArcluneToken.sol with the pinned compiler and compare it with artifacts/ArcluneToken.json.
// Usage: npm ci && npm run reproduce        (exit code 0 = identical, 1 = different)
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

/** Compile with the exact settings of the deployed build: 0.8.26, optimizer 200 runs, EVM cancun. */
export function build() {
  const solc = require("solc");
  const source = readFileSync(join(root, "src/ArcluneToken.sol"), "utf8");
  const input = {
    language: "Solidity",
    sources: { "ArcluneToken.sol": { content: source } },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "cancun",
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object", "evm.deployedBytecode.immutableReferences"] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (out.errors ?? []).filter((e) => e.severity === "error");
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join("\n"));
  const c = out.contracts["ArcluneToken.sol"].ArcluneToken;
  // The runtime code with the immutable slots (creator, pair) zeroed: the same for every token.
  const runtime = Buffer.from(c.evm.deployedBytecode.object, "hex");
  const immutables = Object.values(c.evm.deployedBytecode.immutableReferences).flat().map(({ start, length }) => [start, length]);
  for (const [start, length] of immutables) runtime.fill(0, start, start + length);
  return {
    compiler: solc.version(),
    abi: c.abi,
    bytecode: `0x${c.evm.bytecode.object}`,
    runtimeLength: runtime.length,
    immutables,
    maskedRuntimeSha256: createHash("sha256").update(runtime).digest("hex"),
  };
}

export function compare(built, artifact) {
  const checks = {
    bytecode: built.bytecode === artifact.bytecode,
    abi: JSON.stringify(built.abi) === JSON.stringify(artifact.abi),
    runtimeLength: built.runtimeLength === artifact.runtimeLength,
    immutables: JSON.stringify(built.immutables) === JSON.stringify(artifact.immutables),
    maskedRuntimeSha256: built.maskedRuntimeSha256 === artifact.maskedRuntimeSha256,
  };
  return { checks, ok: Object.values(checks).every(Boolean) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const artifact = JSON.parse(readFileSync(join(root, "artifacts/ArcluneToken.json"), "utf8"));
  const built = build();
  const { checks, ok } = compare(built, artifact);
  console.log(`compiler  ${built.compiler}`);
  console.log(`sha256    ${built.maskedRuntimeSha256}`);
  for (const [name, same] of Object.entries(checks)) console.log(`${same ? "match   " : "DIFFERS "} ${name}`);
  console.log(ok ? "Reproduced: the source builds to the artifact." : "Not reproduced.");
  process.exit(ok ? 0 : 1);
}
