// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev 6-decimal ERC20 to simulate USDC
contract MockUSDC is ERCx20 {
    constructor(uint256 initialSupply) ERC20("Mock USD Coin", "mUSDC") {
        _mint(msg.sender, initialSupply);
    }

    /// @dev USDC has 6 decimals, not 18
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @notice Convenience for tests: anyone can mint more
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}