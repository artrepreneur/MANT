const { ethers } = require("ethers");

// Replace with your actual ADMIN address
const adminAddress = "0xb4c89EB6bD9c0384FD1286227deda018826612B2";

// ABI-encode the ADMIN address for the constructor
const abiEncodedArgs = ethers.utils.defaultAbiCoder.encode(
    ["address"],
    [adminAddress]
);

// Remove '0x' prefix for BaseScan format (BaseScan expects it without the '0x' prefix)
const formattedArgs = abiEncodedArgs.slice(2);  // This removes the '0x' prefix

// Log the result
console.log("Formatted ABI Encoded Constructor Arguments:", formattedArgs);
