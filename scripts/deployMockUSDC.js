// scripts/deploy_mock_usdc.js
/* eslint-disable no-console */
require("dotenv").config();
const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying MockUSDC with:", deployer.address);

  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const initialSupply = ethers.parseUnits("1000000000", 6);
  const usdc = await MockUSDC.connect(deployer).deploy(initialSupply);
  await usdc.waitForDeployment();

  console.log("✅ MockUSDC deployed at:", usdc.target);
  console.log("   initial supply:", ethers.formatUnits(initialSupply, 6), "mUSDC");
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
