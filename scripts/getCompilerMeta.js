const hre = require("hardhat");
const cbor = require("cbor");

// Helper: read and decode the CBOR metadata at the end of deployed bytecode
function parseMetadata(hex) {
  const buf = Buffer.from(hex.slice(2), "hex");
  const len = (buf[buf.length - 2] << 8) | buf[buf.length - 1];
  const cborData = buf.slice(buf.length - 2 - len, buf.length - 2);
  return cbor.decodeAllSync(cborData)[0];
}

async function main() {
  const addr = process.env.MANT_ADDR;
  const deployed = await hre.ethers.provider.getCode(addr);

  console.log("Deployed bytecode length:", deployed.length);

  try {
    const meta = parseMetadata(deployed);
    console.log("\n=== Decoded metadata ===");
    console.log(JSON.stringify(meta, null, 2));
  } catch (e) {
    console.error("Failed to parse metadata:", e.message);
  }
}

main().catch(console.error);
