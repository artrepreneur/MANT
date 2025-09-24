// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MultiVestingVault is Ownable {
    IERC20  public immutable token;
    uint256 public immutable cliff;       // seconds
    uint256 public immutable firstPct;    // e.g. 5 (%)
    uint256 public immutable quarterPct;  // e.g. 8 (%)

    struct Benef {
        uint256 totalAlloc;
        uint256 released;
        uint256 startDate;   // personal cliff start
    }

    mapping(address => Benef) public beneficiaries;
    address[] public benList;

    /* ------------------------------------------------------------ */
    /*                                    Events                    */
    /* ------------------------------------------------------------ */
    event BeneficiaryAdded(address indexed who, uint256 alloc);
    event NeedFunding(uint256 shortfall);            // ← NEW
    event Funded(uint256 amount);                    // amount just transferred
    event Released(address indexed to, uint256 amt);

    /* ------------------------------------------------------------ */
    /*                                    C’tor                     */
    /* ------------------------------------------------------------ */
    constructor(
        IERC20  _token,
        uint256 _cliffDays,
        uint256 _firstPct,
        uint256 _quarterPct
    ) Ownable() {
        token      = _token;
        cliff      = _cliffDays * 1 days;
        firstPct   = _firstPct;
        quarterPct = _quarterPct;
    }

    /* ------------------------------------------------------------ */
    /*                        1.  Add Beneficiaries                 */
    /* ------------------------------------------------------------ */
    function addBeneficiaries(
        address[] calldata who,
        uint256[] calldata allocs
    ) external onlyOwner {
        require(who.length == allocs.length, "len mismatch");

        for (uint i; i < who.length; ++i) {
            require(beneficiaries[who[i]].totalAlloc == 0, "exists");
            beneficiaries[who[i]] = Benef({
                totalAlloc: allocs[i],
                released:   0,
                startDate:  block.timestamp + cliff
            });
            benList.push(who[i]);
            emit BeneficiaryAdded(who[i], allocs[i]);
        }

        // --- Emit NeedFunding if the vault is now under-funded ----------
        uint256 need = totalAllocated();
        uint256 has  = token.balanceOf(address(this));
        if (need > has) emit NeedFunding(need - has);
    }

    /* ------------------------------------------------------------ */
    /*                       2.  Fund / Top-up                      */
    /* ------------------------------------------------------------ */
    function fund() external onlyOwner {
        uint256 need  = totalAllocated();
        uint256 has   = token.balanceOf(address(this));
        require(need > has, "already full");

        uint256 delta = need - has;
        token.transferFrom(msg.sender, address(this), delta);
        emit Funded(delta);
    }

    /* ------------------------------------------------------------ */
    /*                       3.  View helpers                       */
    /* ------------------------------------------------------------ */
    function totalAllocated() public view returns (uint256 sum) {
        for (uint i; i < benList.length; ++i) {
            sum += beneficiaries[benList[i]].totalAlloc;
        }
    }

    function releasable(address who) public view returns (uint256) {
        Benef storage b = beneficiaries[who];
        if (block.timestamp < b.startDate) return 0;

        uint256 pct = firstPct +
            ((block.timestamp - b.startDate) / 90 days) * quarterPct;
        if (pct > 100) pct = 100;

        uint256 vested = b.totalAlloc * pct / 100;
        return vested - b.released;
    }

    /* ------------------------------------------------------------ */
    /*                              4. Release                      */
    /* ------------------------------------------------------------ */
    function release() external {
        uint256 amt = releasable(msg.sender);
        require(amt > 0, "none due");

        beneficiaries[msg.sender].released += amt;
        token.transfer(msg.sender, amt);
        emit Released(msg.sender, amt);
    }

    /* ------------------------------------------------------------ */
    /*                         5.  Getters                          */
    /* ------------------------------------------------------------ */
    function getBeneficiaries() external view returns (address[] memory) {
        return benList;
    }
}
