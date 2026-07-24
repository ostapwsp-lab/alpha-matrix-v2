const RADIAL_ITEMS = [
  { label: "PORTFOLIO", icon: "◈", color: "#00ffcc" },
  { label: "SCANNER", icon: "⊕", color: "#00aaff" },
  { label: "ALERTS", icon: "⚡", color: "#ffcc00" },
  { label: "SETTINGS", icon: "⚙", color: "#8888ff" },
  { label: "DATA FEED", icon: "◉", color: "#ff8844" },
];

export default function RadialMenu({ x, y, onClose }) {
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
