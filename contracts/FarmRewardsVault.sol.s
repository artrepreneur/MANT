// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract FarmRewardsVault is Ownable {
    IERC20 public immutable token;
    address public distributor;

    event RewardsReleased(uint256 amt, address to);
    event DistributorSet(address who);

    constructor(IERC20 _token, address admin) Ownable() {
        token = _token;
        if (admin != owner()) {
            transferOwnership(admin);
        }
    }

    modifier onlyDistributor() {
        require(msg.sender == distributor, "not distributor");
        _;
    }

    function setDistributor(address d) external onlyOwner {
        distributor = d;
        emit DistributorSet(d);
    }

    function release(uint256 amt, address to) external onlyDistributor {
        require(token.balanceOf(address(this)) >= amt, "insufficient");
        token.transfer(to, amt);
        emit RewardsReleased(amt, to);
    }
}