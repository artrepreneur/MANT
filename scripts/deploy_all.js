/* eslint-disable no-console */
require("dotenv").config();
const { ethers, network } = require("hardhat");

/* ------------------------------------------------------------------ */
/* 0. ENV & CONSTANTS                                                 */
/* ------------------------------------------------------------------ */
const ADMIN      = (process.env.ADMIN || "").toLowerCase();          // deployer / governor
const USDC_ADDR  = process.env.USDC;                                 // MockUSDC you deployed
const TOTAL_MANT = ethers.parseEther("10000000000");                 // 10 B MANT

if (!ADMIN || ADMIN === "0x") throw new Error("Set ADMIN env var to your deploy key");

/* helper: nice tx logging -------------------------------------------------- */
async function send(label, txPromise) {
  const tx = await txPromise;
  await tx.wait();
  console.log(label, "→", tx.hash);
}

/* helper: get signer or impersonate --------------------------------------- */
async function getAdminSigner() {
  try {
    return await ethers.getSigner(ADMIN);
  } catch {
    console.log(`Impersonating ${ADMIN} on ${network.name}…`);
    await network.provider.request({ method: "hardhat_impersonateAccount", params: [ADMIN] });
    await network.provider.send("hardhat_setBalance", [
      ADMIN,
      ethers.parseEther("100").toString(),
    ]);
    return await ethers.getSigner(ADMIN);
  }
}

/* ------------------------------------------------------------------ */
/* 1. MAIN                                                            */
/* ------------------------------------------------------------------ */
async function main() {
  const admin = await getAdminSigner();

/* ────────────────────────────────────────────────────────────────────
   1) MANT token
   ────────────────────────────────────────────────────────────────── */
  const MANT = await ethers.getContractFactory("MANT");
  const mant = await MANT.connect(admin).deploy(ADMIN);
  await mant.waitForDeployment();
  console.log("MANT                  :", mant.target);
  await send("delegate MANT to self", mant.connect(admin).delegate(ADMIN));

/* ────────────────────────────────────────────────────────────────────
   2) Distributor (one-shot, then locked)
   ────────────────────────────────────────────────────────────────── */
  const Distributor = await ethers.getContractFactory("Distributor");
  const distributor = await Distributor.connect(admin).deploy(mant.target);
  await distributor.waitForDeployment();
  console.log("Distributor           :", distributor.target);
  await send("fund distributor", mant.connect(admin).transfer(distributor.target, TOTAL_MANT));

/* ────────────────────────────────────────────────────────────────────
   3) Vaults
   ────────────────────────────────────────────────────────────────── */
  /* 3a) MantVaultMiner (seed + farm merged) */
  const MantVaultMiner = await ethers.getContractFactory("MantVaultMiner");
  const vaultMiner     = await MantVaultMiner
      .connect(admin)
      .deploy(USDC_ADDR, mant.target, ADMIN);
  await vaultMiner.waitForDeployment();
  console.log("MantVaultMiner        :", vaultMiner.target);

  /* 3b) MantDexVault (liquidity mining rewards) */
  const MantDexVault = await ethers.getContractFactory("MantDexVault");
  const dexVault     = await MantDexVault
      .connect(admin)
      .deploy(mant.target, USDC_ADDR, ADMIN);
  await dexVault.waitForDeployment();
  console.log("MantDexVault          :", dexVault.target);

  /* 3c) Vesting vaults (team, advisors, VC) */
  const Vesting = await ethers.getContractFactory("MultiVestingVault");
  const teamVault    = await Vesting.connect(admin).deploy(mant.target, 180, 5, 8);
  const advisorVault = await Vesting.connect(admin).deploy(mant.target, 180, 5, 8);
  const vcVault      = await Vesting.connect(admin).deploy(mant.target, 180, 5, 8);
  await Promise.all([
    teamVault.waitForDeployment(),
    advisorVault.waitForDeployment(),
    vcVault.waitForDeployment(),
  ]);
  console.log("TeamVault             :", teamVault.target);
  console.log("AdvisorVault          :", advisorVault.target);
  console.log("VCVault               :", vcVault.target);

  /* NOTE ▶ we **do not call fund() here**.
           ▶ vaults will be topped-up *after* beneficiaries are added. */

/* ────────────────────────────────────────────────────────────────────
   4) Timelock + on-chain DAO
   ────────────────────────────────────────────────────────────────── */
  const Timelock = await ethers.getContractFactory("TimelockController");
  const timelock = await Timelock.connect(admin)
      .deploy(86_400, [ADMIN], [ADMIN], ADMIN); // 24 h min-delay
  await timelock.waitForDeployment();
  console.log("TimelockController    :", timelock.target);

  const MusagentDAO = await ethers.getContractFactory("MusagentDAO");
  const dao = await MusagentDAO.connect(admin)
      .deploy(mant.target, mant.target, timelock.target);
  await dao.waitForDeployment();
  console.log("MusagentDAO           :", dao.target);

  await send("grant PROPOSER_ROLE",
    timelock.grantRole(await timelock.PROPOSER_ROLE(), dao.target));
  await send("grant EXECUTOR_ROLE",
    timelock.grantRole(await timelock.EXECUTOR_ROLE(), ethers.ZeroAddress));
  await send("revoke TIMELOCK_ADMIN_ROLE",
    timelock.revokeRole(await timelock.TIMELOCK_ADMIN_ROLE(), ADMIN));
  console.log("→ Timelock wired");

/* ────────────────────────────────────────────────────────────────────
   5) One-shot distribution of MANT from Distributor
   ────────────────────────────────────────────────────────────────── */
  const e = ethers.parseEther;   // shorthand
  await send("distribute MANT",
    distributor.connect(admin).distribute(
      vaultMiner.target,    e("5200000000"),  // seed + farm merged
      dexVault.target,      e("4000000000"),  // DEX incentives
      dao.target,           e("520000000"),   // DAO treasury
      teamVault.target,     e("200000000"),   // team vesting
      advisorVault.target,  e("40000000"),    // advisor vesting
      vcVault.target,       e("40000000")     // VC vesting
    ));

/* ────────────────────────────────────────────────────────────────────
   6) Sanity-check & relinquish Distributor ownership
   ────────────────────────────────────────────────────────────────── */
  const left = await mant.balanceOf(distributor.target);
  if (left !== 0n) throw new Error(`Distributor still holds ${ethers.formatEther(left)} MANT!`);

  await send("renounce distributor", distributor.connect(admin).renounceOwnership());

  console.log("✅ Deployed & initial distribution complete on", network.name);
}

main().catch((e) => { console.error(e); process.exit(1); });
