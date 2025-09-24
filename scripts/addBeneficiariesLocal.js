#!/usr/bin/env node
// npx hardhat run scripts/addBeneficiariesLocal.js --network localhost
// scripts/addBeneficiariesLocal.js
require("dotenv").config();
const { ethers } = require("hardhat");

async function main() {
  const [admin, alice, bob] = await ethers.getSigners();

  // ─── local fork addresses ────────────────────────────
  const ADDR = {
    MANT: "0x3D92C115496437b9Ae8eCd49324004a320AF8907",
    team:  "0x56186c1e64ca8043DEF78d06Aff222212ea5df71",
    advisor:"0x056e4a859558a3975761abD7385506BC4D8a8E60",
    vc:    "0x259435d8Df5171c5Cc48B6aF3F8578420be4bc99",
  };

  // define exactly who and how much to add
  const batch = [
    {
      key:           "team",
      beneficiaries: [alice.address, bob.address],
      amounts:        ["1000", "2000"], // in whole MANT
    },
    {
      key:           "advisor",
      beneficiaries: [admin.address],   // example
      amounts:        ["1500"],
    },
    // …add vc if desired
  ];

  const mant   = await ethers.getContractAt("MANT", ADDR.MANT);
  const vaults = {
    team:    await ethers.getContractAt("MultiVestingVault", ADDR.team),
    advisor: await ethers.getContractAt("MultiVestingVault", ADDR.advisor),
    vc:      await ethers.getContractAt("MultiVestingVault", ADDR.vc),
  };

  for (const { key, beneficiaries, amounts } of batch) {
    const vault = vaults[key];
    console.log(`\n🏦  Adding to ${key} vault`);

    // fetch existing and lowercase for comparison
    const existing = (await vault.getBeneficiaries()).map(a => a.toLowerCase());
    const toAddAddrs = [];
    const toAddAmts  = [];

    for (let i = 0; i < beneficiaries.length; i++) {
      const addr = beneficiaries[i].toLowerCase();
      if (!existing.includes(addr)) {
        toAddAddrs.push(beneficiaries[i]);
        toAddAmts.push(ethers.parseUnits(amounts[i], 18));
      } else {
        console.log(`   • ${beneficiaries[i]} already exists, skipping`);
      }
    }

    if (toAddAddrs.length > 0) {
      await (await vault.connect(admin).addBeneficiaries(toAddAddrs, toAddAmts)).wait();
      toAddAddrs.forEach((a, i) =>
        console.log(`   • added ${a} → ${amounts[i]} MANT`)
      );
    } else {
      console.log("   ✓ nothing new to add");
    }

    // top-up if the vault is under-funded
    const need = await vault.totalAllocated();         // BigInt
    const have = await mant.balanceOf(ADDR[key]);      // BigInt
    if (need > have) {
      const delta = need - have;
      await mant.connect(admin).approve(ADDR[key], delta);
      await (await vault.connect(admin).fund()).wait();
      console.log(`   ✓ funded extra ${ethers.formatEther(delta)} MANT`);
    } else {
      console.log("   ✓ vault already fully funded");
    }
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
