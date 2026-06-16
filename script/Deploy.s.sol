// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "forge-std/Script.sol";
import "../src/SplitSafe.sol";

contract Deploy is Script {
    function run() external {
        vm.startBroadcast();
        SplitSafe splitter = new SplitSafe(msg.sender);
        console.log("SplitSafe deployed at:", address(splitter));
        vm.stopBroadcast();
    }
}
