// src/types.ts
//
// These intervals match what CoinGecko's /coins/markets endpoint actually
// returns via price_change_percentage — see useCoinGeckoMarketData.js.
// There is no 1m/5m/15m/4h/1d/1w/1M data; don't reintroduce those.
export type TimeFrame = '1h' | '24h' | '7d' | '14d' | '30d' | '200d' | '1y';
export type SortKey = 'performance' | 'marketCap' | 'volume';

export interface Token {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change1h: number;
  change24h: number;
  change7d: number;
  change14d: number;
  change30d: number;
  change200d: number;
  change1y: number;
  marketCap: number;
  volume24h: number;
  marketCapRank: number;
  logo?: string;
  sparklineData?: number[];
  alert?: boolean;
}

export interface NewsEvent {
  id: string;
  type: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  text: string;
  src: string;
  published: string;
}