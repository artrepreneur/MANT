# Musagent Token (\$MANT) Launch on Base

## Requirements

* Node.js, npm
* Hardhat

## Installation

```bash
npm install
```

## Compile

```bash
npx hardhat compile --force
```

## Contract launch

### Local fork (for end‑to‑end testing)

```bash
# Spin up a local Hardhat node forked from Base mainnet (or Sepolia, etc.)
npx hardhat node --fork https://sepolia.base.org

# Deploy the full stack against the fork
npx hardhat run scripts/deploy_all.js --network localhost
```

### Base Sepolia testnet

```bash
npx hardhat run scripts/deploy_all.js --network baseSepolia
```

*(Swap `baseSepolia` for `base` (or any other network defined in **hardhat.config.js**) when you're ready for main‑net.)*
