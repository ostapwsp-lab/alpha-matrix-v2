import { useState, useEffect, useRef, useMemo } from "react";
import * as THREE from "three";
import { useCoinGeckoMarketData } from "./hooks/useCoinGeckoMarketData.js";
import FilterBar from "./components/FilterBar";
import TokenModal from "./components/TokenModal";

// ===================== RADIAL MENU =====================

const RADIAL_ITEMS = [
  { label: "PORTFOLIO", icon: "◈", color: "#00ffcc" },
  { label: "SCANNER", icon: "⊕", color: "#00aaff" },
  { label: "ALERTS", icon: "⚡", color: "#ffcc00" },
  { label: "SETTINGS", icon: "⚙", color: "#8888ff" },
  { label: "DATA FEED", icon: "◉", color: "#ff8844" },
];

function RadialMenu({ x, y, onClose }) {
  const R = 90;
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 30 }} onClick={onClose} />
      <div style={{ position: "fixed", left: x, top: y, zIndex: 40, pointerEvents: "none" }}>
        <svg style={{ position: "absolute", left: -(R + 24), top: -(R + 24), width: (R + 24) * 2, height: (R + 24) * 2, pointerEvents: "none" }}>
          <circle cx={R + 24} cy={R + 24} r={R + 4} fill="none" stroke="rgba(0,200,255,0.07)" strokeWidth="1" strokeDasharray="2,7" />
          <circle cx={R + 24} cy={R + 24} r={R} fill="none" stroke="rgba(0,200,255,0.2)" strokeWidth="1" strokeDasharray="4,4" />
          <circle cx={R + 24} cy={R + 24} r={R * 0.28} fill="rgba(0,25,70,0.7)" stroke="rgba(0,200,255,0.35)" strokeWidth="1" />
          {RADIAL_ITEMS.map((_, i) => {
            const a = (i / RADIAL_ITEMS.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <line key={i} x1={R + 24} y1={R + 24} x2={R + 24 + Math.cos(a) * R} y2={R + 24 + Math.sin(a) * R} stroke="rgba(0,170,255,0.12)" strokeWidth="1" strokeDasharray="2,5" />
            );
          })}
        </svg>
        <div style={{ position: "absolute", width: 12, height: 12, borderRadius: "50%", border: "1px solid #00eeff", background: "rgba(0,200,255,0.25)", left: -6, top: -6 }} />
        {RADIAL_ITEMS.map((item, i) => {
          const a = (i / RADIAL_ITEMS.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <button
              key={item.label}
              onClick={onClose}
              style={{
                position: "absolute",
                pointerEvents: "auto",
                left: Math.cos(a) * R - 32,
                top: Math.sin(a) * R - 24,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
                padding: "7px 10px",
                borderRadius: 8,
                border: `1px solid ${item.color}44`,
                background: "rgba(0,5,20,0.94)",
                boxShadow: `0 0 16px ${item.color}22,inset 0 0 8px ${item.color}08`,
                cursor: "pointer",
                transition: "transform 0.15s ease",
                fontFamily: "monospace",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.12)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              <span style={{ color: item.color, fontSize: 13, lineHeight: 1 }}>{item.icon}</span>
              <span style={{ color: item.color + "cc", fontSize: 8, letterSpacing: "0.15em", whiteSpace: "nowrap" }}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ===================== FEAR & GREED GAUGE =====================

function FearGreedGauge({ value, color }) {
  const size = 180,
    cx = size / 2,
    cy = size / 2 + 6,
    radius = 72,
    strokeWidth = 14;
  const angleForValue = (v) => Math.PI - (v / 100) * Math.PI;
  const zones = [
    { from: 0, to: 25, color: "#ff2244" },
    { from: 25, to: 45, color: "#ff8844" },
    { from: 45, to: 55, color: "#ffcc00" },
    { from: 55, to: 75, color: "#88cc00" },
    { from: 75, to: 100, color: "#00ff88" },
  ];
  const arcPoint = (v) => {
    const a = angleForValue(v);
    return [cx + radius * Math.cos(a), cy - radius * Math.sin(a)];
  };
  const needleAngle = angleForValue(value ?? 50);
  const needleLen = radius - strokeWidth / 2 - 4;
  const nx = cx + needleLen * Math.cos(needleAngle);
  const ny = cy - needleLen * Math.sin(needleAngle);
  return (
    <svg width={size} height={size * 0.66} viewBox={`0 0 ${size} ${size * 0.66}`}>
      {zones.map((z, i) => {
        const [x1, y1] = arcPoint(z.from),
          [x2, y2] = arcPoint(z.to);
        return (
          <path
            key={i}
            d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
            fill="none"
            stroke={z.color}
            strokeWidth={strokeWidth}
            strokeLinecap={i === 0 || i === zones.length - 1 ? "round" : "butt"}
            opacity={0.85}
          />
        );
      })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill={color} />
      <circle cx={cx} cy={cy} r={9} fill="none" stroke={color} strokeWidth={1} opacity={0.4} />
      <text x={cx} y={cy - 22} textAnchor="middle" fontSize="26" fontWeight="bold" fill={color} fontFamily="'Courier New',monospace">
        {value ?? "—"}
      </text>
    </svg>
  );
}

// ===================== UTILITIES =====================

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const COIN_PRESETS = [15, 30, 50, 100, 250, 500, 1000];

function marketCapToScale(marketCap, minCap, maxCap) {
  if (!marketCap || !maxCap || maxCap <= minCap) return 1;
  const logMin = Math.log10(Math.max(minCap, 1));
  const logMax = Math.log10(Math.max(maxCap, 10));
  const logVal = Math.log10(Math.max(marketCap, 1));
  const t = (logVal - logMin) / (logMax - logMin);
  return 0.55 + Math.max(0, Math.min(1, t)) * 2.2;
}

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

function cssColor(c) {
  if (c > 2) return "#00ff88";
  if (c > 0) return "#00aaff";
  if (c > -2) return "#ff6644";
  return "#ff1133";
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

function fibonacci3D(i, n, r) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  return new THREE.Vector3(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi));
}

function getTokenPlatform(token) {
  if (token.platforms && typeof token.platforms === "object") {
    const platforms = Object.keys(token.platforms);
    if (platforms.length > 0) {
      const p = platforms[0].toLowerCase();
      if (p.includes("bitcoin")) return "Bitcoin";
      if (p.includes("ethereum")) return "Ethereum";
      if (p.includes("solana")) return "Solana";
      if (p.includes("binance-smart-chain") || p.includes("bsc")) return "BNB Chain";
      if (p.includes("avalanche")) return "Avalanche";
      if (p.includes("polygon-pos")) return "Polygon";
      return p.charAt(0).toUpperCase() + p.slice(1);
    }
  }
  if (token.categories && Array.isArray(token.categories)) {
    const cats = token.categories.map((c) => c.toLowerCase());
    if (cats.some((c) => c.includes("bitcoin"))) return "Bitcoin";
    if (cats.some((c) => c.includes("ethereum"))) return "Ethereum";
    if (cats.some((c) => c.includes("solana"))) return "Solana";
    if (cats.some((c) => c.includes("binance"))) return "BNB Chain";
    if (cats.some((c) => c.includes("avalanche"))) return "Avalanche";
    if (cats.some((c) => c.includes("polygon"))) return "Polygon";
  }
  return "Other";
}

function getPlatformColor(platform) {
  const colors = {
    Bitcoin: "#f7931a",
    Ethereum: "#8a2be2",
    Solana: "#14f195",
    "BNB Chain": "#f0b90b",
    Avalanche: "#e84142",
    Polygon: "#8247e5",
    Other: "#4488ff",
  };
  return colors[platform] || "#4488ff";
}

function makeSharedGlowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const cx = size / 2,
    cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0.0, "rgba(255,255,255,1.0)");
  grad.addColorStop(0.15, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.35)");
  grad.addColorStop(0.7, "rgba(255,255,255,0.08)");
  grad.addColorStop(1.0, "rgba(255,255,255,0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeSharedSpikeTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  function drawSpike(angle) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);
    const spikeGrad = ctx.createLinearGradient(-size / 2, 0, size / 2, 0);
    spikeGrad.addColorStop(0.0, "rgba(255,255,255,0)");
    spikeGrad.addColorStop(0.45, "rgba(255,255,255,0.55)");
    spikeGrad.addColorStop(0.5, "rgba(255,255,255,1)");
    spikeGrad.addColorStop(0.55, "rgba(255,255,255,0.55)");
    spikeGrad.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = spikeGrad;
    ctx.fillRect(-size / 2, -1, size, 2);
    ctx.restore();
  }
  drawSpike(0);
  drawSpike(Math.PI / 2);
  drawSpike(Math.PI / 4);
  drawSpike(-Math.PI / 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// ===================== MAIN COMPONENT =====================

export default function AlphaMatrix() {
  const mountRef = useRef(null);
  const labelsRef = useRef(null);
  const sceneRef = useRef({});
  const prevEvLen = useRef(0);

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

  const changeKeyFor = (tf) => (tf === "1h" ? "change1h" : tf === "7d" ? "change7d" : "change24h");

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

  // ---------- 3D SCENE ----------
  useEffect(() => {
    const mount = mountRef.current;
    const labelsEl = labelsRef.current;
    if (!mount || !labelsEl) return;

    const W = mount.clientWidth,
      H = mount.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000510, 0.014);
    const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 300);
    camera.position.set(0, 2.5, 13);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0x001133, 5));
    const coreLight = new THREE.PointLight(0x0077ff, 8, 35);
    scene.add(coreLight);
    const rimA = new THREE.DirectionalLight(0x00ffcc, 1.1);
    rimA.position.set(-8, 6, -4);
    scene.add(rimA);
    const rimB = new THREE.DirectionalLight(0xff0066, 0.3);
    rimB.position.set(8, -5, 5);
    scene.add(rimB);

    const bgCount = 1500;
    const bgPos = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      bgPos[i * 3] = (Math.random() - 0.5) * 160;
      bgPos[i * 3 + 1] = (Math.random() - 0.5) * 160;
      bgPos[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    const bgStars = new THREE.Points(bgGeo, new THREE.PointsMaterial({ color: 0x8899ff, size: 0.07, transparent: true, opacity: 0.25 }));
    scene.add(bgStars);

    const grid = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x001133, wireframe: true, transparent: true, opacity: 0.1 })
    );
    grid.rotation.x = -Math.PI / 2;
    grid.position.y = -8;
    scene.add(grid);

    const nucleusGroup = new THREE.Group();
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 128, 128),
      new THREE.MeshPhongMaterial({ color: 0x000820, emissive: 0x0033bb, emissiveIntensity: 1.4, shininess: 600, specular: 0x00ddff })
    );
    nucleusGroup.add(coreMesh);

    const plasmaShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.01, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0x0000ff, emissive: 0x0055ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.18, side: THREE.FrontSide, depthWrite: false })
    );
    nucleusGroup.add(plasmaShell);

    nucleusGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 3), new THREE.MeshBasicMaterial({ color: 0x0088ff, wireframe: true, transparent: true, opacity: 0.22 })));
    nucleusGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.09, 24, 14), new THREE.MeshBasicMaterial({ color: 0x004dff, wireframe: true, transparent: true, opacity: 0.12 })));

    const haloData = [
      { r: 1.4, op: 0.07 },
      { r: 1.75, op: 0.045 },
      { r: 2.15, op: 0.025 },
      { r: 2.7, op: 0.012 },
    ];
    haloData.forEach(({ r, op }) => {
      nucleusGroup.add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), new THREE.MeshBasicMaterial({ color: 0x0055ff, transparent: true, opacity: op, side: THREE.BackSide, depthWrite: false })));
    });

    const nucleusRings = [];
    const ringDefs = [
      { r: 1.48, thick: 0.018, col: 0x00ffff, op: 0.9, spd: 0.5 },
      { r: 1.68, thick: 0.011, col: 0x0099ff, op: 0.65, spd: 0.32 },
      { r: 1.86, thick: 0.007, col: 0x0055cc, op: 0.4, spd: 0.55 },
      { r: 2.05, thick: 0.005, col: 0x003399, op: 0.22, spd: 0.18 },
      { r: 2.28, thick: 0.003, col: 0x001166, op: 0.15, spd: 0.38 },
    ];
    ringDefs.forEach((d, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(d.r, d.thick, 8, 160), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: d.op }));
      ring.rotation.x = Math.PI / 3 + i * (Math.PI / 5.5);
      ring.rotation.y = i * (Math.PI / 3.8);
      ring.userData.ringSpeed = d.spd;
      nucleusGroup.add(ring);
      nucleusRings.push(ring);
    });

    const bandMesh = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.035, 4, 180), new THREE.MeshBasicMaterial({ color: 0x00eeff, transparent: true, opacity: 0.55 }));
    nucleusGroup.add(bandMesh);

    const nucleusInnerLight = new THREE.PointLight(0x003fff, 4, 6);
    nucleusGroup.add(nucleusInnerLight);
    scene.add(nucleusGroup);

    [
      [4.0, 0],
      [5.8, 1],
      [7.2, 2],
    ].forEach(([r, i]) => {
      const orb = new THREE.Mesh(new THREE.TorusGeometry(r, 0.007, 4, 240), new THREE.MeshBasicMaterial({ color: 0x001a44, transparent: true, opacity: 0.14 - i * 0.04 }));
      orb.rotation.x = Math.PI / 2 + i * 0.35;
      orb.rotation.z = i * 0.55;
      scene.add(orb);
    });

    sceneRef.current.scene = scene;
    sceneRef.current.camera = camera;
    sceneRef.current.labelsEl = labelsEl;
    sceneRef.current.starMeshes = [];
    sceneRef.current.starSprites = [];
    sceneRef.current.starSpikes = [];
    sceneRef.current.labelEls = [];
    sceneRef.current.connectorLines = [];
    sceneRef.current.nucleusRings = nucleusRings;
    sceneRef.current.plasmaShell = plasmaShell;
    sceneRef.current.bandMesh = bandMesh;
    sceneRef.current.layerGroups = [];
    sceneRef.current.layerGroupAxes = [];
    sceneRef.current.layerGroupSpeeds = [];

    const probePool = [];
    function spawnProbe(type) {
      const pal = { BULLISH: 0x00ff88, BEARISH: 0xff2244, NEUTRAL: 0xffcc00 };
      const col = pal[type] || 0xffcc00;
      const angle = Math.random() * Math.PI * 2,
        elev = 0.25 + Math.random() * 0.45,
        dist = 10 + Math.random() * 4;
      const sp = new THREE.Vector3(Math.cos(angle) * dist * Math.cos(elev), Math.sin(elev) * dist * 0.5 + 3.5, Math.sin(angle) * dist * Math.cos(elev));
      const probe = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 6), new THREE.MeshBasicMaterial({ color: col }));
      probe.position.copy(sp);
      probe.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false })));
      const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints([sp.clone(), sp.clone()]), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.28 }));
      scene.add(probe);
      scene.add(trail);
      probePool.push({
        mesh: probe,
        trail,
        dir: new THREE.Vector3().subVectors(new THREE.Vector3(), sp).normalize(),
        speed: 2.8 + Math.random() * 1.8,
        startPos: sp.clone(),
        type,
        hit: false,
        life: 1.0,
      });
    }

    const raycaster = new THREE.Raycaster(),
      mouseNDC = new THREE.Vector2();
    function onMouseClick(e) {
      const rect = mount.getBoundingClientRect();
      mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNDC.y = ((e.clientY - rect.top) / rect.height) * -2 + 1;
      raycaster.setFromCamera(mouseNDC, camera);
      if (raycaster.intersectObject(coreMesh, false).length > 0) {
        setRadialMenu({ x: e.clientX, y: e.clientY });
        return;
      }
      const h = raycaster.intersectObjects(sceneRef.current.starMeshes, false);
      if (h.length > 0) {
        setSelectedTokenId(h[0].object.userData.tokenId);
        setRadialMenu(null);
        return;
      }
      setRadialMenu(null);
    }
    mount.addEventListener("click", onMouseClick);

    let animId;
    const clk = new THREE.Clock();
    let time = 0;
    const baseCol = new THREE.Color(0x0077ff);

    function animate() {
      animId = requestAnimationFrame(animate);
      const delta = clk.getDelta();
      time += delta;

      nucleusGroup.rotation.y += delta * 0.38;
      nucleusGroup.rotation.x += delta * 0.09;
      nucleusRings.forEach((r) => {
        r.rotation.z += delta * r.userData.ringSpeed;
      });
      bandMesh.rotation.z += delta * 1.1;
      plasmaShell.material.emissiveIntensity = 0.6 + Math.sin(time * 2.3) * 0.35;
      plasmaShell.material.opacity = 0.12 + Math.sin(time * 1.7) * 0.06;
      nucleusInnerLight.intensity = 4 + Math.sin(time * 2.5) * 2;
      coreLight.intensity = 8 + Math.sin(time * 1.9) * 3;
      coreLight.color.lerp(baseCol, delta * 1.8);

      const { layerGroups, layerGroupAxes, layerGroupSpeeds, starMeshes, labelEls, connectorLines } = sceneRef.current;
      layerGroups.forEach((group, idx) => {
        if (layerGroupAxes[idx] && layerGroupSpeeds[idx]) {
          group.rotateOnWorldAxis(layerGroupAxes[idx], layerGroupSpeeds[idx] * delta);
        }
      });

      const rect = mount.getBoundingClientRect();
      starMeshes.forEach((star, i) => {
        const worldPos = star.getWorldPosition(new THREE.Vector3());
        if (labelEls[i]) {
          const sp = worldPos.clone().project(camera);
          const sx = ((sp.x + 1) / 2) * rect.width;
          const sy = (-(sp.y - 1) / 2) * rect.height;
          labelEls[i].style.left = sx + 14 + "px";
          labelEls[i].style.top = sy - 5 + "px";
          labelEls[i].style.display = sp.z < 1 ? "block" : "none";
        }
        if (connectorLines[i]) {
          const posAttr = connectorLines[i].geometry.attributes.position;
          posAttr.setXYZ(1, worldPos.x, worldPos.y, worldPos.z);
          posAttr.needsUpdate = true;
        }
      });

      for (let i = probePool.length - 1; i >= 0; i--) {
        const p = probePool[i];
        if (p.hit) {
          p.life -= delta * 1.6;
          p.mesh.material.opacity = Math.max(0, p.life);
          p.trail.material.opacity = Math.max(0, p.life * 0.28);
          if (p.life <= 0) {
            scene.remove(p.mesh);
            scene.remove(p.trail);
            probePool.splice(i, 1);
          }
          continue;
        }
        p.mesh.position.addScaledVector(p.dir, p.speed * delta);
        p.mesh.lookAt(0, 0, 0);
        p.mesh.rotateX(Math.PI / 2);
        p.trail.geometry.setFromPoints([p.startPos, p.mesh.position.clone()]);
        if (p.mesh.position.length() < 1.65) {
          p.hit = true;
          coreLight.color.setHex(p.type === "BULLISH" ? 0x00ff88 : p.type === "BEARISH" ? 0xff2244 : 0xffcc00);
          coreLight.intensity = 22;
        }
      }

      camera.position.x = Math.sin(time * 0.075) * 1.4;
      camera.position.y = 2.5 + Math.cos(time * 0.055) * 0.9;
      camera.lookAt(0, 0, 0);
      bgStars.rotation.y += delta * 0.016;
      renderer.render(scene, camera);
    }
    animate();

    function onResize() {
      const W = mount.clientWidth,
        H = mount.clientHeight;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      renderer.setSize(W, H);
    }
    window.addEventListener("resize", onResize);
    sceneRef.current.coreLight = coreLight;
    sceneRef.current.spawnProbe = spawnProbe;
    sceneRef.current.animId = () => animId;

    return () => {
      cancelAnimationFrame(animId);
      mount.removeEventListener("click", onMouseClick);
      window.removeEventListener("resize", onResize);
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      renderer.dispose();
      sceneRef.current.labelEls?.forEach((el) => el.remove());
    };
  }, []);

  // ---------- REBUILD STARS ----------
  useEffect(() => {
    const { scene, labelsEl } = sceneRef.current;
    if (!scene || !labelsEl || tokens.length === 0) return;

    const disposeMesh = (m) => {
      if (m.material) {
        if (m.material.map) m.material.map.dispose();
        m.material.dispose();
      }
      if (m.geometry) m.geometry.dispose();
    };
    (sceneRef.current.starMeshes || []).forEach((m) => {
      m.parent?.remove(m);
      disposeMesh(m);
    });
    (sceneRef.current.starSprites || []).forEach((s) => {
      s.parent?.remove(s);
      if (s.material.map) s.material.map.dispose();
      s.material.dispose();
    });
    (sceneRef.current.starSpikes || []).forEach((s) => {
      s.parent?.remove(s);
      if (s.material.map) s.material.map.dispose();
      s.material.dispose();
    });
    (sceneRef.current.connectorLines || []).forEach((l) => {
      scene.remove(l);
      l.geometry.dispose();
      l.material.dispose();
    });
    (sceneRef.current.labelEls || []).forEach((el) => el.remove());
    (sceneRef.current.layerGroups || []).forEach((g) => scene.remove(g));

    const sharedGlowTex = makeSharedGlowTexture();
    const sharedSpikeTex = makeSharedSpikeTexture();

    const layerGroups = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    const layerGroupAxes = layerGroups.map(() => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
    const layerGroupSpeeds = layerGroups.map(() => 0.02 + Math.random() * 0.04);
    layerGroups.forEach((g) => scene.add(g));

    const starMeshes = [],
      starSprites = [],
      starSpikes = [],
      labelEls = [],
      connectorLines = [];

    tokens.forEach((token, i) => {
      const platform = getTokenPlatform(token);
      const branchColor = getPlatformColor(platform);
      const layerIndex = i % 3;
      const r = 4.2 + layerIndex * 1.4 + Math.random() * 0.6;
      const pos = fibonacci3D(i, tokens.length, r);
      const group = layerGroups[layerIndex];

      const star = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4488ff, transparent: true, opacity: 0.0 }));
      star.position.copy(pos);
      star.userData = { tokenId: token.id, tokenIdx: i, baseSpriteScale: 1, platformColor: branchColor };
      group.add(star);
      starMeshes.push(star);

      const glowMat = new THREE.SpriteMaterial({ map: sharedGlowTex, color: branchColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.position.copy(pos);
      glowSprite.scale.setScalar(0.65);
      group.add(glowSprite);
      starSprites.push(glowSprite);

      const spikeMat = new THREE.SpriteMaterial({ map: sharedSpikeTex, color: branchColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
      const spikeSprite = new THREE.Sprite(spikeMat);
      spikeSprite.position.copy(pos);
      spikeSprite.scale.setScalar(0.5);
      group.add(spikeSprite);
      starSpikes.push(spikeSprite);

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, pos.x, pos.y, pos.z]), 3));
      const darkened = new THREE.Color(branchColor).multiplyScalar(0.45);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: darkened, transparent: true, opacity: 0.18 }));
      scene.add(line);
      connectorLines.push(line);

      const el = document.createElement("div");
      el.style.cssText = `position:absolute;font-size:9px;font-family:monospace;color:${branchColor};text-shadow:0 0 6px ${branchColor};pointer-events:none;user-select:none;white-space:nowrap;`;
      el.textContent = token.symbol;
      labelsEl.appendChild(el);
      labelEls.push(el);
    });

    sceneRef.current.starMeshes = starMeshes;
    sceneRef.current.starSprites = starSprites;
    sceneRef.current.starSpikes = starSpikes;
    sceneRef.current.labelEls = labelEls;
    sceneRef.current.connectorLines = connectorLines;
    sceneRef.current.layerGroups = layerGroups;
    sceneRef.current.layerGroupAxes = layerGroupAxes;
    sceneRef.current.layerGroupSpeeds = layerGroupSpeeds;
    sceneRef.current.sharedGlowTex = sharedGlowTex;
    sceneRef.current.sharedSpikeTex = sharedSpikeTex;
  }, [tokenSetKey]);

  // ---------- UPDATE STAR COLORS ----------
  useEffect(() => {
    const { starMeshes, starSprites, starSpikes, labelEls } = sceneRef.current;
    if (!starMeshes || starMeshes.length === 0) return;
    const ck = changeKeyFor(timeframe);
    tokens.forEach((token, i) => {
      const star = starMeshes[i];
      if (!star) return;
      const change = token[ck] ?? 0;
      const css = cssColor(change);
      const trendColor = new THREE.Color(css);
      const baseColor = star.userData.platformColor || "#4488ff";
      const mixedColor = change !== 0 ? new THREE.Color(baseColor).lerp(trendColor, Math.min(0.7, Math.abs(change) * 0.2)) : new THREE.Color(baseColor);
      const glowOpacity = Math.min(0.95, 0.5 + Math.abs(change) * 0.1);
      const spikeOpacity = Math.min(0.8, 0.3 + Math.abs(change) * 0.08);
      const capScale = marketCapToScale(token.marketCap, marketCapRange.min, marketCapRange.max);
      const moveBoost = 1 + Math.min(0.6, Math.abs(change) * 0.055);
      const finalScale = capScale * moveBoost;

      star.userData.baseSpriteScale = finalScale;
      star.scale.setScalar(finalScale);

      if (starSprites[i]) {
        starSprites[i].material.color.copy(mixedColor);
        starSprites[i].material.opacity = glowOpacity;
        starSprites[i].scale.setScalar(finalScale * 0.85);
      }
      if (starSpikes[i]) {
        starSpikes[i].material.color.copy(mixedColor);
        starSpikes[i].material.opacity = spikeOpacity;
        starSpikes[i].scale.setScalar(finalScale * 0.6);
      }
      if (labelEls?.[i]) {
        labelEls[i].style.color = css;
        labelEls[i].style.textShadow = `0 0 8px ${css}`;
        labelEls[i].textContent = favorites.has(token.id) ? `★ ${token.symbol}` : token.symbol;
      }
    });
  }, [tokens, marketCapRange, favorites, timeframe]);

  // ---------- PROBES ----------
  useEffect(() => {
    if (events.length > prevEvLen.current && sceneRef.current.spawnProbe) {
      const newEvent = events[0];
      sceneRef.current.spawnProbe(newEvent?.type);
      setImpactFlash(newEvent?.type);
      setTimeout(() => setImpactFlash(null), 700);
    }
    prevEvLen.current = events.length;
  }, [events]);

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
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, zIndex: 30 }}>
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