// scripts/addBeneficiariesSepolia.js
/*────────────────────────────────────────────────────────
  Add (or top-up) beneficiaries in your Base-Sepolia vaults.
  Run with: npx hardhat run scripts/addBeneficiariesSepolia.js --network baseSepolia
────────────────────────────────────────────────────────*/
require("dotenv").config();
const { ethers } = require("hardhat");

async function main() {
  const [admin] = await ethers.getSigners();

  // ─── Sepolia token & vault addresses ─────────────────────────────────
  const ADDR = {
    MANT    : "0x96c869aaCdE6Aba4E72e9D7B1fe5F81373c4Db7a",
    team    : "0x810570eF4D2da2954d13871Be4AfE4A6Dd3652bC",
    advisor : "0xf27a746ba239f9fd84E1F3f762Fd0eFBD97a44b8",
    vc      : "0x08E020572F6eC12E7CD5cF8232900EBD5A45DBE5",
  };

  // ─── which beneficiaries & their allocations (hard-code here) ────────
  const CONFIG = {
    team: {
      addresses: [
        "0x53e92EA00C69097ec140f7a05F0e12Da8749122F",
        "0xdC9A361b6A488479Ffc2E2e494Ee93edc6149B81"
      ],
      amounts: [
        ethers.parseUnits("500", 18),
        ethers.parseUnits("1500", 18)
      ]
    },
    advisor: {
      addresses: [
        "0x53e92EA00C69097ec140f7a05F0e12Da8749122F"
      ],
      amounts: [
        ethers.parseUnits("750", 18)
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

    // fetch & lowercase existing
    const existing = (await vault.getBeneficiaries()).map(a => a.toLowerCase());

    // filter out already-added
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

    // top-up if needed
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

  console.log("\n✅ addBeneficiariesSepolia finished\n");
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
