import React, { useState, useRef, useEffect } from "react";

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

function TimeframeMenu({ activeTimeframe, onTimeframeChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const active = TF_LIST.find((tf) => tf.key === activeTimeframe) ?? TF_LIST[0];

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: "relative", display: "flex", alignItems: "center", gap: 5 }}>
      <span style={{ color: "#2a5a85", fontSize: 10, letterSpacing: "0.15em", marginRight: 2 }}>TF</span>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          ...pillBase,
          border: "1px solid #00aaff77",
          background: "rgba(0,170,255,0.15)",
          color: "#00d4ff",
          fontWeight: 700,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        {active.label}
        <span style={{ fontSize: 9, opacity: 0.8 }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 1000,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            padding: 4,
            background: "rgba(6,10,20,0.97)",
            border: "1px solid #142a4a",
            borderRadius: 6,
            boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
            minWidth: 90,
          }}
        >
          {TF_LIST.map((tf) => {
            const isActive = tf.key === activeTimeframe;
            return (
              <button
                key={tf.key}
                onClick={() => {
                  onTimeframeChange(tf.key);
                  setOpen(false);
                }}
                style={{
                  ...pillBase,
                  textAlign: "left",
                  border: `1px solid ${isActive ? "#00aaff77" : "transparent"}`,
                  background: isActive ? "rgba(0,170,255,0.15)" : "transparent",
                  color: isActive ? "#00d4ff" : "#5a7aa0",
                  fontWeight: isActive ? 700 : 400,
                }}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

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
      <TimeframeMenu activeTimeframe={activeTimeframe} onTimeframeChange={onTimeframeChange} />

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