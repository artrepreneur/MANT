// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@uniswap/v3-periphery/contracts/interfaces/ISwapRouter.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MantDexVault is Ownable {
    IERC20 public immutable mant;
    IERC20 public immutable usdt;
    ISwapRouter public router;
    address public burn = address(0);

    constructor(IERC20 _mant, IERC20 _usdt, address admin) Ownable() {
        mant = _mant;
        usdt = _usdt;
        if (admin != owner()) {
            transferOwnership(admin);
        }
    }

    function setRouter(address r) external onlyOwner {
        router = ISwapRouter(r);
    }

    function provideLP(address uniPositionMgr, bytes memory mintData) external onlyOwner {
        mant.approve(uniPositionMgr, type(uint256).max);
        usdt.approve(uniPositionMgr, type(uint256).max);
        (bool ok,) = uniPositionMgr.call(mintData);
        require(ok);
    }

    function buyback(uint256 usdtIn) external onlyOwner {
        usdt.approve(address(router), usdtIn);
        ISwapRouter.ExactInputSingleParams memory p = ISwapRouter.ExactInputSingleParams({
            tokenIn: address(usdt),
            tokenOut: address(mant),
            fee: 3000,
            recipient: burn,
            deadline: block.timestamp + 300,
            amountIn: usdtIn,
            amountOutMinimum: 0,
            sqrtPriceLimitX96: 0
        });
        router.exactInputSingle(p);
    }
}