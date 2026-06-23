# SplitSafe — On-chain payment splitter with basis-point shares

> Register recipients once with percentage shares. Send ETH — it's split automatically, on-chain, trustlessly.

![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Foundry](https://img.shields.io/badge/Tested%20with-Foundry-black)
![Tests](https://img.shields.io/badge/tests-14%20passing-success)
![License](https://img.shields.io/badge/license-MIT-blue)

🔗 **Live demo:** https://split-safe-b6.netlify.app
📜 **Contract (Sepolia):** [0xF2c4de2b151fcc17eaee6aFe992E57689F297C2C](https://sepolia.etherscan.io/address/0xF2c4de2b151fcc17eaee6aFe992E57689F297C2C)

---

## What it does

- The **owner** registers up to N recipients, each with a **basis-point share** (e.g., 5000 = 50%).
- Shares must sum exactly to **10,000 bps** (= 100%).
- Anyone calls `split()` with ETH attached and the contract distributes it proportionally in one transaction.
- Configuration is **immutable after setup** — no rug-pull risk.

## How it works

```mermaid
flowchart LR
    Owner -->|configure wallets + shares| Contract[SplitSafe.sol]
    Sender -->|split ETH| Contract
    Contract -->|50% → Alice| Alice
    Contract -->|30% → Bob| Bob
    Contract -->|20% → Carol| Carol
```

## Tech stack

| Layer | Tech |
|-------|------|
| Smart contract | Solidity 0.8.24 |
| Dev / testing | Foundry (forge, anvil) + fuzz testing |
| Frontend | Next.js + wagmi + viem + RainbowKit |
| Network | Ethereum Sepolia testnet |

## Key design decisions

**Basis points (BPS) for share math**
Shares use basis points (1% = 100 bps) to avoid floating-point math. `(total * 5000) / 10_000 = 50%`. The invariant that shares must sum to exactly 10,000 is enforced at configuration time.

**One-time configuration (`configure` + `configured` flag)**
Recipients are set once and locked. This eliminates the attack surface where an owner changes allocations after payments start flowing — making the contract safe for trustless usage.

**`immutable` owner**
The `owner` is stored as an `immutable` variable, set in the constructor. Cheaper gas reads than `storage` and semantically signals the value never changes.

## Testing ⭐

```bash
forge test -vvv
```

14 tests covering:
- ✅ Configure with valid recipients and shares
- ✅ Emits `Configured` event
- ✅ Reverts: not owner, already configured, empty wallets, length mismatch, shares ≠ 10,000
- ✅ Split distributes ETH correctly (2 recipients, 50/50)
- ✅ Split with 3 recipients and unequal shares (50/30/20)
- ✅ Emits `Distributed` event
- ✅ Reverts: not configured, zero ETH sent
- ✅ **Fuzz:** 1000 random amounts always split correctly
- ✅ **Fuzz:** 1000 random share combinations revert when ≠ 10,000

## Run locally

```bash
forge build
forge test -vvv

cp .env.example .env
# fill in SEPOLIA_RPC_URL and PRIVATE_KEY
source .env && forge script script/Deploy.s.sol \
  --rpc-url $SEPOLIA_RPC_URL --private-key $PRIVATE_KEY --broadcast
```

## What I learned

Basis points aren't just about avoiding floats — they're a contract design pattern that forces you to think in integer invariants. The "shares sum to 10,000" constraint turns what could be a runtime error into a configuration-time revert, making the contract safer by construction. Fuzz testing this invariant exposed that at scale, random share distributions almost never accidentally sum to 10,000 — which validates the check is doing real work.

---

## Contact

**Armando Ochoa** · Smart Contract Developer
📧 armaochoa99@gmail.com · Open to Web3 opportunities.

> Built as part of my blockchain developer journey.
