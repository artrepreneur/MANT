// scripts/export-compiler-input.js
const fs = require("fs");
const path = require("path");

const FQN = "contracts/MANT.sol:MANT";        // fully-qualified contract name
const OUT_DIR = path.join(__dirname, "..", "out");
const BUILD_INFO_DIR = path.join(__dirname, "..", "artifacts", "build-info");

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function containsContract(buildInfoJson, fqn) {
  const [sourcePath, contractName] = fqn.split(":");
  const output = buildInfoJson.output || {};
  const contracts = output.contracts || {};
  if (!contracts[sourcePath]) return false;
  return Object.prototype.hasOwnProperty.call(contracts[sourcePath], contractName);
}

function findBuildInfoJson(fqn) {
  const files = fs.readdirSync(BUILD_INFO_DIR).filter(f => f.endsWith(".json"));
  for (const file of files) {
    const p = path.join(BUILD_INFO_DIR, file);
    const j = JSON.parse(fs.readFileSync(p, "utf8"));
    if (containsContract(j, fqn)) return { path: p, json: j };
  }
  return null;
}

(function main() {
  ensureDir(OUT_DIR);

  if (!fs.existsSync(BUILD_INFO_DIR)) {
    console.error(`No build-info found at ${BUILD_INFO_DIR}. Did you run 'npx hardhat compile'?`);
    process.exit(1);
  }

  const found = findBuildInfoJson(FQN);
  if (!found) {
    console.error(`Couldn't find build-info that contains ${FQN}. Recompile and try again.`);
    process.exit(1);
  }

  const { path: buildInfoPath, json } = found;
  const compilerInput = json.input; // Standard JSON input
  // Try several places Hardhat stores version info
  const solcVersion =
    json.solcLongVersion || json.solcVersion || (json.compiler ? json.compiler.version : null) || "0.8.19";

  const outInputPath = path.join(OUT_DIR, "compiler-input.json");
  const outVersionPath = path.join(OUT_DIR, "compiler-version.txt");

  fs.writeFileSync(outInputPath, JSON.stringify(compilerInput, null, 2));
  fs.writeFileSync(outVersionPath, `${solcVersion}\n`);

  console.log("✔ Using build-info:", buildInfoPath);
  console.log("✔ Wrote:", outInputPath);
  console.log("✔ Wrote:", outVersionPath);
})();
