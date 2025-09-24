// scripts/testFlowLocal.js
// quick sanity-check: buy MANT → add user to TeamVault → top-up → warp → release
require("dotenv").config();
const { ethers } = require("hardhat");

async function main() {
  const [admin, user] = await ethers.getSigners();

  /* ─── deployed addresses on localhost ────────────────── */
  const USDC_ADDR        = "0x70f52D28abe4a0892e3daED979C735023Af7d3f5"; 
  const MANT_ADDR        = "0x3D92C115496437b9Ae8eCd49324004a320AF8907";
  const VAULT_MINER_ADDR = "0x7fa010d7617a479A979748397c9027F0a4D6c11f";
  const TEAM_VAULT_ADDR  = "0x56186c1e64ca8043DEF78d06Aff222212ea5df71";
  const ADVISOR_VAULT_ADDR = "0x056e4a859558a3975761abD7385506BC4D8a8E60";
  const VC_VAULT_ADDR      = "0x259435d8Df5171c5Cc48B6aF3F8578420be4bc99";

  /* ─── attach contracts ─────────────────────────────── */
  const USDC       = await ethers.getContractAt("MockUSDC",       USDC_ADDR);
  const MANT       = await ethers.getContractAt("MANT",           MANT_ADDR);
  const vaultMiner = await ethers.getContractAt("MantVaultMiner", VAULT_MINER_ADDR);
  const teamVault  = await ethers.getContractAt("MultiVestingVault", TEAM_VAULT_ADDR);
  const advisorVault = await ethers.getContractAt("MultiVestingVault", ADVISOR_VAULT_ADDR);
  const vcVault    = await ethers.getContractAt("MultiVestingVault", VC_VAULT_ADDR);

  console.log("\n=== 0) Vault-Miner sanity ===");
  console.log(" saleActive:", await vaultMiner.saleActive());
  console.log(" MANT stock:", ethers.formatEther(await MANT.balanceOf(VAULT_MINER_ADDR)));

  if (!(await vaultMiner.saleActive())) {
    await vaultMiner.connect(admin).toggleSale(true);
    console.log("  → toggled sale on");
  }

  console.log("\n=== 1) Buy some MANT ===");
  // mint & buy
  await USDC.connect(admin).mint(user.address, ethers.parseUnits("1000", 6));
  await USDC.connect(user).approve(VAULT_MINER_ADDR, ethers.parseUnits("500", 6));
  await vaultMiner.connect(user).buyMant(ethers.parseUnits("500", 6));
  console.log(" user MANT after buy:", ethers.formatEther(await MANT.balanceOf(user.address)));

  console.log("\n=== 2) Add to TeamVault ===");
  const alloc = ethers.parseUnits("1000", 18);
  const ben   = await teamVault.beneficiaries(user.address);
  if (ben.totalAlloc === 0n) {
    await teamVault.connect(admin).addBeneficiaries([user.address], [alloc]);
    console.log("  → added", ethers.formatEther(alloc), "MANT to user in TeamVault");
  } else {
    console.log("  → user already in TeamVault");
  }

  console.log("\n=== 3) Top-up TeamVault if needed ===");
  const need = await teamVault.totalAllocated();
  const has  = await MANT.balanceOf(TEAM_VAULT_ADDR);
  if (need > has) {
    const short = need - has;
    await MANT.connect(admin).approve(TEAM_VAULT_ADDR, short);
    await teamVault.connect(admin).fund();
    console.log("  → funded TeamVault with", ethers.formatEther(short), "MANT");
  } else {
    console.log("  → TeamVault already fully funded");
  }

  console.log("\n=== 4) Warp 200 days ===");
  await ethers.provider.send("evm_increaseTime", [200 * 24 * 3600]);
  await ethers.provider.send("evm_mine", []);

  console.log("\n=== 5) Release ===");
  const releasable = await teamVault.releasable(user.address);
  console.log(" releasable for user:", ethers.formatEther(releasable));
  if (releasable > 0n) {
    await teamVault.connect(user).release();
    console.log(" user MANT after release:", ethers.formatEther(await MANT.balanceOf(user.address)));
  } else {
    console.log(" nothing to release yet (cliff/vesting not met)");
  }

  console.log("\n✅ testFlowLocal.js done\n");
}

main().catch(e => { console.error(e); process.exit(1); });
