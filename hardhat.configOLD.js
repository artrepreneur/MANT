require("@nomicfoundation/hardhat-toolbox");
//require("dotenv").config();
require("dotenv").config({ quiet: true })

module.exports = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      },
      viaIR: true           // <— enable the IR-based codegen
    }
  },
  networks: {
    baseSepolia: {
      url: process.env.BASE_SEPOLIA_RPC,
      accounts: [process.env.PRIVATE_KEY]
    },
    baseMainnet: {
      url: process.env.BASE_MAINNET_RPC,
      accounts: [process.env.PRIVATE_KEY]
    }
  },
  etherscan: {
    apiKey: process.env.BASESCAN_API_KEY
  }
};
