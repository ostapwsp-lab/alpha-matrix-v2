import React from "react";

// Every interval CoinGecko's /coins/markets endpoint actually supports for
// price_change_percentage — see useCoinGeckoMarketData.js. No 1m/5m/15m/4h
// here on purpose: those aren't real data, just 24h relabeled.
const TF_LIST = [
  { key: "1h", label: "1H" },
  { key: "24h", label: "24H" },
  { key: "7d", label: "7D" },
  { key: "14d", label: "14D" },
  { key: "30d", label: "30D" },
  { key: "200d", label: "200D" },
  { key: "1y", label: "1Y" },
];

const SORT_LIST = [
  { key: "performance", label: "Performance" },
  { key: "marketCap", label: "Market Cap" },
  { key: "volume", label: "24h Volume" },
];

const pillBase = {
  padding: "4px 10px",
  borderRadius: 6,
  fontSize: 12,
  fontFamily: "'Courier New', monospace",
  cursor: "pointer",
  transition: "all 0.15s ease",
  lineHeight: 1.4,
  whiteSpace: "nowrap",
};

export default function FilterBar({
  activeTimeframe,
  onTimeframeChange,
  sortKey,
  onSortChange,
  showFavoritesOnly,
  onToggleFavorites,
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 10,
        padding: "6px 14px",
        background: "rgba(8,12,24,0.88)",
        borderBottom: "1px solid #142a4a",
        fontFamily: "'Courier New', monospace",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
        <span style={{ color: "#2a5a85", fontSize: 10, letterSpacing: "0.15em", marginRight: 2 }}>TF</span>
        {TF_LIST.map((tf) => {
          const active = activeTimeframe === tf.key;
          return (
            <button
              key={tf.key}
              onClick={() => onTimeframeChange(tf.key)}
              style={{
                ...pillBase,
                border: `1px solid ${active ? "#00aaff77" : "#0e2440"}`,
                background: active ? "rgba(0,170,255,0.15)" : "transparent",
                color: active ? "#00d4ff" : "#5a7aa0",
                fontWeight: active ? 700 : 400,
              }}
            >
              {tf.label}
            </button>
          );
        })}
      </div>

      <div style={{ width: 1, height: 18, background: "#142a4a" }} />

      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
        <span style={{ color: "#2a5a85", fontSize: 10, letterSpacing: "0.15em", marginRight: 2 }}>SORT</span>
        {SORT_LIST.map((opt) => {
          const active = sortKey === opt.key;
          return (
            <button
              key={opt.key}
              onClick={() => onSortChange(opt.key)}
              style={{
                ...pillBase,
                border: `1px solid ${active ? "#ffcc0066" : "#0e2440"}`,
                background: active ? "rgba(255,204,0,0.12)" : "transparent",
                color: active ? "#ffcc00" : "#5a7aa0",
                fontWeight: active ? 700 : 400,
              }}
            >
              {opt.label}
            </button>
          );
        })}
        <button
          onClick={onToggleFavorites}
          style={{
            ...pillBase,
            border: `1px solid ${showFavoritesOnly ? "#ffcc0066" : "#0e2440"}`,
            background: showFavoritesOnly ? "rgba(255,204,0,0.12)" : "transparent",
            color: showFavoritesOnly ? "#ffcc00" : "#5a7aa0",
            fontWeight: showFavoritesOnly ? 700 : 400,
          }}
        >
          ★ Favorites
        </button>
      </div>
    </div>
  );
}