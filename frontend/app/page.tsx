"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import {
  useAccount,
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { parseEther, isAddress } from "viem";
import { useState, useEffect } from "react";
import { SPLIT_SAFE_ADDRESS, SPLIT_SAFE_ABI } from "./abi";

type Row = { wallet: string; shareBps: string };

export default function Home() {
  const { address, isConnected } = useAccount();
  const [splitAmount, setSplitAmount] = useState("0.001");
  const [rows, setRows] = useState<Row[]>([
    { wallet: "", shareBps: "5000" },
    { wallet: "", shareBps: "5000" },
  ]);
  const [txMsg, setTxMsg] = useState("");

  const { data: owner } = useReadContract({
    address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "owner",
  });
  const { data: configured, refetch: refetchConfigured } = useReadContract({
    address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "configured",
  });
  const { data: recipientCount } = useReadContract({
    address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "recipientCount",
  });

  const count = recipientCount ? Number(recipientCount) : 0;
  const { data: recipientsData } = useReadContracts({
    contracts: Array.from({ length: count }, (_, i) => ({
      address: SPLIT_SAFE_ADDRESS,
      abi: SPLIT_SAFE_ABI,
      functionName: "recipients",
      args: [BigInt(i)],
    })),
    query: { enabled: configured === true && count > 0 },
  });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const isOwner = address && owner && address.toLowerCase() === (owner as string).toLowerCase();

  useEffect(() => {
    if (isSuccess) {
      refetchConfigured();
      setTxMsg("Transaction confirmed!");
      setTimeout(() => setTxMsg(""), 4000);
    }
  }, [isSuccess, refetchConfigured]);

  const shareSum = rows.reduce((sum, r) => sum + (Number(r.shareBps) || 0), 0);
  const rowsValid = rows.every((r) => isAddress(r.wallet) && Number(r.shareBps) > 0) && shareSum === 10000;

  const addRow = () => setRows([...rows, { wallet: "", shareBps: "0" }]);
  const removeRow = (i: number) => setRows(rows.filter((_, idx) => idx !== i));
  const updateRow = (i: number, field: keyof Row, value: string) => {
    const next = [...rows];
    next[i] = { ...next[i], [field]: value };
    setRows(next);
  };

  const handleConfigure = () => {
    if (!rowsValid) return;
    writeContract({
      address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "configure",
      args: [rows.map((r) => r.wallet as `0x${string}`), rows.map((r) => BigInt(r.shareBps))],
    });
  };

  const handleSplit = () => {
    if (!splitAmount || Number(splitAmount) <= 0) return;
    writeContract({
      address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "split",
      value: parseEther(splitAmount),
    });
  };

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-violet-400">🔀 SplitSafe</h1>
          <p className="text-sm text-white/50">On-chain payment splitter · Sepolia</p>
        </div>
        <ConnectButton />
      </div>

      {!isConnected ? (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-4xl mb-4">🔀</p>
          <p className="text-white/60">Connect your wallet to view or use the splitter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Configured: show recipients + split */}
          {configured && (
            <>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <h2 className="font-semibold mb-4 text-violet-400">👥 Recipients</h2>
                <div className="space-y-2">
                  {recipientsData?.map((r, i) => {
                    if (r.status !== "success" || !r.result) return null;
                    const [wallet, shareBps] = r.result as unknown as [string, bigint];
                    return (
                      <div key={i} className="flex items-center justify-between text-sm bg-white/5 rounded-xl px-4 py-2">
                        <span className="text-white/70 truncate">{wallet.slice(0, 6)}...{wallet.slice(-4)}</span>
                        <span className="text-violet-400 font-medium">{(Number(shareBps) / 100).toFixed(2)}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <h2 className="font-semibold mb-4 text-violet-400">⚡ Split ETH</h2>
                <p className="text-xs text-white/50 mb-4">
                  Anyone can send ETH here — it&apos;s distributed to all recipients in one transaction.
                </p>
                <div className="flex gap-2">
                  <input
                    type="number" min="0" step="0.001" value={splitAmount}
                    onChange={(e) => setSplitAmount(e.target.value)}
                    className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-violet-400"
                    placeholder="ETH amount"
                  />
                  <button
                    onClick={handleSplit}
                    disabled={isPending || !splitAmount}
                    className="bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-black font-semibold px-6 py-2 rounded-xl transition-colors"
                  >
                    {isPending ? "..." : "Split"}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Not configured yet */}
          {configured === false && !isOwner && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-12 text-center">
              <p className="text-4xl mb-4">⏳</p>
              <p className="text-white/60">The owner hasn&apos;t configured recipients yet.</p>
            </div>
          )}

          {/* Owner configure panel */}
          {configured === false && isOwner && (
            <div className="rounded-2xl border border-violet-400/30 bg-violet-400/5 p-6">
              <h2 className="font-semibold mb-2 text-violet-400">⚙️ Configure Recipients (Owner)</h2>
              <p className="text-xs text-white/50 mb-4">
                Shares are in basis points and must sum to exactly 10,000 (= 100%).
              </p>
              <div className="space-y-2">
                {rows.map((row, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      type="text" value={row.wallet}
                      onChange={(e) => updateRow(i, "wallet", e.target.value)}
                      className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-violet-400"
                      placeholder="Wallet address (0x...)"
                    />
                    <input
                      type="number" min="0" max="10000" value={row.shareBps}
                      onChange={(e) => updateRow(i, "shareBps", e.target.value)}
                      className="w-28 bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-violet-400"
                      placeholder="bps"
                    />
                    {rows.length > 2 && (
                      <button
                        onClick={() => removeRow(i)}
                        className="px-3 text-white/40 hover:text-red-400"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between mt-3">
                <button onClick={addRow} className="text-xs text-violet-400 hover:underline">
                  + Add recipient
                </button>
                <p className={`text-xs ${shareSum === 10000 ? "text-emerald-400" : "text-white/40"}`}>
                  Total: {shareSum} / 10,000 bps
                </p>
              </div>
              <button
                onClick={handleConfigure}
                disabled={isPending || !rowsValid}
                className="w-full mt-4 bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-black font-semibold px-6 py-2 rounded-xl transition-colors"
              >
                {isPending ? "..." : "Configure (one-time, irreversible)"}
              </button>
            </div>
          )}

          {/* Tx feedback */}
          {txMsg && (
            <div className="rounded-xl border border-green-400/30 bg-green-400/10 p-4 text-green-400 text-sm text-center">
              ✅ {txMsg}
            </div>
          )}

          {txHash && !isSuccess && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-white/50 text-center">
              Waiting for confirmation...{" "}
              <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" className="text-violet-400 underline">
                View on Etherscan
              </a>
            </div>
          )}
        </div>
      )}

      <p className="text-center text-xs text-white/20 mt-8">
        Contract:{" "}
        <a href={`https://sepolia.etherscan.io/address/${SPLIT_SAFE_ADDRESS}`} target="_blank" className="underline hover:text-white/40">
          {SPLIT_SAFE_ADDRESS.slice(0, 6)}...{SPLIT_SAFE_ADDRESS.slice(-4)}
        </a>
      </p>
    </main>
  );
}
