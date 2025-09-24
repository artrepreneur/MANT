// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/governance/IGovernor.sol";
import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorTimelockControl.sol";
import "@openzeppelin/contracts/governance/utils/IVotes.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/governance/TimelockController.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MusagentDAO is
    Governor,
    GovernorSettings,
    GovernorCountingSimple,
    GovernorVotes,
    GovernorTimelockControl,
    Ownable
{
    IERC20 public lpToken;
    IERC20 public immutable daoToken;

    /* ───────────────────────── constructor ────────────────────────── */
    constructor(
        IVotes             _daoVotesToken,
        IERC20             _initialLpToken,
        TimelockController _timelock
    )
        Governor("MusagentDAO")
        GovernorSettings(1 /* delay */, 45_818 /* ≈1 week */, 0 /* threshold */)
        GovernorVotes(_daoVotesToken)
        GovernorTimelockControl(_timelock)
    {
        lpToken  = _initialLpToken;
        daoToken = IERC20(address(_daoVotesToken));
        transferOwnership(msg.sender);
    }

    /// @notice Change which LP token your DAO accepts (onlyOwner)
    function setLpToken(IERC20 newLp) external onlyOwner {
        lpToken = newLp;
    }

    /* ───────────────── helper: burn LP → mint DAO ─────────────────── */
    function depositLP(uint256 amount) external {
        require(amount > 0, "zero");
        lpToken.transferFrom(msg.sender, address(this), amount);
        daoToken.transfer(msg.sender, amount);
    }

    /* ─────────────────────── IGovernor hooks ──────────────────────── */
    function quorum(uint256)
        public
        view
        override(IGovernor)
        returns (uint256)
    {
        return (daoToken.totalSupply() * 52) / 1000;
    }

    function votingDelay()
        public
        view
        override(IGovernor, GovernorSettings)
        returns (uint256)
    { return super.votingDelay(); }

    function votingPeriod()
        public
        view
        override(IGovernor, GovernorSettings)
        returns (uint256)
    { return super.votingPeriod(); }

    function proposalThreshold()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    { return super.proposalThreshold(); }

    function state(uint256 id)
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (ProposalState)
    { return super.state(id); }

    function propose(
        address[] memory targets,
        uint256[] memory values,
        bytes[]  memory calldatas,
        string   memory description
    )
        public
        override(IGovernor, Governor)
        returns (uint256)
    { return super.propose(targets, values, calldatas, description); }

    function _execute(
        uint256 id,
        address[] memory t,
        uint256[] memory v,
        bytes[]  memory c,
        bytes32  h
    )
        internal
        override(Governor, GovernorTimelockControl)
    { super._execute(id, t, v, c, h); }

    function _cancel(
        address[] memory t,
        uint256[] memory v,
        bytes[]  memory c,
        bytes32  h
    )
        internal
        override(Governor, GovernorTimelockControl)
        returns (uint256)
    { return super._cancel(t, v, c, h); }

    function _executor()
        internal
        view
        override(Governor, GovernorTimelockControl)
        returns (address)
    { return super._executor(); }

    function supportsInterface(bytes4 id)
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (bool)
    { return super.supportsInterface(id); }
}
