import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const TROY_OZ_TO_GRAMS = 31.1034768;

const UNIT_FACTORS = {
  oz: 1,
  g: 1 / TROY_OZ_TO_GRAMS,
  '10g': 10 / TROY_OZ_TO_GRAMS,
  kg: 1000 / TROY_OZ_TO_GRAMS,
};

const INTERVAL_MAP = {
  '1D': { range: '1d', interval: '5m', ttlMs: 45_000 },
  '1W': { range: '5d', interval: '1h', ttlMs: 120_000 },
  '1M': { range: '1mo', interval: '1d', ttlMs: 300_000 },
  '3M': { range: '3mo', interval: '1d', ttlMs: 300_000 },
  '1Y': { range: '1y', interval: '1wk', ttlMs: 600_000 },
  '5Y': { range: '5y', interval: '1mo', ttlMs: 900_000 },
};

const YF_SYMBOLS = {
  XAU: 'GC=F',
  XAG: 'SI=F',
};

const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'AED', 'SAR', 'SGD'];
const NON_INDIA_SLUGS = new Set([
  'abu-dhabi', 'ajman', 'australia', 'bahrain', 'bangladesh', 'calculator',
  'canada', 'china', 'dammam', 'doha', 'dubai', 'england', 'france',
  'fujairah', 'germany', 'japan', 'kuwait', 'malaysia', 'nepal', 'new-zealand',
  'oman', 'pakistan', 'qatar', 'saudi-arabia', 'sharjah', 'singapore',
  'south-africa', 'sri-lanka', 'switzerland', 'thailand', 'uae', 'uk', 'usa',
]);

const FALLBACK_CITIES = [
  'ahmedabad', 'bangalore', 'bhopal', 'bhubaneswar', 'chandigarh', 'chennai',
  'coimbatore', 'delhi', 'goa', 'gurgaon', 'guwahati', 'hyderabad', 'indore',
  'jaipur', 'kanpur', 'kochi', 'kolkata', 'lucknow', 'ludhiana', 'madurai',
  'mangalore', 'mumbai', 'mysore', 'nagpur', 'nashik', 'noida', 'patna',
  'pune', 'raipur', 'rajkot', 'ranchi', 'surat', 'thane', 'thiruvananthapuram',
  'udaipur', 'vadodara', 'varanasi', 'vijayawada', 'visakhapatnam',
];

