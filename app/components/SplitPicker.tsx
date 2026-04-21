"use client";

import { useEffect, useMemo, useState } from "react";
import type { UserId } from "@/lib/db";
import { fmtMoney, parseCents, fromCents } from "@/lib/money";

export type SplitMode = "equal" | "other_full" | "percent" | "exact";

// Heuristic to map an existing expense back onto a mode when opening the Edit form.
// Tolerates the ±1 cent rounding a 50/50 split of an odd-pence total produces
// (£10.01 becomes 501 + 500, which isn't exactly `share * 2 === amount`).
export function inferMode(amount_cents: number, payer_share_cents: number): SplitMode {
  if (amount_cents <= 0) return "equal";
  if (payer_share_cents < 0 || payer_share_cents > amount_cents) return "exact"; // out-of-range guard
  if (payer_share_cents === 0) return "other_full";
  if (Math.abs(payer_share_cents * 2 - amount_cents) <= 1) return "equal";
  return "exact";
}

export default function SplitPicker({
  amountCents, payer, names, currency,
  initialMode = "equal", initialPayerShareCents,
  onChange,
}: {
  amountCents: number;       // total, in cents. May be 0 while the user is still typing.
  payer: UserId;
  names: Record<UserId, string>;
  currency: string;
  initialMode?: SplitMode;
  initialPayerShareCents?: number;
  onChange: (payerShareCents: number, valid: boolean) => void;
}) {
  const otherId: UserId = payer === "matt" ? "becky" : "matt";

  const [mode, setMode] = useState<SplitMode>(initialMode);
  const [payerPct, setPayerPct] = useState<string>(() => {
    if (initialMode === "percent" && initialPayerShareCents != null && amountCents > 0) {
      return String(Math.round((initialPayerShareCents / amountCents) * 100));
    }
    return "50";
  });
  const [payerShareStr, setPayerShareStr] = useState<string>(() =>
    initialPayerShareCents != null ? fromCents(initialPayerShareCents).toFixed(2) : "",
  );
  const [otherShareStr, setOtherShareStr] = useState<string>(() =>
    initialPayerShareCents != null && amountCents > 0
      ? fromCents(amountCents - initialPayerShareCents).toFixed(2)
      : "",
  );

  // Compute the resulting payer_share_cents + validity from the current mode's inputs.
  // "equal" mode always rounds the payer's share to the nearest cent; for an odd-pence total
  // (e.g. £10.01 → 501 + 500), the payer is assigned the extra 1p deterministically.
  const { payerShareCents, valid, error } = useMemo(() => {
    if (amountCents <= 0) return { payerShareCents: 0, valid: false, error: "" };
    if (mode === "equal") {
      return { payerShareCents: Math.round(amountCents / 2), valid: true, error: "" };
    }
    if (mode === "other_full") {
      return { payerShareCents: 0, valid: true, error: "" };
    }
    if (mode === "percent") {
      const pct = parseFloat(payerPct);
      if (!isFinite(pct) || pct < 0 || pct > 100) {
        return { payerShareCents: 0, valid: false, error: "Percentage must be 0–100" };
      }
      return { payerShareCents: Math.round((amountCents * pct) / 100), valid: true, error: "" };
    }
    // exact
    const p = parseCents(payerShareStr);
    const o = parseCents(otherShareStr);
    if (!isFinite(p) || !isFinite(o) || p < 0 || o < 0) {
      return { payerShareCents: 0, valid: false, error: "Enter both amounts" };
    }
    if (p + o !== amountCents) {
      const diff = (p + o - amountCents) / 100;
      return {
        payerShareCents: 0, valid: false,
        error: `Shares sum to ${fmtMoney(p + o, currency)}, expected ${fmtMoney(amountCents, currency)} (${diff > 0 ? "over" : "under"} by ${fmtMoney(Math.abs(p + o - amountCents), currency)})`,
      };
    }
    return { payerShareCents: p, valid: true, error: "" };
  }, [mode, amountCents, payerPct, payerShareStr, otherShareStr, currency]);

  // Notify the parent whenever the computed share or validity changes.
  // We intentionally exclude `onChange` from the deps: callers pass a useCallback-memoized
  // handler, but even if they don't, including it here would cause an effect loop whenever
  // the parent re-renders with a fresh inline function.
  useEffect(() => {
    onChange(payerShareCents, valid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payerShareCents, valid]);

  // When the total amount changes while in "exact" mode, auto-rebalance the other side
  // so the two always sum to the amount (unless the user has edited both manually).
  useEffect(() => {
    if (mode === "exact" && payerShareStr && amountCents > 0) {
      const p = parseCents(payerShareStr);
      if (isFinite(p) && p <= amountCents) {
        setOtherShareStr(fromCents(amountCents - p).toFixed(2));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountCents]);

  const payerName = names[payer];
  const otherName = names[otherId];

  const preview = amountCents > 0 && valid
    ? `${payerName}: ${fmtMoney(payerShareCents, currency)}  ·  ${otherName}: ${fmtMoney(amountCents - payerShareCents, currency)}`
    : null;

  return (
    <div>
      <label className="label" htmlFor="split-mode">Split</label>
      <select
        id="split-mode"
        className="input mt-1"
        value={mode}
        onChange={e => setMode(e.target.value as SplitMode)}
      >
        <option value="equal">Split equally (50 / 50)</option>
        <option value="other_full">{otherName} owes {payerName} the full amount</option>
        <option value="percent">By percentage</option>
        <option value="exact">By exact amounts</option>
      </select>

      {mode === "percent" && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="label">{payerName}'s %</label>
            <input
              type="number" min="0" max="100" step="1" inputMode="decimal"
              className="input mt-1"
              value={payerPct}
              onChange={e => setPayerPct(e.target.value)}
            />
          </div>
          <div>
            <label className="label">{otherName}'s %</label>
            <input
              type="number"
              className="input mt-1 bg-gray-50"
              value={isFinite(parseFloat(payerPct)) ? (100 - parseFloat(payerPct)).toString() : ""}
              disabled
              readOnly
            />
          </div>
        </div>
      )}

      {mode === "exact" && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="label">{payerName}'s share ({currency})</label>
            <input
              type="number" step="0.01" min="0" inputMode="decimal"
              className="input mt-1"
              value={payerShareStr}
              onChange={e => {
                setPayerShareStr(e.target.value);
                const p = parseCents(e.target.value);
                if (isFinite(p) && amountCents > 0 && p <= amountCents) {
                  setOtherShareStr(fromCents(amountCents - p).toFixed(2));
                }
              }}
            />
          </div>
          <div>
            <label className="label">{otherName}'s share ({currency})</label>
            <input
              type="number" step="0.01" min="0" inputMode="decimal"
              className="input mt-1"
              value={otherShareStr}
              onChange={e => {
                setOtherShareStr(e.target.value);
                const o = parseCents(e.target.value);
                if (isFinite(o) && amountCents > 0 && o <= amountCents) {
                  setPayerShareStr(fromCents(amountCents - o).toFixed(2));
                }
              }}
            />
          </div>
        </div>
      )}

      <div className="text-xs text-muted mt-2 min-h-[1em]">
        {error
          ? <span className="text-owe">{error}</span>
          : preview
            ? preview
            : mode === "equal" && amountCents <= 0
              ? "Enter an amount above."
              : null}
      </div>
    </div>
  );
}
