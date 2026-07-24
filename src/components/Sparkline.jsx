import React, { useMemo, useEffect, useRef } from "react";

const BULL = "#00ff88";
const BEAR = "#ff3355";
const DIM = "#0e2440";

export default function Sparkline({ data, width = 440, height = 120 }) {
  const pathRef = useRef(null);

  const { linePath, fillPath, color, dotX, dotY } = useMemo(() => {
    if (!data || data.length < 2) {
      return { linePath: "", fillPath: "", color: "#ffcc00", dotX: 0, dotY: 0 };
    }

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const pad = { t: 10, b: 10, l: 4, r: 4 };
    const w = width - pad.l - pad.r;
    const h = height - pad.t - pad.b;

    const pts = data.map((v, i) => ({
      x: pad.l + (i / (data.length - 1)) * w,
      y: pad.t + h - ((v - min) / range) * h,
    }));

    const line = pts
      .map((p, i) => {
        if (i === 0) return `M ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        const prev = pts[i - 1];
        const cpx = (prev.x + p.x) / 2;
        return `C ${cpx.toFixed(1)},${prev.y.toFixed(1)} ${cpx.toFixed(1)},${p.y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" ");

    const fill = `${line} L ${pts[pts.length - 1].x.toFixed(1)},${(height - pad.b).toFixed(1)} L ${pts[0].x.toFixed(1)},${(height - pad.b).toFixed(1)} Z`;
    const col = data[data.length - 1] >= data[0] ? BULL : BEAR;
    const last = pts[pts.length - 1];

    return { linePath: line, fillPath: fill, color: col, dotX: last.x, dotY: last.y };
  }, [data, width, height]);

  useEffect(() => {
    if (!pathRef.current) return;
    const len = pathRef.current.getTotalLength?.() ?? 600;
    pathRef.current.style.strokeDasharray = `${len}`;
    pathRef.current.style.strokeDashoffset = `${len}`;
    pathRef.current.style.transition = "stroke-dashoffset 1.1s cubic-bezier(.4,0,.2,1)";

    let raf1, raf2;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (pathRef.current) pathRef.current.style.strokeDashoffset = "0";
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [data]);

  const gradId = useMemo(() => `sg-${Math.random().toString(36).slice(2, 8)}`, []);
  const glowId = `gw-${gradId}`;

  if (!linePath) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: DIM, fontSize: 11 }}>
        No chart data
      </div>
    );
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {[0.25, 0.5, 0.75].map((f, i) => (
        <line key={i} x1={4} y1={10 + (height - 20) * f} x2={width - 4} y2={10 + (height - 20) * f} stroke={DIM} strokeWidth="0.5" strokeDasharray="3,5" />
      ))}

      <path d={fillPath} fill={`url(#${gradId})`} opacity="0.9" />
      <path ref={pathRef} d={linePath} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${glowId})`} />

      <circle cx={dotX} cy={dotY} r="5" fill="#050c1a" stroke={color} strokeWidth="1.5" filter={`url(#${glowId})`} />
      <circle cx={dotX} cy={dotY} r="2.5" fill={color} />
    </svg>
  );
}