function formatCityLabel(slug) {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function getIndiaCities() {
  const cached = getCached('india_cities');
  if (cached) return cached;

  try {
    const html = await fetchHtml('https://www.goodreturns.in/gold-rates/');
    const matches = [...html.matchAll(/href=["']\/gold-rates\/([a-z-]+)\.html["']/gi)].map(
      (m) => m[1].toLowerCase()
    );
    const unique = [...new Set(matches)]
      .filter((slug) => !NON_INDIA_SLUGS.has(slug))
      .sort()
      .map((code) => ({ code, label: formatCityLabel(code) }));
    if (unique.length > 20) {
      setCached('india_cities', unique, 86_400_000);
      return unique;
    }
  } catch {
    // fall through to fallback
  }
  return FALLBACK_CITIES.map((code) => ({ code, label: formatCityLabel(code) }));
}

function parseRupeeInt(str) {
  if (!str) return null;
  const cleaned = str.replace(/&#x20b9;|₹|,/gi, '').trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

async function fetchHtml(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function getIndiaBullionRates(city = 'kolkata') {
  const rawCity = (city || 'kolkata').toLowerCase().trim();
  const safeCity = /^[a-z-]+$/.test(rawCity) ? rawCity : 'kolkata';
  const cacheKey = `india_rates_${safeCity}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const [goldHtml, silverHtml] = await Promise.all([
      fetchHtml(`https://www.goodreturns.in/gold-rates/${safeCity}.html`),
      fetchHtml(`https://www.goodreturns.in/silver-rates/${safeCity}.html`).catch(() =>
        fetchHtml('https://www.goodreturns.in/silver-rates/')
      ),
    ]);

    const g24_1g = parseRupeeInt(goldHtml.match(/id=['"]24K-price['"][^>]*>([^<]+)/i)?.[1]);
    const g22_1g = parseRupeeInt(goldHtml.match(/id=['"]22K-price['"][^>]*>([^<]+)/i)?.[1]);
    const g18_1g = parseRupeeInt(goldHtml.match(/id=['"]18K-price['"][^>]*>([^<]+)/i)?.[1]);

    const s_1g = parseRupeeInt(silverHtml.match(/id=['"]silver-1g-price['"][^>]*>([^<]+)/i)?.[1]);
    const s_1kg = parseRupeeInt(silverHtml.match(/id=['"]silver-1kg-price['"][^>]*>([^<]+)/i)?.[1]);

    if (!g24_1g && !s_1g) throw new Error('Could not parse Indian bullion HTML');

    const result = {
      city: safeCity,
      source: 'goodreturns.in',
      fetchedAt: new Date().toISOString(),
      goldInrPerGram: {
        '24K': g24_1g,
        '22K': g22_1g ?? Math.round(g24_1g * 0.9167),
        '18K': g18_1g ?? Math.round(g24_1g * 0.75),
        '14K': Math.round(g24_1g * 0.585),
      },
      silverInrPerGram: {
        '999': s_1g ?? (s_1kg ? s_1kg / 1000 : null),
        '925': s_1g ? Number((s_1g * 0.925).toFixed(2)) : null,
      },
    };
    setCached(cacheKey, result, 120_000);
    return result;
  } catch (err) {
    return null;
  }
}

function getUpcomingMcxMonths(symbol) {
  const months = symbol === 'SILVER' ? [3, 5, 7, 9, 12] : [2, 4, 6, 8, 10, 12];
  const now = new Date();
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth() + 1;
  const day = now.getUTCDate();

  const candidates = [];
  for (let i = 0; i < 14 && candidates.length < 2; i++) {
    if (months.includes(month) && !(i === 0 && day > 5)) {
      candidates.push({ year, month });
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return candidates;
}

async function fetchMcxContract(symbol, expiry) {
  try {
    const res = await fetchJson(
      `https://priceapi.moneycontrol.com/pricefeed/mcx/commodityfutures/${symbol}?expiry=${expiry}`
    );
    const d = res?.data;
    const lastPrice = parseFloat(d?.lastPrice);
    if (!Number.isFinite(lastPrice)) return null;
    return {
      data: d,
      expiry: d.EXPIRY || expiry,
      vol: parseFloat(d.tradedVol) || 0,
    };
  } catch {
    return null;
  }
}

async function getMostActiveMcxContract(symbol) {
  const cacheKey = `mcx_active_expiry_${symbol}`;
  const cachedExp = getCached(cacheKey);
  if (cachedExp) {
    const hit = await fetchMcxContract(symbol, cachedExp);
    if (hit) return hit;
  }

  const monthCandidates = getUpcomingMcxMonths(symbol);
  const probes = monthCandidates.flatMap(({ year, month }) => {
    const mm = String(month).padStart(2, '0');
    return [`${year}-${mm}-05`, `${year}-${mm}-04`, `${year}-${mm}-03`, `${year}-${mm}-06`, `${year}-${mm}-02`];
  });

  const results = (await Promise.all(probes.map((exp) => fetchMcxContract(symbol, exp)))).filter(
    Boolean
  );
  if (!results.length) return null;

  results.sort((a, b) => b.vol - a.vol);
  const best = results[0];
  setCached(cacheKey, best.expiry, 3_600_000);
  return best;
}

async function getMcxFuturesRates() {
  const cached = getCached('mcx_rates');
  if (cached) return cached;

  try {
    const [goldBest, silverBest] = await Promise.all([
      getMostActiveMcxContract('GOLD'),
      getMostActiveMcxContract('SILVER'),
    ]);

    const gd = goldBest?.data;
    const sd = silverBest?.data;
    const gLast = parseFloat(gd?.lastPrice);
    const sLast = parseFloat(sd?.lastPrice);

    if (!Number.isFinite(gLast) && !Number.isFinite(sLast)) {
      throw new Error('Invalid MCX feed response');
    }

    const result = {
      source: 'MCX (via Moneycontrol)',
      fetchedAt: new Date().toISOString(),
      gold: Number.isFinite(gLast)
        ? {
            priceInrPer10g: gLast,
            priceInrPerGram: gLast / 10,
            prevClosePer10g: parseFloat(gd.prevClose) || gLast,
            highPer10g: parseFloat(gd.highPrice) || gLast,
            lowPer10g: parseFloat(gd.lowPrice) || gLast,
            changePct: parseFloat(gd.perChange) || 0,
            expiry: goldBest.expiry,
          }
        : null,
      silver: Number.isFinite(sLast)
        ? {
            priceInrPerKg: sLast,
            priceInrPerGram: sLast / 1000,
            prevClosePerKg: parseFloat(sd.prevClose) || sLast,
            highPerKg: parseFloat(sd.highPrice) || sLast,
            lowPerKg: parseFloat(sd.lowPrice) || sLast,
            changePct: parseFloat(sd.perChange) || 0,
            expiry: silverBest.expiry,
          }
        : null,
    };
    setCached('mcx_rates', result, 15_000);
    return result;
  } catch {
    return null;
  }
}

const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value, ttlMs) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AurumBullionTerminal/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getFxRates() {
  const cached = getCached('fx_rates');
  if (cached) return cached;

  try {
    const data = await fetchJson('https://open.er-api.com/v6/latest/USD');
    const rates = {};
    for (const code of SUPPORTED_CURRENCIES) {
      rates[code] = data?.rates?.[code] ?? (code === 'USD' ? 1 : null);
    }
    const result = {
      base: 'USD',
      rates,
      updatedAt: data?.time_last_update_utc || new Date().toISOString(),
      source: 'open.er-api.com',
    };
    setCached('fx_rates', result, 300_000);
    return result;
  } catch (err) {
    const fallback = {
      base: 'USD',
      rates: { USD: 1, INR: 92.5, EUR: 0.92, GBP: 0.79, AED: 3.6725, SAR: 3.75, SGD: 1.34 },
      updatedAt: new Date().toISOString(),
      source: 'fallback-estimate',
    };
    return fallback;
  }
}

async function getYahooChart(symbol, range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
  const data = await fetchJson(url);
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error(`No Yahoo Finance data for ${symbol}`);
  return result;
}

async function getLiveSpotAndDaily() {
  const cached = getCached('live_rates');
  if (cached) return cached;

  const [xauRes, xagRes, xauDayRes, xagDayRes, fx] = await Promise.allSettled([
    fetchJson('https://api.gold-api.com/price/XAU'),
    fetchJson('https://api.gold-api.com/price/XAG'),
    getYahooChart('GC=F', '1d', '15m'),
    getYahooChart('SI=F', '1d', '15m'),
    getFxRates(),
  ]);

  const fxData = fx.status === 'fulfilled' ? fx.value : await getFxRates();

  const buildMetalStats = (spotResult, yfResult, fallbackPrice) => {
    const yfMeta = yfResult.status === 'fulfilled' ? yfResult.value.meta : null;
    const yfCloses =
      yfResult.status === 'fulfilled'
        ? (yfResult.value.indicators?.quote?.[0]?.close || []).filter((v) => typeof v === 'number')
        : [];
    const yfHighs =
      yfResult.status === 'fulfilled'
        ? (yfResult.value.indicators?.quote?.[0]?.high || []).filter((v) => typeof v === 'number')
        : [];
    const yfLows =
      yfResult.status === 'fulfilled'
        ? (yfResult.value.indicators?.quote?.[0]?.low || []).filter((v) => typeof v === 'number')
        : [];

    const spotPrice =
      spotResult.status === 'fulfilled' && typeof spotResult.value?.price === 'number'
        ? spotResult.value.price
        : yfMeta?.regularMarketPrice ?? fallbackPrice;

    const prevClose = yfMeta?.chartPreviousClose ?? yfMeta?.previousClose ?? spotPrice;
    const change = spotPrice - prevClose;
    const changePct = prevClose ? (change / prevClose) * 100 : 0;

    const dayHigh = Math.max(spotPrice, ...(yfHighs.length ? yfHighs : [spotPrice]));
    const dayLow = Math.min(spotPrice, ...(yfLows.length ? yfLows : [spotPrice]));

    return {
      priceUsdPerOz: Number(spotPrice.toFixed(4)),
      prevCloseUsdPerOz: Number(prevClose.toFixed(4)),
      changeUsdPerOz: Number(change.toFixed(4)),
      changePct: Number(changePct.toFixed(3)),
      dayHighUsdPerOz: Number(dayHigh.toFixed(4)),
      dayLowUsdPerOz: Number(dayLow.toFixed(4)),
      updatedAt:
        spotResult.status === 'fulfilled' && spotResult.value?.updatedAt
          ? spotResult.value.updatedAt
          : new Date().toISOString(),
      source: spotResult.status === 'fulfilled' ? 'gold-api.com' : 'yahoo-finance',
      sparkline: yfCloses.slice(-24),
    };
  };

  const XAU = buildMetalStats(xauRes, xauDayRes, 3625);
  const XAG = buildMetalStats(xagRes, xagDayRes, 43.3);

  const payload = {
    status: 'live',
    fetchedAt: new Date().toISOString(),
    troyOzToGrams: TROY_OZ_TO_GRAMS,
    metals: { XAU, XAG },
    goldSilverRatio: Number((XAU.priceUsdPerOz / XAG.priceUsdPerOz).toFixed(2)),
    fx: fxData,
    purities: {
      XAU: [
        { code: '24K', label: '24K Pure Gold (999)', factor: 0.999 },
        { code: '22K', label: '22K Standard (916)', factor: 0.916 },
        { code: '18K', label: '18K Jewellery (750)', factor: 0.75 },
        { code: '14K', label: '14K Alloy (585)', factor: 0.585 },
      ],
      XAG: [
        { code: '999', label: '999 Fine Silver', factor: 0.999 },
        { code: '925', label: '925 Sterling Silver', factor: 0.925 },
      ],
    },
  };

  setCached('live_rates', payload, 10_000);
  return payload;
}

function formatPointLabel(timestampSec, intervalKey) {
  const d = new Date(timestampSec * 1000);
  if (intervalKey === '1D') {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  if (intervalKey === '1W') {
    return d.toLocaleDateString('en-US', { weekday: 'short', hour: '2-digit', hour12: false });
  }
  if (intervalKey === '1M' || intervalKey === '3M') {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'aurum-bullion-api', timestamp: new Date().toISOString() });
});

app.get('/api/rates', async (req, res) => {
  try {
    const city = (req.query.city || 'kolkata').toLowerCase();
    const [data, india, mcx, cities] = await Promise.all([
      getLiveSpotAndDaily(),
      getIndiaBullionRates(city),
      getMcxFuturesRates(),
      getIndiaCities(),
    ]);
    res.json({ ...data, indiaMarket: india, mcxMarket: mcx, supportedCities: cities });
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch live bullion rates', detail: err.message });
  }
});

app.get('/api/history', async (req, res) => {
  try {
    const metal = (req.query.metal || 'XAU').toUpperCase();
    const intervalKey = (req.query.interval || '1M').toUpperCase();
    const currency = (req.query.currency || 'INR').toUpperCase();
    const unit = req.query.unit || '10g';
    const market = (req.query.market || 'india').toLowerCase();
    const city = (req.query.city || 'kolkata').toLowerCase();

    if (!YF_SYMBOLS[metal]) {
      return res.status(400).json({ error: 'Invalid metal. Use XAU or XAG.' });
    }
    const cfg = INTERVAL_MAP[intervalKey];
    if (!cfg) {
      return res.status(400).json({ error: 'Invalid interval. Use 1D, 1W, 1M, 3M, 1Y, or 5Y.' });
    }
    const unitFactor = UNIT_FACTORS[unit] ?? UNIT_FACTORS['10g'];

    const [liveData, indiaData, mcxData, rawChart] = await Promise.all([
      getLiveSpotAndDaily(),
      market === 'india' && currency === 'INR' ? getIndiaBullionRates(city) : Promise.resolve(null),
      market === 'mcx' && currency === 'INR' ? getMcxFuturesRates() : Promise.resolve(null),
      (async () => {
        const cacheKey = `hist_${metal}_${intervalKey}`;
        const hit = getCached(cacheKey);
        if (hit) return hit;
        const chart = await getYahooChart(YF_SYMBOLS[metal], cfg.range, cfg.interval);
        setCached(cacheKey, chart, cfg.ttlMs);
        return chart;
      })(),
    ]);

    const fxRate = liveData.fx.rates[currency] ?? 1;
    let multiplier = fxRate * unitFactor;

    // If India Retail or MCX mode is active in INR, scale spot curve by the live local/spot ratio
    const spotInrPerGram = (liveData.metals[metal].priceUsdPerOz * fxRate) / TROY_OZ_TO_GRAMS;
    let localInrPerGram = null;
    if (market === 'mcx' && mcxData) {
      localInrPerGram =
        metal === 'XAU' ? mcxData.gold?.priceInrPerGram : mcxData.silver?.priceInrPerGram;
    } else if (market === 'india' && indiaData) {
      localInrPerGram =
        metal === 'XAU'
          ? indiaData.goldInrPerGram?.['24K']
          : indiaData.silverInrPerGram?.['999'];
    }
    const localPremiumFactor =
      localInrPerGram && spotInrPerGram > 0 ? localInrPerGram / spotInrPerGram : 1;

    multiplier = multiplier * localPremiumFactor;

    const timestamps = rawChart.timestamp || [];
    const quote = rawChart.indicators?.quote?.[0] || {};
    const closes = quote.close || [];
    const opens = quote.open || [];
    const highs = quote.high || [];
    const lows = quote.low || [];

    const points = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (typeof c !== 'number' || Number.isNaN(c)) continue;
      const o = typeof opens[i] === 'number' ? opens[i] : c;
      const h = typeof highs[i] === 'number' ? highs[i] : c;
      const l = typeof lows[i] === 'number' ? lows[i] : c;
      points.push({
        time: timestamps[i] * 1000,
        label: formatPointLabel(timestamps[i], intervalKey),
        price: Number((c * multiplier).toFixed(2)),
        open: Number((o * multiplier).toFixed(2)),
        high: Number((h * multiplier).toFixed(2)),
        low: Number((l * multiplier).toFixed(2)),
      });
    }

    // Align the final point for 1D with live spot/India rate so chart & hero card match seamlessly
    const liveConverted = Number((liveData.metals[metal].priceUsdPerOz * multiplier).toFixed(2));
    if (intervalKey === '1D' && points.length > 0) {
      const last = points[points.length - 1];
      last.price = liveConverted;
      last.high = Math.max(last.high, liveConverted);
      last.low = Math.min(last.low, liveConverted);
    }

    const prices = points.map((p) => p.price);
    const firstPrice = prices[0] ?? liveConverted;
    const currentPrice = prices[prices.length - 1] ?? liveConverted;
    const highPrice = prices.length ? Math.max(...prices) : liveConverted;
    const lowPrice = prices.length ? Math.min(...prices) : liveConverted;
    const change = currentPrice - firstPrice;
    const changePct = firstPrice ? (change / firstPrice) * 100 : 0;

    res.json({
      metal,
      interval: intervalKey,
      currency,
      unit,
      fxRate,
      points,
      stats: {
        current: Number(currentPrice.toFixed(2)),
        open: Number(firstPrice.toFixed(2)),
        high: Number(highPrice.toFixed(2)),
        low: Number(lowPrice.toFixed(2)),
        change: Number(change.toFixed(2)),
        changePct: Number(changePct.toFixed(2)),
      },
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch historical chart data', detail: err.message });
  }
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Aurum Bullion API listening on http://localhost:${PORT}`);
});
