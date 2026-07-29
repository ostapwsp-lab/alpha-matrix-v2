import { useState, useEffect, useRef, useMemo } from "react";
import { useCoinGeckoMarketData } from "./hooks/useCoinGeckoMarketData.js";
import { useThreeScene } from "./hooks/useThreeScene.js";
import { changeKeyFor, cssColor } from "./utils/tokenVisuals.js";
import FilterBar from "./components/FilterBar";
import TokenModal from "./components/TokenModal";
import RadialMenu from "./components/RadialMenu";
import FearGreedGauge from "./components/FearGreedGauge";

// ===================== UTILITIES =====================

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const COIN_PRESETS = [15, 30, 50, 100, 250, 500, 1000];

function useEventFeed() {
  const [events, setEvents] = useState([]);
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await fetch("/news.json");
        const data = await res.json();
        setEvents((prev) => {
          const ids = new Set(prev.map((e) => e.id));
          const fresh = data.filter((e) => !ids.has(e.id));
          return [...fresh, ...prev];
        });
      } catch (e) {
        console.warn("Feed error:", e);
      }
    };
    fetchEvents();
    const iv = setInterval(fetchEvents, 5000);
    return () => clearInterval(iv);
  }, []);
  return events;
}

function useClock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const iv = setInterval(() => setT(new Date().toLocaleTimeString()), 1000);
    setT(new Date().toLocaleTimeString());
    return () => clearInterval(iv);
  }, []);
  return t;
}

function formatRelativeTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ===================== MAIN COMPONENT =====================

