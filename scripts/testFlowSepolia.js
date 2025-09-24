// scripts/testFlowSepolia.js
// quick sanity-check for the Base-Sepolia deployment
require("dotenv").config();
const { ethers } = require("hardhat");

/* ─ helpers ─ */
async function fmt(token, value) {
  return ethers.formatUnits(value, await token.decimals());
}
async function maybeTimeTravel(seconds) {
  try {
    await ethers.provider.send("evm_increaseTime", [seconds]);
    await ethers.provider.send("evm_mine", []);
    console.log(`⏩  time-travelled ${seconds/86400} days`);
  } catch {
    console.log("⏩  public RPC – time-travel skipped");
  }
}

async function main() {
  const [admin] = await ethers.getSigners();
  let   user    = (await ethers.getSigners())[1];
  if (!user) {
    console.log("• No secondary account – creating a throw-away wallet …");
    user = ethers.Wallet.createRandom().connect(ethers.provider);
    await admin.sendTransaction({ to: user.address, value: ethers.parseEther("0.02") });
    console.log("  ↳ funded new user:", user.address);
  }

  /* ─ deployed addresses ───────────────── */
  const addr = {
    USDC : "0xCF2350DE161D46624EAcFB942F4Adedb35818791",
    MANT : "0x96c869aaCdE6Aba4E72e9D7B1fe5F81373c4Db7a",
    MINER: "0x5E18FC77cD77BDBf1f87Ea39FA0389D9441baF8d",
    TEAM : "0x810570eF4D2da2954d13871Be4AfE4A6Dd3652bC",
  };

  /* ─ contract instances ───────────────── */
  const USDC  = await ethers.getContractAt("MockUSDC",       addr.USDC);
  const MANT  = await ethers.getContractAt("MANT",           addr.MANT);
  const miner = await ethers.getContractAt("MantVaultMiner", addr.MINER);
  const team  = await ethers.getContractAt("MultiVestingVault", addr.TEAM);

  console.log("\n=== Vault-Miner status ===");
  console.log(" saleActive:", await miner.saleActive());
  console.log(" price     :", (await miner.pricePerMant()).toString(), "µUSDC per MANT");
  console.log(" MANT stock:", await fmt(MANT, await MANT.balanceOf(addr.MINER)));

  console.log("\n=== 1) Mint USDC & Approve ===");
  const MINT = ethers.parseUnits("1000", 6);
  const BUY  = ethers.parseUnits("500",  6);
  await USDC.connect(admin).mint(user.address, MINT);
  await USDC.connect(user).approve(addr.MINER, BUY);

  console.log("--- USDC check ---");
  console.log(" user balance:", await fmt(USDC, await USDC.balanceOf(user.address)));
  console.log(" allowance   :", await fmt(USDC, await USDC.allowance(user.address, addr.MINER)));

  const mantOut = BUY * 10n**18n / (await miner.pricePerMant());
  console.log(" expected MANT:", await fmt(MANT, mantOut));

  console.log("\n=== 2) Buy MANT ===");
  await miner.connect(user).buyMant(BUY);
  console.log(" user MANT after buy:", await fmt(MANT, await MANT.balanceOf(user.address)));

  console.log("\n=== 3) Add to TeamVault ===");
  const alloc = ethers.parseUnits("1000", await MANT.decimals());
  const ben   = await team.beneficiaries(user.address);
  if (ben.totalAlloc === 0n) {
    await team.connect(admin).addBeneficiaries([user.address], [alloc]);
    console.log("  → added user with", await fmt(MANT, alloc), "MANT");
  }

  console.log("\n=== 4) Fund TeamVault if short ===");
  const need = await team.totalAllocated();
  const has  = await MANT.balanceOf(addr.TEAM);
  if (need > has) {
    const short = need - has;
    await MANT.connect(admin).approve(addr.TEAM, short);
    await team.connect(admin).fund();
    console.log("  → funded TeamVault with", await fmt(MANT, short), "MANT");
  } else {
    console.log("  → TeamVault already fully funded");
  }

  console.log("\n=== 5) Warp 200 days ===");
  await maybeTimeTravel(200 * 24 * 3600);

  console.log("\n=== 6) Release ===");
  const releasable = await team.releasable(user.address);
  console.log(" releasable for user:", await fmt(MANT, releasable));
  if (releasable > 0n) {
    await team.connect(user).release();
    console.log(" user MANT after release:", await fmt(MANT, await MANT.balanceOf(user.address)));
  } else {
    console.log(" nothing to release yet (cliff/vesting not met)");
  }

  console.log("\n✅ testFlowSepolia.js done\n");
}

main().catch(e => { console.error(e); process.exit(1); });
