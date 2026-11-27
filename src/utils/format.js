export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', locale: 'en-AE' },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG' },
];

export const UNITS = [
  { code: '10g', label: '10 Grams', short: '10g' },
  { code: 'g', label: '1 Gram', short: '1g' },
  { code: 'oz', label: '1 Troy Oz', short: 'oz' },
  { code: 'kg', label: '1 Kilogram', short: 'kg' },
];

export const INDIA_CITIES = [
  { code: 'kolkata', label: 'Kolkata' },
  { code: 'mumbai', label: 'Mumbai' },
  { code: 'delhi', label: 'Delhi' },
  { code: 'chennai', label: 'Chennai' },
  { code: 'bangalore', label: 'Bangalore' },
  { code: 'hyderabad', label: 'Hyderabad' },
  { code: 'pune', label: 'Pune' },
  { code: 'ahmedabad', label: 'Ahmedabad' },
];

export const INTERVALS = ['1D', '1W', '1M', '3M', '1Y', '5Y'];

export const TROY_OZ_TO_GRAMS = 31.1034768;

export function getUnitFactor(unit) {
  switch (unit) {
    case 'oz':
      return 1;
    case 'g':
      return 1 / TROY_OZ_TO_GRAMS;
    case '10g':
      return 10 / TROY_OZ_TO_GRAMS;
    case 'kg':
      return 1000 / TROY_OZ_TO_GRAMS;
    default:
      return 10 / TROY_OZ_TO_GRAMS;
  }
}

export function getUnitGrams(unit) {
  switch (unit) {
    case 'oz':
      return TROY_OZ_TO_GRAMS;
    case 'g':
      return 1;
    case '10g':
      return 10;
    case 'kg':
      return 1000;
    default:
      return 10;
  }
}

export function getIndiaRatePerGram(rates, metal, purityCode = null) {
  if (!rates?.indiaMarket) return null;
  if (metal === 'XAU') {
    const map = rates.indiaMarket.goldInrPerGram;
    if (!map) return null;
    return map[purityCode || '24K'] ?? map['24K'] ?? null;
  }
  const map = rates.indiaMarket.silverInrPerGram;
  if (!map) return null;
  return map[purityCode || '999'] ?? map['999'] ?? null;
}

export function convertMetalPrice(rates, metal, currency, unit, market = 'india', purityCode = null, purityFactor = 1) {
  if (market === 'mcx' && currency === 'INR' && rates?.mcxMarket) {
    const mcxPerGram =
      metal === 'XAU'
        ? rates.mcxMarket.gold?.priceInrPerGram
        : rates.mcxMarket.silver?.priceInrPerGram;
    if (typeof mcxPerGram === 'number') {
      return mcxPerGram * getUnitGrams(unit) * purityFactor;
    }
  }
  if (market === 'india' && currency === 'INR') {
    const inrPerGram = getIndiaRatePerGram(rates, metal, purityCode);
    if (typeof inrPerGram === 'number') {
      return inrPerGram * getUnitGrams(unit);
    }
  }
  const usdPerOz = rates?.metals?.[metal]?.priceUsdPerOz;
  const fxRate = rates?.fx?.rates?.[currency] ?? 1;
  return convertUsdPerOz(usdPerOz, fxRate, unit, purityFactor);
}

export function convertUsdPerOz(usdPerOz, fxRate, unit, purityFactor = 1) {
  if (typeof usdPerOz !== 'number' || !fxRate) return 0;
  return usdPerOz * fxRate * getUnitFactor(unit) * purityFactor;
}

export function formatMoney(value, currencyCode = 'INR', decimals = 2) {
  const cfg = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[1];
  const abs = Math.abs(value);
  const effectiveDecimals = abs >= 10000 ? 0 : abs >= 100 ? 2 : decimals;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      minimumFractionDigits: effectiveDecimals,
      maximumFractionDigits: effectiveDecimals,
    }).format(value);
  } catch {
    return `${cfg.symbol}${value.toFixed(effectiveDecimals)}`;
  }
}

export function formatCompactMoney(value, currencyCode = 'INR') {
  const cfg = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[1];
  if (Math.abs(value) >= 100000 && currencyCode === 'INR') {
    return `${cfg.symbol}${(value / 100000).toFixed(2)}L`;
  }
  if (Math.abs(value) >= 1000) {
    return `${cfg.symbol}${(value / 1000).toFixed(1)}k`;
  }
  return formatMoney(value, currencyCode, 2);
}

export function formatTimeAgo(isoString) {
  if (!isoString) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
