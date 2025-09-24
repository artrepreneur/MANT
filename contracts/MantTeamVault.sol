// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MantTeamVault is Ownable {
    IERC20 public immutable mant;
    uint256 public constant TEAM_ALLOCATION = 200_000_000 ether;

    uint256 public constant CLIFF = 180 days;
    uint256 public constant FIRST = 5;
    uint256 public constant QUARTER = 8;

    uint256 public start;
    uint256 public released;

    constructor(address _mant) Ownable() {
        mant = IERC20(_mant);
        start = block.timestamp + CLIFF;
    }

    function releasable() public view returns (uint256) {
        if (start == 0 || block.timestamp < start) return 0;
        uint256 pct = FIRST + (((block.timestamp - start) / 90 days) * QUARTER);
        if (pct > 100) pct = 100;
        return (TEAM_ALLOCATION * pct / 100) - released;
    }

    function release(address to) external onlyOwner {
        uint256 amt = releasable();
        require(amt > 0, "nothing releasable");
        released += amt;
        mant.transfer(to, amt);
    }
}