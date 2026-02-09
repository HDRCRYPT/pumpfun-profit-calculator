import { useState, useMemo } from "react";

const VIRTUAL_SOL = 30;
const VIRTUAL_TOKENS = 800_000_000;
const K = VIRTUAL_SOL * VIRTUAL_TOKENS;
const TOTAL_SUPPLY = 1_000_000_000;
const PUMPFUN_FEE_PCT = 1;
const MIGRATION_THRESHOLD_SOL = 85;

function simulate({ devBuy, buysBefore, myBuy, buysAfter, priorityFee, jitoTip, slippagePct, botFeePct }) {
  let sol = VIRTUAL_SOL;
  let tokens = VIRTUAL_TOKENS;

  const buyTokens = (solAmt) => {
    if (solAmt <= 0) return { tokensOut: 0, avgPrice: 0, priceAfter: 0 };
    const priceBefore = sol / tokens;
    const newSol = sol + solAmt;
    const newTokens = K / newSol;
    const out = tokens - newTokens;
    sol = newSol;
    tokens = newTokens;
    return { tokensOut: out, avgPrice: solAmt / out, priceAfter: sol / tokens };
  };

  const sellTokens = (tokenAmt) => {
    if (tokenAmt <= 0) return { solOut: 0, avgPrice: 0, priceAfter: 0 };
    const newTokens = tokens + tokenAmt;
    const newSol = K / newTokens;
    const out = sol - newSol;
    sol = newSol;
    tokens = newTokens;
    return { solOut: out, avgPrice: out / tokenAmt, priceAfter: sol / tokens };
  };

  // Step 1: Dev buys
  const devResult = buyTokens(devBuy);
  const priceAfterDev = devResult.priceAfter;

  // Step 2: Buys before me
  const beforeResult = buyTokens(buysBefore);
  const priceBeforeMe = sol / tokens;

  // Step 3: My buy (apply slippage to effective cost)
  const effectiveSlippage = slippagePct / 100;
  const myEffectiveSol = myBuy * (1 - effectiveSlippage);
  const myResult = buyTokens(myEffectiveSol);
  const myTokens = myResult.tokensOut;
  const myAvgEntry = myBuy / myTokens; // true cost including slippage
  const priceAfterMyBuy = myResult.priceAfter;

  // Total fees on entry
  const pumpFeeEntry = myBuy * (PUMPFUN_FEE_PCT / 100);
  const botFeeEntry = myBuy * (botFeePct / 100);
  const totalEntryCost = myBuy + priorityFee + jitoTip + pumpFeeEntry + botFeeEntry;

  // Step 4: Buys after me
  const afterResult = buyTokens(buysAfter);
  const priceBeforeSell = sol / tokens;

  // Market cap & token info at sell point
  const currentPrice = sol / tokens;
  const marketCapSol = currentPrice * TOTAL_SUPPLY;
  const totalSolInCurve = sol - VIRTUAL_SOL;
  const myTokenPct = (myTokens / TOTAL_SUPPLY) * 100;
  const migrationProgress = Math.min((totalSolInCurve / MIGRATION_THRESHOLD_SOL) * 100, 100);
  const hasMigrated = totalSolInCurve >= MIGRATION_THRESHOLD_SOL;

  // Step 5: I sell
  const sellResult = sellTokens(myTokens);
  const grossSolOut = sellResult.solOut;
  const pumpFeeSell = grossSolOut * (PUMPFUN_FEE_PCT / 100);
  const botFeeSell = grossSolOut * (botFeePct / 100);
  const netSolOut = grossSolOut - pumpFeeSell - botFeeSell;
  const priceAfterSell = sellResult.priceAfter;

  // P&L
  const totalSpent = totalEntryCost;
  const totalReceived = netSolOut;
  const profitSol = totalReceived - totalSpent;
  const profitPct = totalSpent > 0 ? (profitSol / totalSpent) * 100 : 0;
  const multiplier = totalSpent > 0 ? totalReceived / totalSpent : 0;

  return {
    devTokens: devResult.tokensOut,
    priceAfterDev,
    beforeTokens: beforeResult.tokensOut,
    myTokens,
    myAvgEntry,
    priceAfterMyBuy,
    afterTokens: afterResult.tokensOut,
    priceBeforeSell,
    grossSolOut,
    netSolOut,
    pumpFeeEntry,
    pumpFeeSell,
    botFeeEntry,
    botFeeSell,
    totalEntryCost,
    totalReceived,
    profitSol,
    profitPct,
    multiplier,
    marketCapSol,
    totalSolInCurve,
    myTokenPct,
    migrationProgress,
    hasMigrated,
    currentPrice,
    priceAfterSell,
  };
}

