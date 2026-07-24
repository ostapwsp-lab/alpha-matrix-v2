export default function FearGreedGauge({ value, color }) {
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
