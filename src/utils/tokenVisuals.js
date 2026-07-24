const CHANGE_KEYS = {
  "1h": "change1h",
  "24h": "change24h",
  "7d": "change7d",
  "14d": "change14d",
  "30d": "change30d",
  "200d": "change200d",
  "1y": "change1y",
};

export function changeKeyFor(tf) {
  return CHANGE_KEYS[tf] ?? "change24h";
}

export function cssColor(c) {
  if (c > 2) return "#00ff88";
  if (c > 0) return "#00aaff";
  if (c > -2) return "#ff6644";
  return "#ff1133";
}
