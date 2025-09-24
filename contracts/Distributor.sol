// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title Distributor
/// @notice Distributes MANT to six designated vaults in one transaction
contract Distributor is Ownable {
    /// @notice The MANT token being distributed
    IERC20 public immutable mant;

    /// @param _mant The address of the MANT token
    constructor(IERC20 _mant) {
        mant = _mant;
    }

    /**
     * @notice Distribute MANT to six vaults
     *
     * @param seedVault      Address of the seed+farm‐merged vault (MantVaultMiner)
     * @param seedAmt        Amount allocated to seedVault
     * @param dexVault       Address of the DEX vault
     * @param dexAmt         Amount allocated to dexVault
     * @param daoVault       Address of the DAO vault
     * @param daoAmt         Amount allocated to daoVault
     * @param teamVault      Address of the team vault
     * @param teamAmt        Amount allocated to teamVault
     * @param advisorVault   Address of the advisor vault
     * @param advisorAmt     Amount allocated to advisorVault
     * @param vcVault        Address of the VC vault
     * @param vcAmt          Amount allocated to vcVault
     */
    function distribute(
        address seedVault,    uint256 seedAmt,
        address dexVault,     uint256 dexAmt,
        address daoVault,     uint256 daoAmt,
        address teamVault,    uint256 teamAmt,
        address advisorVault, uint256 advisorAmt,
        address vcVault,      uint256 vcAmt
    ) external onlyOwner {
        require(seedVault    != address(0), "seedVault=0");
        require(dexVault     != address(0), "dexVault=0");
        require(daoVault     != address(0), "daoVault=0");
        require(teamVault    != address(0), "teamVault=0");
        require(advisorVault != address(0), "advisorVault=0");
        require(vcVault      != address(0), "vcVault=0");

        mant.transfer(seedVault,    seedAmt);
        mant.transfer(dexVault,     dexAmt);
        mant.transfer(daoVault,     daoAmt);
        mant.transfer(teamVault,    teamAmt);
        mant.transfer(advisorVault, advisorAmt);
        mant.transfer(vcVault,      vcAmt);
    }
}
