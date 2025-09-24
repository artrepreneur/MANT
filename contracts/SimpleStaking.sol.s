// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./FarmRewardsVault.sol";

contract SimpleStaking is ReentrancyGuard, Ownable {
    IERC20 public immutable lpToken;
    IERC20 public immutable rewardToken;
    FarmRewardsVault public immutable farmVault;

    uint256 public accRewardPerShare;
    uint256 public constant ACC_PRECISION = 1e12;

    struct UserInfo {
        uint256 amount;
        uint256 rewardDebt;
    }
    mapping(address => UserInfo) public userInfo;

    constructor(
        address _lpToken,
        address _rewardToken,
        address _farmVault
    ) {
        lpToken      = IERC20(_lpToken);
        rewardToken  = IERC20(_rewardToken);
        farmVault    = FarmRewardsVault(_farmVault);
    }

    function totalStaked() public view returns (uint256) {
        return lpToken.balanceOf(address(this));
    }

    /// @notice Pull exactly `rewardAmount` from the FarmRewardsVault, then accrue it
    function updatePool(uint256 rewardAmount) public {
        // snapshot old reward‐token balance
        uint256 before = rewardToken.balanceOf(address(this));

        // ask the farm vault for exactly rewardAmount more
        farmVault.distributeRewards(rewardAmount);

        // now only the difference is "new rewards"
        uint256 after = rewardToken.balanceOf(address(this));
        uint256 newRewards = after - before;  // will == rewardAmount

        // accrue only if there's something staked
        uint256 staked = totalStaked();
        if (newRewards > 0 && staked > 0) {
            accRewardPerShare += (newRewards * ACC_PRECISION) / staked;
        }
    }

    function stake(uint256 amount) external {
        // no longer automatically harvest from staked tokens
        updatePool(0);

        UserInfo storage u = userInfo[msg.sender];
        // pay any pending
        uint256 pending = (u.amount * accRewardPerShare) / ACC_PRECISION - u.rewardDebt;
        if (pending > 0) {
            rewardToken.transfer(msg.sender, pending);
        }

        // pull in the LP tokens
        lpToken.transferFrom(msg.sender, address(this), amount);
        u.amount += amount;
        u.rewardDebt = (u.amount * accRewardPerShare) / ACC_PRECISION;
    }

    function withdraw(uint256 amount) public {
        updatePool(0);

        UserInfo storage u = userInfo[msg.sender];
        require(u.amount >= amount, "withdraw: wrong amount");

        uint256 pending = (u.amount * accRewardPerShare) / ACC_PRECISION - u.rewardDebt;
        if (pending > 0) {
            rewardToken.transfer(msg.sender, pending);
        }

        if (amount > 0) {
            u.amount -= amount;
            lpToken.transfer(msg.sender, amount);
        }
        u.rewardDebt = (u.amount * accRewardPerShare) / ACC_PRECISION;
    }

    /// @notice Harvest & unstake in one go
    function exit() external nonReentrant {
        withdraw(userInfo[msg.sender].amount);
    }
}
