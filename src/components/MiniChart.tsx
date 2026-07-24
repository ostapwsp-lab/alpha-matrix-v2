import React, { useMemo } from 'react';

interface MiniChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  strokeWidth?: number;
  gradient?: boolean;
}

const MiniChart: React.FC<MiniChartProps> = ({
  data,
  width = 120,
  height = 40,
  color,
  strokeWidth = 1.5,
  gradient = true,
}) => {
  const trendColor = useMemo(() => {
    if (color) return color;
    if (data.length < 2) return '#4488ff';
    const first = data[0];
    const last = data[data.length - 1];
    if (last > first) return '#00ff88';
    if (last < first) return '#ff4466';
    return '#4488ff';
  }, [data, color]);

  const pathD = useMemo(() => {
    if (data.length < 2) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const padding = 2;
    const w = width - padding * 2;
    const h = height - padding * 2;

    return data
      .map((value, index) => {
        const x = padding + (index / (data.length - 1)) * w;
        const y = padding + h - ((value - min) / range) * h;
        return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [data, width, height]);

  const gradientId = useMemo(() => `grad-${Math.random().toString(36).substr(2, 8)}`, []);

  if (data.length < 2) {
    return <div className="text-[#1a4a80] text-[8px]">No data</div>;
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {gradient && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={trendColor} stopOpacity="0.3" />
            <stop offset="100%" stopColor={trendColor} stopOpacity="0.0" />
          </linearGradient>
          <filter id={`glow-${gradientId}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}
      {gradient && pathD && (
        <path
          d={`${pathD} L ${width - 2} ${height - 2} L 2 ${height - 2} Z`}
          fill={`url(#${gradientId})`}
          opacity="0.5"
        />
      )}
      {pathD && (
        <path
          d={pathD}
          fill="none"
          stroke={trendColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#glow-${gradientId})`}
        />
      )}
      {data.length > 1 && (
        <circle
          cx={width - 2}
          cy={2 + (height - 4) * (1 - (data[data.length - 1] - Math.min(...data)) / (Math.max(...data) - Math.min(...data) || 1))}
          r="2"
          fill={trendColor}
          filter={`url(#glow-${gradientId})`}
        />
      )}
    </svg>
  );
};

export default MiniChart;