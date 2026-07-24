import React, { useMemo, useEffect, useState } from "react";
import Sparkline from "./Sparkline";

const C = {
  bull: "#00ff88",
  bear: "#ff3355",
  neutral: "#ffcc00",
  accent: "#00d4ff",
  dimText: "#4a7090",
  bgPanel: "rgba(4,9,22,0.97)",
  border: "#0e2340",
  borderBright: "#143460",
};

function fmtPrice(n) {
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return n.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function fmtCompact(n) {
  if (!n) return "—";
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

function changeColor(v) {
  if (v > 0) return C.bull;
  if (v < 0) return C.bear;
  return C.neutral;
}

function Stat({ label, value }) {
  return (
    <div style={{ background: "rgba(0,12,32,0.6)", border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 14px" }}>
      <div style={{ color: C.dimText, fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: 4 }}>{label}</div>
      <div style={{ color: "#cce8ff", fontSize: 15, fontWeight: 700, lineHeight: 1 }}>{value}</div>
    </div>
  );
}

function Pill({ label, value }) {
  const col = changeColor(value);
  const sign = value > 0 ? "+" : "";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: `${col}0e`, border: `1px solid ${col}28`, borderRadius: 6, padding: "6px 0", flex: 1 }}>
      <span style={{ color: C.dimText, fontSize: 9, letterSpacing: "0.12em", marginBottom: 2 }}>{label}</span>
      <span style={{ color: col, fontSize: 12, fontWeight: 700 }}>
        {sign}
        {value.toFixed(2)}%
      </span>
    </div>
  );
}

export default function TokenModal({ token, onClose }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (token) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
  }, [token?.id]);

  const chartData = useMemo(() => {
    if (token?.sparklineData && token.sparklineData.length > 1) return token.sparklineData;
    return [];
  }, [token?.id, token?.sparklineData]);

  if (!token) return null;

  const priceChange = token.change24h;
  const priceColor = changeColor(priceChange);

  const timeframes = useMemo(
    () => [
      { label: "1H", value: token.change1h },
      { label: "24H", value: token.change24h },
      { label: "7D", value: token.change7d },
    ],
    [token.change1h, token.change24h, token.change7d]
  );

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,2,12,0.72)",
        backdropFilter: "blur(6px)",
        transition: "opacity 0.25s ease",
        opacity: visible ? 1 : 0,
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 520,
          background: C.bgPanel,
          border: `1px solid ${C.borderBright}`,
          borderRadius: 16,
          boxShadow: "0 0 0 1px #00d4ff08, 0 24px 80px rgba(0,0,0,0.8), 0 0 60px rgba(0,180,255,0.07)",
          fontFamily: "'Courier New', monospace",
          overflow: "hidden",
          transform: visible ? "translateY(0) scale(1)" : "translateY(20px) scale(0.97)",
          transition: "transform 0.28s cubic-bezier(.16,1,.3,1)",
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, transparent, ${priceColor}88, transparent)` }} />

        <div style={{ padding: "20px 22px 0", display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {token.logo ? (
              <img src={token.logo} alt={token.symbol} style={{ width: 44, height: 44, borderRadius: "50%", border: `1px solid ${C.border}` }} />
            ) : (
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #0a1a40, #0d2860)",
                  border: `1px solid ${C.borderBright}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 18,
                  fontWeight: 700,
                  color: C.accent,
                }}
              >
                {token.symbol.charAt(0)}
              </div>
            )}
            <div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontSize: 18, fontWeight: 700, color: "#ddeeff" }}>{token.name}</span>
                <span style={{ fontSize: 12, color: C.dimText }}>#{token.marketCapRank}</span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 2 }}>
                <span style={{ fontSize: 25, fontWeight: 700, color: "#fff", letterSpacing: "-0.02em" }}>${fmtPrice(token.price)}</span>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: priceColor,
                    background: `${priceColor}18`,
                    border: `1px solid ${priceColor}30`,
                    borderRadius: 5,
                    padding: "1px 6px",
                  }}
                >
                  {priceChange > 0 ? "+" : ""}
                  {priceChange.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255,255,255,0.04)",
              border: `1px solid ${C.border}`,
              borderRadius: 8,
              width: 32,
              height: 32,
              cursor: "pointer",
              color: C.dimText,
              fontSize: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: "12px 22px 0", position: "relative" }}>
          <div style={{ background: "rgba(0,8,22,0.6)", border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden", padding: "8px 0 4px" }}>
            <Sparkline data={chartData} width={476} height={110} />
          </div>
        </div>

        <div style={{ display: "flex", gap: 6, padding: "10px 22px 0" }}>
          {timeframes.map((tf) => (
            <Pill key={tf.label} label={tf.label} value={tf.value} />
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "12px 22px 0" }}>
          <Stat label="Market Cap" value={fmtCompact(token.marketCap)} />
          <Stat label="24h Volume" value={fmtCompact(token.volume24h)} />
          <Stat label="Symbol" value={`$${token.symbol}`} />
          <Stat label="Rank" value={`#${token.marketCapRank}`} />
        </div>

        <div style={{ display: "flex", gap: 10, padding: "14px 22px 20px" }}>
          <button
            onClick={() => window.open(`https://www.tradingview.com/chart/?symbol=${token.symbol}USD`, "_blank")}
            style={{
              flex: 1,
              padding: "10px 0",
              borderRadius: 8,
              cursor: "pointer",
              background: "rgba(0,200,255,0.08)",
              border: `1px solid ${C.accent}55`,
              color: C.accent,
              fontSize: 13,
              fontFamily: "inherit",
              fontWeight: 700,
              letterSpacing: "0.08em",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => ((e.currentTarget).style.background = "rgba(0,200,255,0.16)")}
            onMouseLeave={(e) => ((e.currentTarget).style.background = "rgba(0,200,255,0.08)")}
          >
            ◉ CHART
          </button>
          <button
            onClick={() => window.open(`https://www.coingecko.com/en/coins/${token.id}`, "_blank")}
            style={{
              flex: 1,
              padding: "10px 0",
              borderRadius: 8,
              cursor: "pointer",
              background: "rgba(0,255,136,0.06)",
              border: `1px solid ${C.bull}44`,
              color: C.bull,
              fontSize: 13,
              fontFamily: "inherit",
              fontWeight: 700,
              letterSpacing: "0.08em",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => ((e.currentTarget).style.background = "rgba(0,255,136,0.14)")}
            onMouseLeave={(e) => ((e.currentTarget).style.background = "rgba(0,255,136,0.06)")}
          >
            ◈ DETAILS
          </button>
        </div>
      </div>
    </div>
  );
}