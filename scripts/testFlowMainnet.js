// scripts/testFlowMainnet.js
// quick sanity-check for Base Mainnet deployment
require("dotenv").config();
const { ethers } = require("hardhat");

/* ─ helpers ─ */
async function fmt(token, value) {
  return ethers.formatUnits(value, await token.decimals());
}
async function maybeTimeTravel(sec) {
  try {
    await ethers.provider.send("evm_increaseTime", [sec]);
    await ethers.provider.send("evm_mine", []);
    console.log(`⏩  time-traveled ${sec/86400} days`);
  } catch {
    console.log("⏩  public RPC – time-travel skipped");
  }
}

async function main() {
  const signers = await ethers.getSigners();
  const admin   = signers[0];
  let   user    = signers[1];
  if (!user) {
    console.log("• No secondary account – spinning up a throw-away wallet …");
    user = ethers.Wallet.createRandom().connect(ethers.provider);
    await admin.sendTransaction({ to: user.address, value: ethers.parseEther("0.02") });
    console.log("  ↳ funded new user:", user.address);
  }

  /* ─ deployed addresses ───────────────────────── */
  const ADDR = {
    USDC   : "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    MANT   : "0x627316Af8007Ce81D3965700125141f6d69B4Cc3",
    MINER  : "0xDa4CD771e77B1d6a919d1d75b958aFE4548095CB",
    TEAM   : "0x959f7b034a135acA6F8C746146Ccf9b7BF423D78",
    ADVISOR: "0xd191B50888dB04b1fF209eD8becFA86Bf2F7CeAe",
    VC     : "0xF3Cc2E82FBF3E0C2415CbF1a8588763978E704A9",
  };

  /* ─ contract instances ───────────────────────── */
  const USDC  = await ethers.getContractAt("IERC20",           ADDR.USDC);
  const MANT  = await ethers.getContractAt("MANT",             ADDR.MANT);
  const miner = await ethers.getContractAt("MantVaultMiner",   ADDR.MINER);
  const team  = await ethers.getContractAt("MultiVestingVault", ADDR.TEAM);

  console.log("\n=== Vault-Miner status ===");
  console.log(" saleActive :", await miner.saleActive());
  console.log(" price      :", (await miner.pricePerMant()).toString(), "µUSDC per MANT");
  console.log(" MANT stock :", await fmt(MANT, await MANT.balanceOf(ADDR.MINER)));

  if (!(await miner.saleActive())) {
    await miner.connect(admin).toggleSale(true);
    console.log("  → toggled sale on");
  }

  console.log("\n=== 1) Attempt buyMant (if user has real USDC) ===");
  const BUY     = ethers.parseUnits("500", 6);
  const userBal = await USDC.balanceOf(user.address);
  if (userBal.gte(BUY)) {
    await USDC.connect(user).approve(ADDR.MINER, BUY);
    await miner.connect(user).buyMant(BUY);
    console.log(" user MANT after buy:", await fmt(MANT, await MANT.balanceOf(user.address)));
  } else {
    console.log(" ⚠️  user USDC balance too low, skipping buyMant");
  }

  console.log("\n=== 2) Add to TeamVault ===");
  const alloc = ethers.parseUnits("1000", await MANT.decimals());
  const ben   = await team.beneficiaries(user.address);
  if (ben.totalAlloc === 0n) {
    await team.connect(admin).addBeneficiaries([user.address], [alloc]);
    console.log("  → added user with", await fmt(MANT, alloc), "MANT");
  }

  console.log("\n=== 3) Fund TeamVault if needed ===");
  const need = await team.totalAllocated();
  const has  = await MANT.balanceOf(ADDR.TEAM);
  if (need.gt(has)) {
    const short = need.sub(has);
    await MANT.connect(admin).approve(ADDR.TEAM, short);
    await team.connect(admin).fund();
    console.log("  → funded TeamVault with", await fmt(MANT, short), "MANT");
  } else {
    console.log("  → TeamVault already fully funded");
  }

  console.log("\n=== 4) Warp 200 days ===");
  await maybeTimeTravel(200 * 24 * 3600);

  console.log("\n=== 5) Release ===");
  const releasable = await team.releasable(user.address);
  console.log(" releasable for user:", await fmt(MANT, releasable));
  if (releasable.gt(0)) {
    await team.connect(user).release();
    console.log(" user MANT after release:", await fmt(MANT, await MANT.balanceOf(user.address)));
  } else {
    console.log(" nothing to release yet (cliff/vesting not met)");
  }

  console.log("\n✅ testFlowMainnet.js done\n");
}

main().catch(e => { console.error(e); process.exit(1); });
