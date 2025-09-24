// scripts/addBeneficiariesMainnet.js
/*────────────────────────────────────────────────────────
  Add (or top-up) beneficiaries in your Mainnet vaults.
  Run with: npx hardhat run scripts/addBeneficiariesSepolia.js --network baseMainnet
────────────────────────────────────────────────────────*/
require("dotenv").config();
const { ethers } = require("hardhat");

async function main() {
  const [admin] = await ethers.getSigners();

  // ─── Mainnet token & vault addresses ─────────────────────────────────
  const ADDR = {
    USDC    : "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    MANT    : "0x627316Af8007Ce81D3965700125141f6d69B4Cc3",
    team    : "0x959f7b034a135acA6F8C746146Ccf9b7BF423D78",
    advisor : "0xd191B50888dB04b1fF209eD8becFA86Bf2F7CeAe",
    vc      : "0xF3Cc2E82FBF3E0C2415CbF1a8588763978E704A9",
  };

  // ─── which beneficiaries & their allocations (hard-code here) ────────
  const CONFIG = {
    team: {
      addresses: [
        "0x70882Ed6Ca1d27F8AE8e8910dA103Ce46E1cA923"
      ],
      amounts: [
        ethers.parseUnits("200000", 18)
      ]
    },
    advisor: {
      addresses: [
        "0x70882Ed6Ca1d27F8AE8e8910dA103Ce46E1cA923"
      ],
      amounts: [
        ethers.parseUnits("50000", 18)
      ]
    },
    vc: {
      addresses: [
        // add VC addresses
      ],
      amounts: [
        // add VC allocations
      ]
    }
  };

  const mant = await ethers.getContractAt("MANT", ADDR.MANT);

  for (const vaultName of ["team","advisor","vc"]) {
    const cfg    = CONFIG[vaultName];
    const vault  = await ethers.getContractAt("MultiVestingVault", ADDR[vaultName]);
    console.log(`\n🏦  Adding to ${vaultName} vault (${ADDR[vaultName]})`);

    const existing = (await vault.getBeneficiaries()).map(a => a.toLowerCase());
    const toAddAddrs = [];
    const toAddAmts  = [];
    for (let i = 0; i < cfg.addresses.length; i++) {
      const a = cfg.addresses[i];
      if (!existing.includes(a.toLowerCase())) {
        toAddAddrs.push(a);
        toAddAmts.push(cfg.amounts[i]);
      } else {
        console.log(`   • ${a} already exists, skipping`);
      }
    }

    if (toAddAddrs.length) {
      await (await vault.connect(admin).addBeneficiaries(toAddAddrs, toAddAmts)).wait();
      toAddAddrs.forEach((a,i)=>
        console.log(`   • added ${a} → ${ethers.formatUnits(toAddAmts[i],18)} MANT`)
      );
    } else {
      console.log("   ✓ no new beneficiaries to add");
    }

    const need = await vault.totalAllocated();
    const have = await mant.balanceOf(vault.target);
    if (need > have) {
      const delta = need - have;
      await mant.connect(admin).approve(vault.target, delta);
      await (await vault.connect(admin).fund()).wait();
      console.log(`   ✓ funded vault with ${ethers.formatUnits(delta,18)} MANT`);
    } else {
      console.log("   ✓ vault already full");
    }
  }

  console.log("\n✅ addBeneficiariesMainnet finished\n");
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
