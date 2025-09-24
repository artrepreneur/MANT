// scripts/compareBytecode.js
const hre = require("hardhat");

function stripMetadata(bytecode) {
  if (!bytecode || bytecode === "0x") return bytecode;
  const hex = bytecode.startsWith("0x") ? bytecode.slice(2) : bytecode;
  if (hex.length < 4) return bytecode.startsWith("0x") ? bytecode : "0x" + hex;
  const metaLenBytes = parseInt(hex.slice(-4), 16);
  const metaLenHex = metaLenBytes * 2;
  const without = hex.slice(0, hex.length - metaLenHex);
  return "0x" + without;
}

function patchImmutables(localHex, deployedHex, immutableReferences) {
  let a = (localHex.startsWith("0x") ? localHex.slice(2) : localHex).toLowerCase();
  const d = (deployedHex.startsWith("0x") ? deployedHex.slice(2) : deployedHex).toLowerCase();
  for (const [key, ranges] of Object.entries(immutableReferences || {})) {
    for (const { start, length } of ranges) {
      const i = start * 2;
      const n = length * 2;
      if (i + n > a.length || i + n > d.length) continue;
      a = a.slice(0, i) + d.slice(i, i + n) + a.slice(i + n);
    }
  }
  return "0x" + a;
}

/**
 * Fallback: copy long "zero islands" from deployed into local.
 * We consider a zero island as >= 64 hex chars (32 bytes) of 0s.
 * This is conservative and only patches places where local==0…0 and deployed!=0…0.
 */
function patchZeroIslands(localHex, deployedHex, minIslandLen = 64) {
  let a = (localHex.startsWith("0x") ? localHex.slice(2) : localHex).toLowerCase();
  const d = (deployedHex.startsWith("0x") ? deployedHex.slice(2) : deployedHex).toLowerCase();

  const zero = "0".repeat(minIslandLen);
  let idx = 0;
  while (true) {
    const pos = a.indexOf(zero, idx);
    if (pos === -1) break;

    // extend to full island
    let start = pos;
    let end = pos + minIslandLen;
    while (start > 0 && a[start - 1] === "0") start--;
    while (end < a.length && a[end] === "0") end++;

    // only patch if deployed has non-zero bytes in the same region
    const depSlice = d.slice(start, end);
    if (/[1-9a-f]/.test(depSlice)) {
      a = a.slice(0, start) + depSlice + a.slice(end);
    }

    idx = end; // continue after this island
  }
  return "0x" + a;
}

function firstDiff(a, b) {
  const ax = a.startsWith("0x") ? a.slice(2) : a;
  const bx = b.startsWith("0x") ? b.slice(2) : b;
  const limit = Math.min(ax.length, bx.length);
  for (let i = 0; i < limit; i++) {
    if (ax[i] !== bx[i]) return i;
  }
  if (ax.length !== bx.length) return limit;
  return -1;
}

async function main() {
  const addr = process.env.MANT_ADDR;
  if (!addr) throw new Error("Set MANT_ADDR=0x...");

  const deployed = (await hre.ethers.provider.getCode(addr)).toLowerCase();
  const artifact = await hre.artifacts.readArtifact("MANT");
  const local = artifact.deployedBytecode.toLowerCase();

  console.log("\nDeployed bytecode length:", deployed.length);
  console.log("Local bytecode length   :", local.length);

  const depNoMeta = stripMetadata(deployed);
  const locNoMeta = stripMetadata(local);
  console.log("Stripped deployed length:", depNoMeta.length);
  console.log("Stripped local length   :", locNoMeta.length);

  // Log immutable ranges so we can confirm what HH exposes
  const imm = artifact.immutableReferences || {};
  const immCount = Object.values(imm).reduce((n, arr) => n + arr.length, 0);
  console.log("Immutable refs groups   :", Object.keys(imm).length, "ranges:", immCount);
  if (immCount) {
    for (const [k, ranges] of Object.entries(imm)) {
      ranges.forEach(({ start, length }) => {
        console.log(`  - ${k} @ byte[${start}..${start + length})  (hex[${start * 2}..${start * 2 + length * 2}))`);
      });
    }
  }

  // 1) patch immutables
  let patched = patchImmutables(locNoMeta, depNoMeta, imm);
  let match = depNoMeta === patched;
  console.log("Match after immutables? ", match);

  if (!match) {
    // 2) fallback: patch zero islands
    const patchedIslands = patchZeroIslands(patched, depNoMeta, 64);
    const finalMatch = depNoMeta === patchedIslands;
    console.log("Match after zero-islands?", finalMatch);

    const pos = firstDiff(depNoMeta, finalMatch ? patchedIslands : patched);
    if (pos >= 0) {
      const a = (depNoMeta.startsWith("0x") ? depNoMeta.slice(2) : depNoMeta);
      const b = (finalMatch ? patchedIslands : patched).slice(2);
      console.log("First diff at position", pos);
      console.log("Deployed snippet:", a.slice(pos, pos + 64));
      console.log("Local   snippet:", b.slice(pos, pos + 64));
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
