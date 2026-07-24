import { useState, useEffect, useRef } from "react";

const COINGECKO_BASE = "/api";
const ALERT_THRESHOLD = 5;
const CACHE_KEY = "coingecko_cache";
const CACHE_TTL = 600_000; // 10 минут
const RETRY_DELAY = 900_000; // 15 минут при 429
const PER_PAGE = 250;

// This is the full set of intervals CoinGecko's /coins/markets endpoint
// accepts for `price_change_percentage` — there is no finer-grained option
// (no 1m/5m/15m/4h/1d/1w/1M). Requesting anything outside this list either
// errors or silently falls back to 24h data under a different label.
const CHANGE_INTERVALS = "1h,24h,7d,14d,30d,200d,1y";

function buildUrl(page, perPage) {
  const params = new URLSearchParams({
    vs_currency: "usd",
    order: "market_cap_desc",
    per_page: String(perPage),
    page: String(page),
    sparkline: "true",
    price_change_percentage: CHANGE_INTERVALS,
  });
  return `${COINGECKO_BASE}/coins/markets?${params}`;
}

function mapCoin(coin) {
  return {
    id: coin.id,
    symbol: coin.symbol?.toUpperCase() ?? coin.id,
    name: coin.name,
    price: coin.current_price ?? 0,
    change1h: coin.price_change_percentage_1h_in_currency ?? 0,
    change24h: coin.price_change_percentage_24h ?? 0,
    change7d: coin.price_change_percentage_7d_in_currency ?? 0,
    change14d: coin.price_change_percentage_14d_in_currency ?? 0,
    change30d: coin.price_change_percentage_30d_in_currency ?? 0,
    change200d: coin.price_change_percentage_200d_in_currency ?? 0,
    change1y: coin.price_change_percentage_1y_in_currency ?? 0,
    marketCap: coin.market_cap ?? 0,
    marketCapRank: coin.market_cap_rank ?? 0,
    volume24h: coin.total_volume ?? 0,
    alert: Math.abs(coin.price_change_percentage_24h ?? 0) >= ALERT_THRESHOLD,
    sparklineData: coin.sparkline_in_7d?.price ?? [],
  };
}

export function useCoinGeckoMarketData(maxCoins = 50) {
  const [tokens, setTokens] = useState([]);
  const [status, setStatus] = useState("loading");
  const [lastUpdated, setLastUpdated] = useState(null);
  const timerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const maxCoinsRef = useRef(maxCoins);
  const isMounted = useRef(true);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const { data, timestamp } = JSON.parse(cached);
        const age = Date.now() - timestamp;
        if (age < CACHE_TTL) {
          setTokens(data);
          setStatus("live");
          setLastUpdated(new Date(timestamp));
        } else {
          setTokens(data);
          setStatus("loading");
        }
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    maxCoinsRef.current = maxCoins;
  }, [maxCoins]);

  async function loadData(force = false) {
    if (!isMounted.current) return;
    try {
      const needed = maxCoinsRef.current;
      const pages = Math.ceil(Math.min(needed, 1000) / PER_PAGE);
      const results = [];
      for (let page = 1; page <= pages; page++) {
        const perPage = Math.min(PER_PAGE, needed - (page - 1) * PER_PAGE);
        const url = buildUrl(page, perPage);
        const res = await fetch(url);
        if (res.status === 429) {
          setStatus("rate-limited");
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(() => {
            if (isMounted.current) loadData(true);
          }, RETRY_DELAY);
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        results.push(...data);
        if (page < pages) await new Promise(r => setTimeout(r, 300));
      }
      const coins = results.slice(0, needed).map(mapCoin);
      if (isMounted.current) {
        setTokens(coins);
        setStatus("live");
        const now = new Date();
        setLastUpdated(now);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ data: coins, timestamp: now.getTime() }));
        } catch (_) {}
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
      }
    } catch (err) {
      console.error("CoinGecko fetch error:", err);
      if (isMounted.current) {
        setStatus("error");
      }
    }
  }

  useEffect(() => {
    isMounted.current = true;
    loadData();
    timerRef.current = setInterval(() => {
      if (status !== "rate-limited") {
        loadData();
      }
    }, CACHE_TTL);

    return () => {
      isMounted.current = false;
      clearInterval(timerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isMounted.current) {
      loadData(true);
    }
  }, [maxCoins]);

  return { tokens, status, lastUpdated };
}