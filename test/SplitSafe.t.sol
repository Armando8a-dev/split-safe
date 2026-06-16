// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "forge-std/Test.sol";
import "../src/SplitSafe.sol";

contract SplitSafeTest is Test {
    SplitSafe public splitter;

    address owner = address(0x1);
    address alice = address(0x2);
    address bob = address(0x3);
    address carol = address(0x4);
    address stranger = address(0x99);

    function setUp() public {
        vm.prank(owner);
        splitter = new SplitSafe(owner);

        vm.deal(owner, 10 ether);
        vm.deal(stranger, 10 ether);
    }

    // ─── configure ───────────────────────────────────────────────────────────

    function test_configure_succeeds() public {
        address[] memory wallets = new address[](2);
        uint256[] memory shares = new uint256[](2);
        wallets[0] = alice;
        wallets[1] = bob;
        shares[0] = 6000;
        shares[1] = 4000;

        vm.prank(owner);
        splitter.configure(wallets, shares);

        assertTrue(splitter.configured());
        assertEq(splitter.recipientCount(), 2);
    }

    function test_configure_emitsEvent() public {
        address[] memory wallets = new address[](2);
        uint256[] memory shares = new uint256[](2);
        wallets[0] = alice;
        wallets[1] = bob;
        shares[0] = 5000;
        shares[1] = 5000;

        vm.expectEmit(false, false, false, true);
        emit SplitSafe.Configured(wallets, shares);

        vm.prank(owner);
        splitter.configure(wallets, shares);
    }

    function test_configure_revertsIfNotOwner() public {
        address[] memory wallets = new address[](1);
        uint256[] memory shares = new uint256[](1);
        wallets[0] = alice;
        shares[0] = 10_000;

        vm.prank(stranger);
        vm.expectRevert(SplitSafe.NotOwner.selector);
        splitter.configure(wallets, shares);
    }

    function test_configure_revertsIfAlreadyConfigured() public {
        address[] memory wallets = new address[](1);
        uint256[] memory shares = new uint256[](1);
        wallets[0] = alice;
        shares[0] = 10_000;

        vm.startPrank(owner);
        splitter.configure(wallets, shares);

        vm.expectRevert(SplitSafe.AlreadyConfigured.selector);
        splitter.configure(wallets, shares);
        vm.stopPrank();
    }

    function test_configure_revertsIfEmptyWallets() public {
        address[] memory wallets = new address[](0);
        uint256[] memory shares = new uint256[](0);

        vm.prank(owner);
        vm.expectRevert(SplitSafe.InvalidRecipients.selector);
        splitter.configure(wallets, shares);
    }

    function test_configure_revertsIfLengthMismatch() public {
        address[] memory wallets = new address[](2);
        uint256[] memory shares = new uint256[](1);
        wallets[0] = alice;
        wallets[1] = bob;
        shares[0] = 10_000;

        vm.prank(owner);
        vm.expectRevert(SplitSafe.InvalidRecipients.selector);
        splitter.configure(wallets, shares);
    }

    function test_configure_revertsIfSharesDontSum10000() public {
        address[] memory wallets = new address[](2);
        uint256[] memory shares = new uint256[](2);
        wallets[0] = alice;
        wallets[1] = bob;
        shares[0] = 5000;
        shares[1] = 3000; // total = 8000, not 10000

        vm.prank(owner);
        vm.expectRevert(SplitSafe.SharesMustSum10000.selector);
        splitter.configure(wallets, shares);
    }

    // ─── split ────────────────────────────────────────────────────────────────

    function _configureEqual() internal {
        address[] memory wallets = new address[](2);
        uint256[] memory shares = new uint256[](2);
        wallets[0] = alice;
        wallets[1] = bob;
        shares[0] = 5000;
        shares[1] = 5000;

        vm.prank(owner);
        splitter.configure(wallets, shares);
    }

    function test_split_distributesFundsCorrectly() public {
        _configureEqual();

        uint256 aliceBefore = alice.balance;
        uint256 bobBefore = bob.balance;

        vm.prank(stranger);
        splitter.split{value: 2 ether}();

        assertEq(alice.balance, aliceBefore + 1 ether);
        assertEq(bob.balance, bobBefore + 1 ether);
    }

    function test_split_emitsEvent() public {
        _configureEqual();

        vm.expectEmit(true, false, false, true);
        emit SplitSafe.Distributed(stranger, 1 ether);

        vm.prank(stranger);
        splitter.split{value: 1 ether}();
    }

    function test_split_revertsIfNotConfigured() public {
        vm.prank(stranger);
        vm.expectRevert(SplitSafe.NotConfigured.selector);
        splitter.split{value: 1 ether}();
    }

    function test_split_revertsIfNoEthSent() public {
        _configureEqual();

        vm.prank(stranger);
        vm.expectRevert(SplitSafe.NoEthSent.selector);
        splitter.split{value: 0}();
    }

    function test_split_threeRecipientsUnequalShares() public {
        address[] memory wallets = new address[](3);
        uint256[] memory shares = new uint256[](3);
        wallets[0] = alice;
        wallets[1] = bob;
        wallets[2] = carol;
        shares[0] = 5000; // 50%
        shares[1] = 3000; // 30%
        shares[2] = 2000; // 20%

        vm.prank(owner);
        splitter.configure(wallets, shares);

        vm.prank(stranger);
        splitter.split{value: 10 ether}();

        assertEq(alice.balance, 5 ether);
        assertEq(bob.balance, 3 ether);
        assertEq(carol.balance, 2 ether);
    }

    // ─── fuzz ─────────────────────────────────────────────────────────────────

    function testFuzz_split_alwaysDistributesCorrectly(uint256 amount) public {
        // bound to avoid overflow and dust amounts
        amount = bound(amount, 10_000, 1_000 ether);

        _configureEqual();
        vm.deal(stranger, amount);

        uint256 aliceBefore = alice.balance;
        uint256 bobBefore = bob.balance;

        vm.prank(stranger);
        splitter.split{value: amount}();

        uint256 half = (amount * 5000) / 10_000;
        assertEq(alice.balance, aliceBefore + half);
        assertEq(bob.balance, bobBefore + half);
    }

    function testFuzz_configure_revertsOnBadShares(uint256 shareA, uint256 shareB) public {
        // make sure they don't accidentally sum to 10_000
        shareA = bound(shareA, 1, 9_999);
        shareB = bound(shareB, 1, 9_999);
        vm.assume(shareA + shareB != 10_000);

        address[] memory wallets = new address[](2);
        uint256[] memory shares = new uint256[](2);
        wallets[0] = alice;
        wallets[1] = bob;
        shares[0] = shareA;
        shares[1] = shareB;

        vm.prank(owner);
        vm.expectRevert(SplitSafe.SharesMustSum10000.selector);
        splitter.configure(wallets, shares);
    }
}
