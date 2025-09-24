// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@uniswap/v3-periphery/contracts/interfaces/ISwapRouter.sol";

/// @title MantVaultMiner
/// @notice Sells MANT tokens for USDC at a fixed price, with admin-controlled toggles
contract MantVaultMiner is ReentrancyGuard, Ownable {
    IERC20 public immutable usdc;
    IERC20 public immutable mant;
    address public immutable admin;

    /// @dev pricePerMant = µUSDC amount (6-dec) needed to buy 1 MANT (18-dec)
    uint256 public pricePerMant = 15000; // 0.015 USDC = 15,000 µUSDC
    bool public saleActive = true;

    event Bought(address indexed buyer, uint256 usdcIn, uint256 mantOut);
    event SaleToggled(bool state);
    event PriceSet(uint256 price);

    constructor(address _usdc, address _mant, address _admin) Ownable() {
        usdc   = IERC20(_usdc);
        mant   = IERC20(_mant);
        admin  = _admin;
    }

    /// @notice Buy MANT by sending USDC
    /// @param usdcAmt Amount of USDC (6-dec) to spend (in µUSDC)
    function buyMant(uint256 usdcAmt) external nonReentrant {
        require(saleActive, "ICO closed");
        // calculate MANT out = (usdcAmt * 1e18) / pricePerMant
        uint256 mantOut = (usdcAmt * 1e18) / pricePerMant;
        require(mant.balanceOf(address(this)) >= mantOut, "empty");

        // transfer USDC from buyer directly to admin
        usdc.transferFrom(msg.sender, admin, usdcAmt);
        // transfer MANT from this contract to buyer
        mant.transfer(msg.sender, mantOut);

        emit Bought(msg.sender, usdcAmt, mantOut);
    }

    /// @notice Enable or disable the sale
    /// @param s New sale state
    function toggleSale(bool s) external {
        require(msg.sender == admin, "only admin");
        saleActive = s;
        emit SaleToggled(s);
    }

    /// @notice Update the price per MANT token
    /// @param p New price (µUSDC per MANT)
    function setPrice(uint256 p) external {
        require(msg.sender == admin, "only admin");
        pricePerMant = p;
        emit PriceSet(p);
    }

    /// @notice Prevent selling back to this contract
    function sellMant(uint256 /*_mantAmount*/) external pure {
        revert("Selling MANT tokens back to the contract is not allowed.");
    }
}