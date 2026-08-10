"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import {
  useAccount, useReadContract, useReadContracts,
  useWriteContract, useWaitForTransactionReceipt,
} from "wagmi";
import { parseEther, formatEther, isAddress } from "viem";
import { useState, useEffect } from "react";
import { SPLIT_SAFE_ADDRESS, SPLIT_SAFE_ABI } from "./abi";

type Row = { wallet: string; bps: string };
const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—");

export default function Home() {
  const { address, isConnected } = useAccount();
  const [splitAmount, setSplitAmount] = useState("0.001");
  const [rows, setRows] = useState<Row[]>([
    { wallet: "", bps: "5000" },
    { wallet: "", bps: "5000" },
  ]);

  const { data: owner } = useReadContract({
    address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "owner",
  });
  const { data: configured, refetch: refetchConfigured } = useReadContract({
    address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "configured",
  });
  const { data: recipientCount, refetch: refetchCount } = useReadContract({
    address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "recipientCount",
  });

  const n = recipientCount ? Number(recipientCount) : 0;
  const { data: recipientsData, refetch: refetchRecipients } = useReadContracts({
    contracts: Array.from({ length: n }, (_, i) => ({
      address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI,
      functionName: "recipients", args: [BigInt(i)],
    } as const)),
    query: { enabled: n > 0 },
  });

  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isLoading: isMining, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const busy = isPending || isMining;

  useEffect(() => {
    if (isSuccess) { refetchConfigured(); refetchCount(); refetchRecipients(); reset(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess]);

  const isOwner = !!address && !!owner && address.toLowerCase() === (owner as string).toLowerCase();
  const isConfigured = configured === true;

  // live recipients (on-chain) or draft rows (pre-config preview)
  const live = (recipientsData ?? [])
    .map((r) => r.result as unknown as [string, bigint] | undefined)
    .filter(Boolean) as [string, bigint][];

  const draftTotal = rows.reduce((s, r) => s + (Number(r.bps) || 0), 0);
  const draftValid =
    draftTotal === 10000 && rows.every((r) => isAddress(r.wallet)) && rows.length > 0;

  const amountNum = Number(splitAmount) || 0;

  // what the receipt shows: on-chain recipients if configured, else the draft
  const receiptLines = isConfigured
    ? live.map(([w, bps]) => ({ wallet: w, bps: Number(bps) }))
    : rows.map((r) => ({ wallet: r.wallet, bps: Number(r.bps) || 0 }));

  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const doConfigure = () =>
    writeContract({
      address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "configure",
      args: [
        rows.map((r) => r.wallet as `0x${string}`),
        rows.map((r) => BigInt(r.bps || "0")),
      ],
    });

  const doSplit = () =>
    writeContract({
      address: SPLIT_SAFE_ADDRESS, abi: SPLIT_SAFE_ABI, functionName: "split",
      value: parseEther(splitAmount || "0"),
    });

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* ══════════ LEFT — TERMINAL ══════════ */}
      <section className="terminal-bg relative lg:w-[54%] flex flex-col px-6 md:px-10 py-8 lg:py-10">
        <div className="relative z-10 flex flex-col h-full">
          {/* header */}
          <div className="flex items-start justify-between gap-6 mb-10">
            <div>
              <h1 className="font-ui text-2xl md:text-3xl font-extrabold tracking-tight">
                Split<span style={{ color: "var(--stamp)" }}>Safe</span>
              </h1>
              <p className="font-receipt text-[11px] tracking-[0.22em] text-white/40 mt-2">
                PAYMENT SPLITTER · SEPOLIA
              </p>
            </div>
            <ConnectButton />
          </div>

          {/* status strip */}
          <div className="font-receipt text-[11px] tracking-wider text-white/45 border-y border-white/10 py-2.5 mb-8 flex flex-wrap gap-x-6 gap-y-1">
            <span>STATUS: <span style={{ color: isConfigured ? "#7ddb92" : "#e0b341" }}>
              {isConfigured ? "CONFIGURED" : "AWAITING SETUP"}</span></span>
            <span>RECIPIENTS: {isConfigured ? n : rows.length}</span>
            <span>SPLIT BASIS: 10000 BPS</span>
          </div>

          {!isConnected ? (
            <div className="flex-1 flex flex-col justify-center max-w-md">
              <p className="font-receipt text-[11px] tracking-[0.25em]" style={{ color: "var(--stamp)" }}>
                &gt; AWAITING CONNECTION<span className="caret">_</span>
              </p>
              <h2 className="font-ui text-4xl md:text-5xl font-extrabold leading-[1.02] tracking-tight mt-5">
                One payment in.<br />Exact shares out.
              </h2>
              <p className="text-white/45 mt-5 leading-relaxed">
                Recipients are registered once with their share in basis points. Send ETH and the
                contract distributes it in the same transaction — no custody, no manual math.
              </p>
            </div>
          ) : isConfigured ? (
            /* ── SPLIT PANEL ── */
            <div className="flex-1 flex flex-col justify-center max-w-md">
              <p className="font-receipt text-[11px] tracking-[0.25em] text-white/40 mb-4">
                &gt; SEND A PAYMENT TO SPLIT
              </p>
              <div className="border border-white/15 bg-white/[0.03] px-5 py-4 mb-3">
                <div className="flex items-baseline gap-3">
                  <input
                    type="number" min="0" step="0.001" value={splitAmount}
                    onChange={(e) => setSplitAmount(e.target.value)} placeholder="0.000"
                    className="flex-1 min-w-0 bg-transparent font-ui text-4xl font-extrabold tabular focus:outline-none placeholder:text-white/15"
                  />
                  <span className="font-receipt text-sm tracking-[0.2em] text-white/40">ETH</span>
                </div>
              </div>
              <div className="flex gap-2 mb-5">
                {["0.001", "0.005", "0.01"].map((v) => (
                  <button key={v} onClick={() => setSplitAmount(v)}
                    className="flex-1 font-receipt text-[11px] py-2 border border-white/10 text-white/40 hover:text-white hover:border-white/30 transition-colors">
                    {v}
                  </button>
                ))}
              </div>
              <button onClick={doSplit} disabled={busy || amountNum <= 0}
                className="font-ui font-bold tracking-wide py-4 transition-all disabled:opacity-40 hover:brightness-110"
                style={{ background: "var(--stamp)", color: "#fff" }}>
                {busy ? "PROCESSING…" : "EXECUTE SPLIT"}
              </button>
              <p className="font-receipt text-[10px] text-white/30 mt-4 leading-relaxed">
                Distribution happens inside the same transaction. The contract never holds your funds.
              </p>
            </div>
          ) : isOwner ? (
            /* ── CONFIGURE PANEL (owner, one time only) ── */
            <div className="flex-1 max-w-md">
              <p className="font-receipt text-[11px] tracking-[0.25em] text-white/40 mb-4">
                &gt; REGISTER RECIPIENTS — ONE TIME ONLY
              </p>
              <div className="space-y-2 mb-3">
                {rows.map((r, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={r.wallet} onChange={(e) => setRow(i, { wallet: e.target.value })}
                      placeholder="0x wallet address"
                      className={`flex-1 min-w-0 font-receipt text-xs bg-white/[0.03] border px-3 py-2.5 focus:outline-none transition-colors ${
                        r.wallet && !isAddress(r.wallet) ? "border-red-500/60" : "border-white/12 focus:border-white/35"
                      }`}
                    />
                    <input
                      value={r.bps} onChange={(e) => setRow(i, { bps: e.target.value })}
                      placeholder="BPS"
                      className="w-24 font-receipt text-xs tabular bg-white/[0.03] border border-white/12 px-3 py-2.5 focus:outline-none focus:border-white/35"
                    />
                    {rows.length > 1 && (
                      <button onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                        aria-label="Remove recipient"
                        className="w-9 border border-white/12 text-white/35 hover:text-white hover:border-white/30 transition-colors">
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between mb-5">
                <button onClick={() => setRows((rs) => [...rs, { wallet: "", bps: "0" }])}
                  className="font-receipt text-[11px] tracking-wider text-white/40 hover:text-white transition-colors">
                  + ADD RECIPIENT
                </button>
                <span className="font-receipt text-[11px] tabular"
                  style={{ color: draftTotal === 10000 ? "#7ddb92" : "#e0b341" }}>
                  {draftTotal} / 10000 BPS
                </span>
              </div>

              <button onClick={doConfigure} disabled={busy || !draftValid}
                className="w-full font-ui font-bold tracking-wide py-4 transition-all disabled:opacity-40 hover:brightness-110"
                style={{ background: "var(--stamp)", color: "#fff" }}>
                {busy ? "PROCESSING…" : "LOCK IN RECIPIENTS"}
              </button>
              <p className="font-receipt text-[10px] text-white/30 mt-4 leading-relaxed">
                Shares must sum to exactly 10000. This can only be set once — the contract reverts
                on a second attempt.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center max-w-md">
              <p className="font-receipt text-[11px] tracking-[0.25em]" style={{ color: "#e0b341" }}>
                &gt; SETUP PENDING
              </p>
              <p className="text-white/45 mt-4 leading-relaxed">
                This splitter has no recipients yet. Only the owner
                (<span className="font-receipt text-xs">{short(owner as string)}</span>) can register them.
              </p>
            </div>
          )}

          {/* footer */}
          <div className="mt-10 pt-4 border-t border-white/10">
            {txHash && !isSuccess ? (
              <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer"
                className="font-receipt text-[10px] tracking-wider text-white/45 hover:text-white transition-colors">
                ◆ AWAITING CONFIRMATION — VIEW TX
              </a>
            ) : (
              <a href={`https://sepolia.etherscan.io/address/${SPLIT_SAFE_ADDRESS}`} target="_blank" rel="noreferrer"
                className="font-receipt text-[10px] tracking-wider text-white/25 hover:text-white/50 transition-colors">
                CONTRACT {SPLIT_SAFE_ADDRESS.slice(0, 10)}…{SPLIT_SAFE_ADDRESS.slice(-8)}
              </a>
            )}
          </div>
        </div>
      </section>

      {/* ══════════ RIGHT — LIVE RECEIPT ══════════ */}
      <section className="lg:w-[46%] flex items-center justify-center px-6 md:px-10 py-10 lg:py-12">
        <div className="w-full max-w-[380px]">
          <div className="perf-top" />
          <div className="paper px-7 py-7 relative">
            {/* stamp */}
            <div className="absolute top-6 right-5 stamp px-2.5 py-1 font-receipt text-[10px] font-bold">
              {isConfigured ? "LOCKED" : "DRAFT"}
            </div>

            {/* head */}
            <div className="text-center font-receipt">
              <p className="text-lg font-bold tracking-[0.3em]">SPLITSAFE</p>
              <p className="text-[10px] tracking-[0.2em] mt-1 opacity-60">DISTRIBUTION SLIP</p>
              <p className="text-[10px] tracking-[0.15em] mt-3 opacity-50">
                {short(SPLIT_SAFE_ADDRESS)} · SEPOLIA
              </p>
            </div>

            <div className="my-5 border-t border-dashed" style={{ borderColor: "rgba(22,21,15,0.35)" }} />

            {/* line items */}
            <div className="font-receipt text-[12px] space-y-2.5">
              {receiptLines.length === 0 ? (
                <p className="text-center opacity-45 py-4">— NO RECIPIENTS —</p>
              ) : (
                receiptLines.map((l, i) => {
                  const pct = (l.bps / 100).toFixed(2);
                  const cut = amountNum * (l.bps / 10000);
                  return (
                    <div key={i}>
                      <div className="flex items-baseline">
                        <span className="opacity-80">
                          {l.wallet && isAddress(l.wallet) ? short(l.wallet) : `RECIPIENT ${i + 1}`}
                        </span>
                        <span className="leader" />
                        <span className="font-bold tabular">{pct}%</span>
                      </div>
                      <div className="flex items-baseline text-[10px] opacity-55">
                        <span>{l.bps} BPS</span>
                        <span className="leader" />
                        <span className="tabular">{cut > 0 ? `${cut.toFixed(5)} ETH` : "—"}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="my-5 border-t border-dashed" style={{ borderColor: "rgba(22,21,15,0.35)" }} />

            {/* totals */}
            <div className="font-receipt text-[12px] space-y-1.5">
              <div className="flex items-baseline">
                <span className="opacity-70">SHARES TOTAL</span>
                <span className="leader" />
                <span className="font-bold tabular"
                  style={{ color: (isConfigured ? 10000 : draftTotal) === 10000 ? "inherit" : "var(--stamp)" }}>
                  {isConfigured ? 10000 : draftTotal} BPS
                </span>
              </div>
              <div className="flex items-baseline text-[15px] font-bold">
                <span>AMOUNT</span>
                <span className="leader" />
                <span className="tabular">{amountNum > 0 ? amountNum.toFixed(5) : "0.00000"} ETH</span>
              </div>
            </div>

            <div className="my-5 border-t border-dashed" style={{ borderColor: "rgba(22,21,15,0.35)" }} />

            <p className="font-receipt text-[9px] text-center leading-relaxed opacity-55 mb-4">
              SHARES ARE FIXED ON-CHAIN AND MUST SUM TO 10000 BPS.<br />
              DISTRIBUTION SETTLES IN THE SAME TRANSACTION.<br />
              NO CUSTODY · NO INTERMEDIARY
            </p>

            <div className="barcode" />
            <p className="font-receipt text-[9px] text-center tracking-[0.3em] mt-2 opacity-50">
              {isConfigured ? "READY TO SPLIT" : "AWAITING SETUP"}
            </p>
          </div>
          <div className="perf-bottom" />
        </div>
      </section>
    </div>
  );
}