function formatNum(n, decimals = 2) {
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(2) + "M";
  if (Math.abs(n) >= 1_000) return (n / 1_000).toFixed(2) + "K";
  return n.toFixed(decimals);
}

function formatSol(n) {
  return n.toFixed(4);
}

function InputField({ label, value, onChange, min = 0, max = 500, step = 0.1, suffix = "SOL", hint }) {
  const [textVal, setTextVal] = useState(String(value));
  const [focused, setFocused] = useState(false);

  const displayVal = focused ? textVal : String(value);
  const sliderMax = Math.max(max, value * 1.5 || max);

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
        <label style={{ fontSize: 13, color: "#94a3b8", fontWeight: 500, letterSpacing: "0.02em" }}>{label}</label>
        {hint && <span style={{ fontSize: 11, color: "#475569" }}>{hint}</span>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input
          type="range"
          min={min}
          max={sliderMax}
          step={step}
          value={value}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            onChange(v);
            setTextVal(String(v));
          }}
          style={{
            flex: 1,
            height: 4,
            appearance: "none",
            background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${((value - min) / (sliderMax - min)) * 100}%, #1e293b ${((value - min) / (sliderMax - min)) * 100}%, #1e293b 100%)`,
            borderRadius: 4,
            outline: "none",
            cursor: "pointer",
          }}
        />
        <div style={{
          display: "flex", alignItems: "center", gap: 4,
          background: "#0f172a", border: `1px solid ${focused ? "#6366f1" : "#1e293b"}`, borderRadius: 8, padding: "6px 10px", minWidth: 110,
          transition: "border-color 0.2s",
        }}>
          <input
            type="text"
            inputMode="decimal"
            value={displayVal}
            onFocus={() => {
              setFocused(true);
              setTextVal(String(value));
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setTextVal(raw);
              const v = parseFloat(raw);
              if (!isNaN(v) && v >= min) onChange(v);
            }}
            onBlur={() => {
              setFocused(false);
              const v = parseFloat(textVal);
              if (isNaN(v) || v < min) {
                onChange(min);
                setTextVal(String(min));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.target.blur();
            }}
            style={{
              background: "transparent", border: "none", color: "#e2e8f0", width: 65,
              fontSize: 14, fontFamily: "'JetBrains Mono', 'Fira Code', monospace", outline: "none", textAlign: "right",
            }}
          />
          <span style={{ fontSize: 11, color: "#475569", fontWeight: 600 }}>{suffix}</span>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color, large }) {
  return (
    <div style={{
      background: "#0f172a",
      border: "1px solid #1e293b",
      borderRadius: 12,
      padding: large ? "20px 16px" : "14px 16px",
      display: "flex",
      flexDirection: "column",
      gap: 4,
    }}>
      <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </span>
      <span style={{
        fontSize: large ? 28 : 20,
        fontWeight: 700,
        color: color || "#e2e8f0",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        letterSpacing: "-0.02em",
      }}>
        {value}
      </span>
      {sub && <span style={{ fontSize: 11, color: "#475569" }}>{sub}</span>}
    </div>
  );
}