export default function AlphaMatrix() {
  const mountRef = useRef(null);
  const labelsRef = useRef(null);

  const [maxCoins, setMaxCoins] = useState(() => {
    const saved = localStorage.getItem("alphaMatrix_maxCoins");
    return saved ? parseInt(saved, 10) : 30;
  });
  // Timeframe is restricted to what CoinGecko's /coins/markets endpoint
  // actually returns: change1h / change24h / change7d. Earlier versions
  // offered 1m/5m/15m/4h/1d/1w/1M, but most of those silently mapped onto
  // 24h data under a different label — that's a fake timeframe, not a
  // missing feature.
  const [timeframe, setTimeframe] = useState("24h");
  const [sortKey, setSortKey] = useState("marketCap");
  const [selectedTokenId, setSelectedTokenId] = useState(null);
  const [favorites, setFavorites] = useState(() => new Set());
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [newsFilter, setNewsFilter] = useState("ALL");
  const [fearGreed, setFearGreed] = useState(null);
  const [radialMenu, setRadialMenu] = useState(null);
  const [impactFlash, setImpactFlash] = useState(null);

  const { tokens: liveTokens, status: marketStatus, lastUpdated } = useCoinGeckoMarketData(maxCoins);
  const events = useEventFeed();
  const clock = useClock();

  useEffect(() => {
    localStorage.setItem("alphaMatrix_maxCoins", String(maxCoins));
  }, [maxCoins]);

  useEffect(() => {
    fetch("https://api.alternative.me/fng/")
      .then((res) => res.json())
      .then((data) => {
        if (data?.data?.[0]) setFearGreed(data.data[0]);
      })
      .catch(console.error);
  }, []);

  const toggleFavorite = (id) => {
    setFavorites((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const tokensBase = useMemo(() => {
    let list = liveTokens;
    if (showFavoritesOnly) list = list.filter((t) => favorites.has(t.id));
    return list.slice(0, maxCoins);
  }, [liveTokens, showFavoritesOnly, favorites, maxCoins]);

  const tokens = useMemo(() => {
    const sorted = [...tokensBase];
    if (sortKey === "performance") {
      const ck = changeKeyFor(timeframe);
      sorted.sort((a, b) => (b[ck] ?? 0) - (a[ck] ?? 0));
    } else if (sortKey === "volume") {
      sorted.sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
    } else {
      sorted.sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));
    }
    return sorted;
  }, [tokensBase, sortKey, timeframe]);

  const tokenSetKey = useMemo(() => tokens.map((t) => t.id).join(","), [tokens]);
  const marketCapRange = useMemo(() => {
    if (tokens.length === 0) return { min: 0, max: 0 };
    const caps = tokens.map((t) => t.marketCap).filter(Boolean);
    return { min: Math.min(...caps), max: Math.max(...caps) };
  }, [tokens]);

  const recentEvents = useMemo(() => {
    const cutoff = Date.now() - ONE_DAY_MS;
    return events
      .filter((e) => {
        if (!e.published) return true;
        const d = new Date(e.published).getTime();
        return !isNaN(d) && d >= cutoff;
      })
      .sort((a, b) => new Date(b.published || 0).getTime() - new Date(a.published || 0).getTime());
  }, [events]);

  const bullCount = useMemo(() => recentEvents.filter((e) => e.type === "BULLISH").length, [recentEvents]);
  const bearCount = useMemo(() => recentEvents.filter((e) => e.type === "BEARISH").length, [recentEvents]);
  const neutralCount = recentEvents.length - bullCount - bearCount;
  const filteredEvents = useMemo(() => {
    if (newsFilter === "ALL") return recentEvents;
    return recentEvents.filter((e) => e.type === newsFilter);
  }, [recentEvents, newsFilter]);

  useThreeScene({
    mountRef,
    labelsRef,
    tokens,
    tokenSetKey,
    timeframe,
    favorites,
    marketCapRange,
    events,
    onSelectToken: setSelectedTokenId,
    onOpenRadialMenu: setRadialMenu,
    onImpactFlash: setImpactFlash,
  });

  // ---------- UI DERIVED STATE ----------
  const selToken = tokens.find((t) => t.id === selectedTokenId) || null;
  const ck = changeKeyFor(timeframe);
  const bullTokenCount = tokens.filter((t) => (t[ck] ?? 0) > 0).length;
  const bearTokenCount = tokens.length - bullTokenCount;
  const totalChg = tokens.length ? tokens.reduce((s, t) => s + (t[ck] ?? 0), 0) / tokens.length : 0;

  const statusMeta = {
    loading: { label: "CONNECTING…", color: "#ffcc00" },
    live: { label: "LIVE FEED", color: "#00cc66" },
    error: { label: "FEED ERROR", color: "#ff4466" },
    "rate-limited": { label: "RATE LIMITED", color: "#ff8844" },
  }[marketStatus] || { label: "—", color: "#1a4a80" };

  const fgValue = fearGreed ? parseInt(fearGreed.value, 10) : null;
  const fgClassification = fearGreed ? fearGreed.value_classification : "";
  const getFgColor = (v) => (v <= 25 ? "#ff2244" : v <= 45 ? "#ff8844" : v <= 55 ? "#ffcc00" : v <= 75 ? "#88cc00" : "#00ff88");
  const fgColor = fgValue !== null ? getFgColor(fgValue) : "#1a4a80";

  const newsFilterBtn = (key, label, count, activeColor) => (
    <button
      onClick={() => setNewsFilter((cur) => (cur === key ? "ALL" : key))}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        padding: "5px 11px",
        borderRadius: 6,
        cursor: "pointer",
        fontSize: 13,
        fontFamily: "'Courier New',monospace",
        letterSpacing: "0.08em",
        border: `1px solid ${newsFilter === key ? activeColor + "88" : "#0a2040"}`,
        background: newsFilter === key ? activeColor + "1a" : "rgba(0,8,24,0.55)",
        color: newsFilter === key ? activeColor : "#5a7aa0",
        transition: "all 0.2s ease",
        whiteSpace: "nowrap",
      }}
    >
      {label} <span style={{ fontWeight: "bold", color: newsFilter === key ? activeColor : "#7a96b8" }}>{count}</span>
    </button>
  );

  return (
    <div style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", background: "#000510", fontFamily: "'Courier New',monospace" }}>
      <div ref={mountRef} style={{ position: "absolute", inset: 0 }} />
      <div ref={labelsRef} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 10 }} />

      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 10,
          background: "repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,8,32,0.07) 2px,rgba(0,8,32,0.07) 4px)",
        }}
      />
      <div
        style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 10, background: "radial-gradient(ellipse at center,transparent 55%,rgba(0,3,18,0.72) 100%)" }}
      />

      {impactFlash && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 20,
            background:
              impactFlash === "BULLISH"
                ? "radial-gradient(ellipse at 50% 45%,rgba(0,255,136,0.11) 0%,transparent 55%)"
                : impactFlash === "BEARISH"
                ? "radial-gradient(ellipse at 50% 45%,rgba(255,34,68,0.11) 0%,transparent 55%)"
                : "radial-gradient(ellipse at 50% 45%,rgba(255,204,0,0.11) 0%,transparent 55%)",
          }}
        />
      )}

      {/* TOP BAR */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px clamp(10px,2vw,20px)",
          borderBottom: "1px solid rgba(0,50,120,0.35)",
          background: "rgba(0,5,16,0.65)",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <div style={{ position: "relative", width: 8, height: 8, flexShrink: 0 }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                background: statusMeta.color,
                animation: marketStatus === "live" ? "ping 1.5s ease infinite" : "none",
                opacity: 0.6,
              }}
            />
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusMeta.color }} />
          </div>
          <span style={{ color: "#00eeff", letterSpacing: "0.3em", fontSize: 14, fontWeight: "bold" }}>ALPHA MATRIX</span>
          <span style={{ color: "#1a4a80", fontSize: 10, letterSpacing: "0.15em" }}>v3.1.0</span>
          <div style={{ width: 1, height: 12, background: "#0a2040", margin: "0 4px" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: statusMeta.color }} />
            <span style={{ color: statusMeta.color, fontSize: 9, letterSpacing: "0.15em" }}>{statusMeta.label}</span>
          </div>
          {lastUpdated && <span style={{ color: "#1a4a80", fontSize: 9 }}>upd {lastUpdated.toLocaleTimeString()}</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 10 }}>
          {[
            ["NODES", String(tokens.length), "#4488cc"],
            ["EVENTS", String(recentEvents.length), "#4488cc"],
            ["MKT BIAS", (totalChg > 0 ? "▲ " : "▼ ") + Math.abs(totalChg).toFixed(2) + "%", totalChg > 0 ? "#00ff88" : "#ff4455"],
          ].map(([k, v, c]) => (
            <span key={k} style={{ color: "#1a4a80" }}>
              {k} <span style={{ color: c, fontWeight: "bold" }}>{v}</span>
            </span>
          ))}
          <span style={{ color: "#00aacc" }}>{clock}</span>
        </div>
      </div>

      {/* FILTER BAR */}
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, zIndex: 50 }}>
        <FilterBar
          activeTimeframe={timeframe}
          onTimeframeChange={setTimeframe}
          sortKey={sortKey}
          onSortChange={setSortKey}
          showFavoritesOnly={showFavoritesOnly}
          onToggleFavorites={() => setShowFavoritesOnly((v) => !v)}
        />
      </div>

      {/* LEFT COLUMN — market nodes, font sizes +50% vs original (11px base → 15-16px) */}
      <div style={{ position: "absolute", left: 12, top: 108, bottom: 40, width: 240, zIndex: 30, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ color: "#0d3055", fontSize: 11, letterSpacing: "0.2em" }}>// MARKET NODES</span>
          <button
            onClick={() => setShowFavoritesOnly((v) => !v)}
            style={{
              background: showFavoritesOnly ? "rgba(255,204,0,0.15)" : "transparent",
              border: `1px solid ${showFavoritesOnly ? "#ffcc0066" : "#0a2040"}`,
              color: showFavoritesOnly ? "#ffcc00" : "#1a4a80",
              borderRadius: 4,
              fontSize: 12,
              padding: "3px 7px",
              cursor: "pointer",
              lineHeight: 1.4,
            }}
          >
            ★ {favorites.size}
          </button>
        </div>
        <div style={{ overflowY: "auto", flex: 1 }}>
          {tokens.length === 0 && (
            <div style={{ color: "#1a4a80", fontSize: 13, padding: "8px 4px", lineHeight: 1.5 }}>
              {showFavoritesOnly ? "No favorites yet — click ★ on a node." : "Loading market data…"}
            </div>
          )}
          {tokens.map((token) => {
            const isA = selectedTokenId === token.id;
            const change = token[ck] ?? 0;
            const col = cssColor(change);
            const isFav = favorites.has(token.id);
            return (
              <div
                key={token.id}
                onClick={() => setSelectedTokenId(isA ? null : token.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "7px 9px",
                  marginBottom: 3,
                  borderRadius: 6,
                  cursor: "pointer",
                  border: `1px solid ${isA ? col + "88" : "#001133"}`,
                  background: isA ? col + "12" : "rgba(0,6,22,0.6)",
                  transition: "all 0.25s ease",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(token.id);
                    }}
                    style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: isFav ? "#ffcc00" : "#0d2a55", fontSize: 14, lineHeight: 1 }}
                  >
                    ★
                  </button>
                  <div
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: col,
                      boxShadow: `0 0 6px ${col}, 0 0 12px ${col}55`,
                      flexShrink: 0,
                      opacity: 0.65 + Math.min(0.35, Math.abs(change) * 0.1),
                      transition: "all 0.4s ease",
                    }}
                  />
                  <span style={{ color: "#99bbdd", fontSize: 15, fontWeight: "bold" }}>{token.symbol}</span>
                  <span style={{ color: "#0d2a55", fontSize: 12 }}>#{token.marketCapRank}</span>
                </div>
                <span style={{ color: col, fontSize: 15, fontWeight: "bold", flexShrink: 0 }}>
                  {change > 0 ? "+" : ""}
                  {change.toFixed(2)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT COLUMN — news, font sizes +50% vs original */}
      <div style={{ position: "absolute", right: 12, top: 108, width: 280, bottom: 40, zIndex: 30, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap", gap: 6 }}>
          <span style={{ color: "#0d3055", fontSize: 11, letterSpacing: "0.2em" }}>// EVENT STREAM · 24H</span>
        </div>
        <div style={{ display: "flex", gap: 7, marginBottom: 12, flexWrap: "wrap" }}>
          {newsFilterBtn("BULLISH", "▲ BULL", bullCount, "#00ff88")}
          {newsFilterBtn("BEARISH", "▼ BEAR", bearCount, "#ff4466")}
          {neutralCount > 0 && newsFilterBtn("NEUTRAL", "◆ NEUT", neutralCount, "#ffcc00")}
        </div>
        <div style={{ overflowY: "auto", flex: 1, marginBottom: 14 }}>
          {filteredEvents.length === 0 && (
            <div style={{ color: "#1a4a80", fontSize: 13, padding: "8px 2px", lineHeight: 1.5 }}>
              No {newsFilter !== "ALL" ? newsFilter.toLowerCase() : ""} news in the last 24h.
            </div>
          )}
          {filteredEvents.map((ev, i) => {
            const pal = {
              BULLISH: { border: "#00ff8840", bg: "rgba(0,35,18,0.8)", text: "#00ff88", icon: "▲" },
              BEARISH: { border: "#ff224440", bg: "rgba(35,0,10,0.8)", text: "#ff4466", icon: "▼" },
              NEUTRAL: { border: "#ffcc0040", bg: "rgba(28,18,0,0.8)", text: "#ffcc00", icon: "◆" },
            };
            const ec = pal[ev.type] || pal.NEUTRAL;
            return (
              <div
                key={ev.id}
                style={{
                  padding: "10px 12px",
                  marginBottom: 8,
                  borderRadius: 8,
                  border: `1px solid ${ec.border}`,
                  background: ec.bg,
                  opacity: Math.max(0.45, 1 - i * 0.05),
                  boxShadow: i === 0 ? `0 0 14px ${ec.border}` : "none",
                  transition: "opacity 0.5s ease",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ color: ec.text, fontSize: 12, letterSpacing: "0.1em", opacity: 0.85 }}>{formatRelativeTime(ev.published)}</span>
                  <span style={{ color: "#1a4a80", fontSize: 12 }}>{ev.src}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <span style={{ color: ec.text, fontSize: 13 }}>{ec.icon}</span>
                  <span style={{ color: ec.text, fontSize: 12, letterSpacing: "0.15em", fontWeight: "bold" }}>{ev.type}</span>
                </div>
                <p style={{ color: ec.text + "cc", fontSize: 14, lineHeight: 1.5, margin: 0 }}>{ev.text}</p>
                {ev.link && (
                  <a
                    href={ev.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-block",
                      marginTop: 8,
                      padding: "4px 10px",
                      borderRadius: 5,
                      border: `1px solid ${ec.text}55`,
                      color: ec.text,
                      textDecoration: "none",
                      fontSize: 12,
                      fontFamily: "monospace",
                      background: "transparent",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = ec.text + "22")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    🔗 Read Source
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {/* FEAR & GREED */}
        <div style={{ border: "1px solid #0a2040", borderRadius: 10, padding: "12px 10px 8px", background: "rgba(0,6,22,0.7)", backdropFilter: "blur(4px)", flexShrink: 0 }}>
          <div style={{ color: "#0d3055", fontSize: 11, letterSpacing: "0.2em", marginBottom: 4 }}>// FEAR &amp; GREED</div>
          {fearGreed ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <FearGreedGauge value={fgValue} color={fgColor} />
              <div style={{ fontSize: 13, color: fgColor, letterSpacing: "0.12em", fontWeight: "bold", marginTop: -8 }}>{fgClassification}</div>
              <div style={{ display: "flex", justifyContent: "space-between", width: "100%", fontSize: 9, color: "#1a4a80", marginTop: 8, letterSpacing: "0.04em" }}>
                <span>FEAR</span>
                <span>NEUTRAL</span>
                <span>GREED</span>
              </div>
            </div>
          ) : (
            <div style={{ color: "#1a4a80", fontSize: 12, textAlign: "center", padding: 20 }}>Loading…</div>
          )}
        </div>
      </div>

      {!radialMenu && !selectedTokenId && (
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,95px)", zIndex: 20, pointerEvents: "none", textAlign: "center" }}>
          <span style={{ color: "#0d2a55", fontSize: 9, letterSpacing: "0.3em" }}>CLICK NUCLEUS → COMMAND MENU</span>
        </div>
      )}

      {selToken && <TokenModal token={selToken} onClose={() => setSelectedTokenId(null)} />}

      {radialMenu && <RadialMenu x={radialMenu.x} y={radialMenu.y} onClose={() => setRadialMenu(null)} />}

      {/* BOTTOM BAR */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "6px clamp(10px,2vw,20px)",
          borderTop: "1px solid rgba(0,40,100,0.3)",
          background: "rgba(0,5,16,0.6)",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span style={{ color: "#0d2a55", fontSize: 9, letterSpacing: "0.1em", marginRight: 4 }}>SHOW</span>
          {COIN_PRESETS.map((n) => (
            <button
              key={n}
              onClick={() => setMaxCoins(n)}
              style={{
                background: maxCoins === n ? "rgba(0,170,255,0.15)" : "transparent",
                border: `1px solid ${maxCoins === n ? "#00aaff66" : "#0a2040"}`,
                color: maxCoins === n ? "#00aaff" : "#1a4a80",
                borderRadius: 4,
                padding: "2px 6px",
                cursor: "pointer",
                fontSize: 9,
                boxShadow: maxCoins === n ? "0 0 8px #00aaff33" : "none",
                transition: "all 0.2s ease",
                fontFamily: "'Courier New',monospace",
              }}
            >
              {n >= 100 ? n : `TOP ${n}`}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 20, fontSize: 9 }}>
          <span style={{ color: "#00aa55" }}>
            ▲ BULL <span style={{ color: "#00ff88", fontWeight: "bold" }}>{bullTokenCount}</span>
          </span>
          <span style={{ color: "#882233" }}>
            ▼ BEAR <span style={{ color: "#ff4466", fontWeight: "bold" }}>{bearTokenCount}</span>
          </span>
        </div>
        <div style={{ color: "#0d2a55", fontSize: 9, letterSpacing: "0.15em" }}>CLICK NUCLEUS → MENU · CLICK STAR → DETAIL</div>
      </div>

      <style>{`@keyframes ping{75%,100%{transform:scale(2);opacity:0}}`}</style>
    </div>
  );
}