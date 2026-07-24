// src/types.ts
export type TimeFrame = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w' | '1M' | '1Y';
export type SortKey = 'performance' | 'marketCap' | 'volume';

export interface Token {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change1h: number;
  change4h?: number;
  change24h: number;
  change7d: number;
  change30d?: number;
  change1y?: number;
  marketCap: number;
  volume24h: number;
  marketCapRank: number;
  dominance?: number;
  logo?: string;
  sparklineData?: number[];
  alert?: boolean; // если есть
}

export interface NewsEvent {
  id: string;
  type: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  text: string;
  src: string;
  published: string;
}