function ProgressBar({ value, max, label, color, showLabel = true }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div style={{ marginBottom: 8 }}>
      {showLabel && (
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
          <span style={{ fontSize: 11, color: "#64748b" }}>{label}</span>
          <span style={{ fontSize: 11, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>{pct.toFixed(1)}%</span>
        </div>
      )}
      <div style={{ height: 6, background: "#1e293b", borderRadius: 3, overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: `${pct}%`,
          background: color || "#6366f1",
          borderRadius: 3,
          transition: "width 0.3s ease",
        }} />
      </div>
    </div>
  );
}

export default function PumpCalculator() {
  const [devBuy, setDevBuy] = useState(15);
  const [buysBefore, setBuysBefore] = useState(10);
  const [myBuy, setMyBuy] = useState(10);
  const [buysAfter, setBuysAfter] = useState(40);
  const [priorityFee, setPriorityFee] = useState(0.1);
  const [jitoTip, setJitoTip] = useState(0.1);
  const [slippagePct, setSlippagePct] = useState(1);
  const [botFeePct, setBotFeePct] = useState(1);

  const r = useMemo(() => simulate({
    devBuy, buysBefore, myBuy, buysAfter, priorityFee, jitoTip, slippagePct, botFeePct,
  }), [devBuy, buysBefore, myBuy, buysAfter, priorityFee, jitoTip, slippagePct, botFeePct]);

  const profitColor = r.profitSol >= 0 ? "#22c55e" : "#ef4444";
  const profitSign = r.profitSol >= 0 ? "+" : "";

  return (
    <div style={{
      minHeight: "100vh",
      background: "#020617",
      color: "#e2e8f0",
      fontFamily: "'Inter', 'SF Pro Display', -apple-system, sans-serif",
      padding: "24px 16px",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: 880, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 32, textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 8 }}>
            <span style={{ fontSize: 28 }}>🧮</span>
            <h1 style={{
              fontSize: 24, fontWeight: 800, margin: 0, letterSpacing: "-0.03em",
              background: "linear-gradient(135deg, #818cf8, #6366f1, #a78bfa)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            }}>
              Pump.fun Profit Calculator
            </h1>
          </div>
          <p style={{ fontSize: 13, color: "#475569", margin: 0 }}>
            Bonding curve simulation · Constant product (x·y=k) · Real-time P&L
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {/* LEFT: Inputs */}
          <div>
            {/* Trade Setup */}
            <div style={{
              background: "#0a0f1e",
              border: "1px solid #1e293b",
              borderRadius: 16,
              padding: 20,
              marginBottom: 16,
            }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: "#818cf8", margin: "0 0 16px 0", letterSpacing: "0.04em", textTransform: "uppercase" }}>
                Trade Setup
              </h2>
              <InputField label="Dev Buy" value={devBuy} onChange={setDevBuy} max={200} hint="First buy on the curve" />
              <InputField label="Buys Before Me" value={buysBefore} onChange={setBuysBefore} max={300} hint="Total SOL bought before you" />
              <InputField label="My Buy" value={myBuy} onChange={setMyBuy} max={200} hint="Your entry size" />
              <InputField label="Buys After Me" value={buysAfter} onChange={setBuysAfter} max={500} hint="SOL bought after you (before you sell)" />
            </div>

            {/* Fees & Slippage */}
            <div style={{
              background: "#0a0f1e",
              border: "1px solid #1e293b",
              borderRadius: 16,
              padding: 20,
            }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: "#f59e0b", margin: "0 0 16px 0", letterSpacing: "0.04em", textTransform: "uppercase" }}>
                Fees & Slippage
              </h2>
              <InputField label="Priority Fee" value={priorityFee} onChange={setPriorityFee} max={25} step={0.01} hint="Solana tx priority" />
              <InputField label="Tip" value={jitoTip} onChange={setJitoTip} max={25} step={0.01} hint="MEV bundle tip" />
              <InputField label="Slippage" value={slippagePct} onChange={setSlippagePct} max={50} step={0.1} suffix="%" hint="% price impact tolerance" />
              <InputField label="Bot Fee" value={botFeePct} onChange={setBotFeePct} max={10} step={0.1} suffix="%" hint="Buy & sell fee to your bot" />
            </div>
          </div>

          {/* RIGHT: Results */}
          <div>
            {/* Main P&L */}
            <div style={{
              background: r.profitSol >= 0
                ? "linear-gradient(135deg, rgba(34,197,94,0.08), rgba(34,197,94,0.02))"
                : "linear-gradient(135deg, rgba(239,68,68,0.08), rgba(239,68,68,0.02))",
              border: `1px solid ${r.profitSol >= 0 ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`,
              borderRadius: 16,
              padding: 24,
              marginBottom: 16,
              textAlign: "center",
            }}>
              <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
                Net Profit / Loss
              </div>
              <div style={{
                fontSize: 40,
                fontWeight: 800,
                color: profitColor,
                fontFamily: "'JetBrains Mono', monospace",
                letterSpacing: "-0.03em",
                lineHeight: 1.1,
              }}>
                {profitSign}{formatSol(r.profitSol)} SOL
              </div>
              <div style={{ display: "flex", justifyContent: "center", gap: 20, marginTop: 12 }}>
                <span style={{ fontSize: 14, color: profitColor, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>
                  {profitSign}{r.profitPct.toFixed(1)}%
                </span>
                <span style={{ fontSize: 14, color: profitColor, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>
                  {r.multiplier.toFixed(2)}x
                </span>
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              <StatCard label="Total Spent" value={`${formatSol(r.totalEntryCost)}`} sub="SOL (inc. all fees)" />
              <StatCard label="Total Received" value={`${formatSol(r.totalReceived)}`} sub="SOL (after sell fee)" color={profitColor} />
              <StatCard label="My Tokens" value={formatNum(r.myTokens)} sub={`${r.myTokenPct.toFixed(3)}% of supply`} />
              <StatCard label="Market Cap" value={`${formatNum(r.marketCapSol)} SOL`} sub={`at sell point`} color="#818cf8" />
            </div>

            {/* Migration Check */}
            <div style={{
              background: "#0a0f1e",
              border: `1px solid ${r.hasMigrated ? "rgba(34,197,94,0.3)" : "#1e293b"}`,
              borderRadius: 16,
              padding: 16,
              marginBottom: 16,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>
                  Migration to Raydium
                </span>
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: r.hasMigrated ? "#22c55e" : "#f59e0b",
                  background: r.hasMigrated ? "rgba(34,197,94,0.1)" : "rgba(245,158,11,0.1)",
                  padding: "3px 10px",
                  borderRadius: 20,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}>
                  {r.hasMigrated ? "✓ Migrated" : "Not Yet"}
                </span>
              </div>
              <ProgressBar
                value={r.totalSolInCurve}
                max={MIGRATION_THRESHOLD_SOL}
                label={`${formatSol(r.totalSolInCurve)} / ${MIGRATION_THRESHOLD_SOL} SOL`}
                color={r.hasMigrated ? "#22c55e" : "#6366f1"}
              />
            </div>

            {/* Fee Breakdown */}
            <div style={{
              background: "#0a0f1e",
              border: "1px solid #1e293b",
              borderRadius: 16,
              padding: 16,
            }}>
              <h3 style={{ fontSize: 12, fontWeight: 700, color: "#64748b", margin: "0 0 12px 0", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Fee Breakdown
              </h3>
              {[
                ["Pump.fun fee (buy)", `${formatSol(r.pumpFeeEntry)} SOL`],
                ["Pump.fun fee (sell)", `${formatSol(r.pumpFeeSell)} SOL`],
                ["Bot fee (buy)", `${formatSol(r.botFeeEntry)} SOL`],
                ["Bot fee (sell)", `${formatSol(r.botFeeSell)} SOL`],
                ["Priority fee", `${formatSol(priorityFee)} SOL`],
                ["Tip", `${formatSol(jitoTip)} SOL`],
                ["Slippage loss", `${formatSol(myBuy * slippagePct / 100)} SOL`],
                ["Total fees", `${formatSol(r.pumpFeeEntry + r.pumpFeeSell + r.botFeeEntry + r.botFeeSell + priorityFee + jitoTip + (myBuy * slippagePct / 100))} SOL`],
              ].map(([label, val], i) => (
                <div key={i} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  borderBottom: i < 7 ? "1px solid #0f172a" : "none",
                  fontWeight: i === 7 ? 700 : 400,
                  color: i === 7 ? "#f59e0b" : "#94a3b8",
                }}>
                  <span style={{ fontSize: 12 }}>{label}</span>
                  <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>{val}</span>
                </div>
              ))}
            </div>

            {/* Curve Position */}
            <div style={{
              background: "#0a0f1e",
              border: "1px solid #1e293b",
              borderRadius: 16,
              padding: 16,
              marginTop: 16,
            }}>
              <h3 style={{ fontSize: 12, fontWeight: 700, color: "#64748b", margin: "0 0 12px 0", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Curve Position
              </h3>
              {[
                ["Price after dev buy", `${r.priceAfterDev.toFixed(10)} SOL/token`],
                ["Price at my entry", `${r.myAvgEntry.toFixed(10)} SOL/token`],
                ["Price at my sell", `${(r.priceBeforeSell).toFixed(10)} SOL/token`],
                ["Price after my sell", `${r.priceAfterSell.toFixed(10)} SOL/token`],
                ["Price impact (sell)", `${(((r.priceBeforeSell - r.priceAfterSell) / r.priceBeforeSell) * 100).toFixed(2)}%`],
              ].map(([label, val], i) => (
                <div key={i} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "6px 0",
                  borderBottom: i < 4 ? "1px solid #0f172a" : "none",
                }}>
                  <span style={{ fontSize: 12, color: "#64748b" }}>{label}</span>
                  <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: "#94a3b8" }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ textAlign: "center", marginTop: 32, padding: "16px 0", borderTop: "1px solid #0f172a" }}>
          <p style={{ fontSize: 11, color: "#334155", margin: 0 }}>
            Bonding curve params: {VIRTUAL_SOL} virtual SOL · {formatNum(VIRTUAL_TOKENS)} virtual tokens · k = {formatNum(K)} · {MIGRATION_THRESHOLD_SOL} SOL migration threshold
          </p>
          <p style={{ fontSize: 11, color: "#1e293b", margin: "4px 0 0 0" }}>
            For educational purposes only. Actual results may vary due to MEV, frontrunning, and timing.
          </p>
        </div>
      </div>
    </div>
  );
}
