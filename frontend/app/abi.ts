export const SPLIT_SAFE_ADDRESS = "0xF2c4de2b151fcc17eaee6aFe992E57689F297C2C" as const;

export const SPLIT_SAFE_ABI = [
  {
    type: "function",
    name: "owner",
    inputs: [],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "configured",
    inputs: [],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "recipientCount",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "recipients",
    inputs: [{ type: "uint256" }],
    outputs: [
      { name: "wallet", type: "address" },
      { name: "shareBps", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "configure",
    inputs: [
      { name: "wallets", type: "address[]" },
      { name: "shares", type: "uint256[]" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "split",
    inputs: [],
    outputs: [],
    stateMutability: "payable",
  },
] as const;
