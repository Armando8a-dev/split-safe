// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title SplitSafe — On-chain payment splitter with basis-point shares
contract SplitSafe {
    struct Recipient {
        address wallet;
        uint256 shareBps; // out of 10_000
    }

    address public immutable owner;
    Recipient[] public recipients;
    bool public configured;

    uint256 public constant BPS_TOTAL = 10_000;

    event Configured(address[] wallets, uint256[] shares);
    event Distributed(address indexed sender, uint256 total);

    error NotOwner();
    error AlreadyConfigured();
    error NotConfigured();
    error InvalidRecipients();
    error SharesMustSum10000();
    error NoEthSent();
    error TransferFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _owner) {
        owner = _owner;
    }

    /// @notice Set recipients once. Shares must sum to 10_000 bps.
    function configure(address[] calldata wallets, uint256[] calldata shares) external onlyOwner {
        if (configured) revert AlreadyConfigured();
        if (wallets.length == 0 || wallets.length != shares.length) revert InvalidRecipients();

        uint256 total;
        for (uint256 i = 0; i < shares.length; i++) {
            total += shares[i];
        }
        if (total != BPS_TOTAL) revert SharesMustSum10000();

        for (uint256 i = 0; i < wallets.length; i++) {
            recipients.push(Recipient({wallet: wallets[i], shareBps: shares[i]}));
        }
        configured = true;

        emit Configured(wallets, shares);
    }

    /// @notice Split any ETH sent here among recipients pro-rata.
    function split() external payable {
        if (!configured) revert NotConfigured();
        if (msg.value == 0) revert NoEthSent();

        uint256 total = msg.value;
        emit Distributed(msg.sender, total);

        for (uint256 i = 0; i < recipients.length; i++) {
            uint256 amount = (total * recipients[i].shareBps) / BPS_TOTAL;
            (bool ok,) = recipients[i].wallet.call{value: amount}("");
            if (!ok) revert TransferFailed();
        }
    }

    function recipientCount() external view returns (uint256) {
        return recipients.length;
    }
}
