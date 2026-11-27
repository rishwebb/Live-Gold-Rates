import React, { useState, useEffect, useCallback } from 'react';
import {
  Crown,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Globe,
  Scale,
  Clock,
  AlertCircle,
} from 'lucide-react';
import BullionChart from './components/BullionChart.jsx';
import PurityTable from './components/PurityTable.jsx';
import BullionCalculator from './components/BullionCalculator.jsx';
import CitySelector from './components/CitySelector.jsx';
import {
  CURRENCIES,
  UNITS,
  INDIA_CITIES,
  convertUsdPerOz,
  convertMetalPrice,
  formatMoney,
  formatTimeAgo,
} from './utils/format.js';

export default function App() {
  const [currency, setCurrency] = useState('INR');
  const [market, setMarket] = useState('india');
  const [city, setCity] = useState('kolkata');
  const [unit, setUnit] = useState('10g');
  const [selectedMetal, setSelectedMetal] = useState('XAU');
  const [intervalKey, setIntervalKey] = useState('1M');
  const [syncSeconds, setSyncSeconds] = useState(30);
  const [countdown, setCountdown] = useState(30);

  const [rates, setRates] = useState(null);
  const [history, setHistory] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [error, setError] = useState(null);
  const [, setTick] = useState(0);

  const effectiveMarket = currency === 'INR' ? market : 'spot';

  const fetchRates = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch(`/api/rates?city=${encodeURIComponent(city)}`);
      if (!res.ok) throw new Error(`API error ${res.status}`);
      const data = await res.json();
      setRates(data);
      setError(null);
    } catch (err) {
      setError(err.message || 'Unable to reach live bullion feed');
    } finally {
      setSyncing(false);
    }
  }, [city]);

  const fetchHistory = useCallback(async () => {
    setChartLoading(true);
    try {
      const params = new URLSearchParams({
        metal: selectedMetal,
        interval: intervalKey,
        currency,
        unit,
        market: effectiveMarket,
        city,
      });
      const res = await fetch(`/api/history?${params.toString()}`);
      if (!res.ok) throw new Error(`History error ${res.status}`);
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      console.error('Chart fetch failed:', err);
    } finally {
      setChartLoading(false);
    }
  }, [selectedMetal, intervalKey, currency, unit, effectiveMarket, city]);

  useEffect(() => {
    fetchRates();
  }, [fetchRates]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Auto-sync countdown & polling
  useEffect(() => {
    if (!syncSeconds) return undefined;
    setCountdown(syncSeconds);
    const timer = setInterval(() => {
      setTick((t) => t + 1);
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchRates();
          if (intervalKey === '1D') fetchHistory();
          return syncSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [syncSeconds, fetchRates, fetchHistory, intervalKey]);

  const handleManualSync = () => {
    fetchRates();
    fetchHistory();
    if (syncSeconds) setCountdown(syncSeconds);
  };

  const fxRate = rates?.fx?.rates?.[currency] ?? 1;

  const renderMetalCard = (code, name, variantClass) => {
    const m = rates?.metals?.[code];
    const isActive = selectedMetal === code;
    const spotPrice = m ? convertUsdPerOz(m.priceUsdPerOz, fxRate, unit) : 0;
    const price = m
      ? convertMetalPrice(rates, code, currency, unit, effectiveMarket, code === 'XAU' ? '24K' : '999', 1)
      : 0;

    const mcxNode =
      effectiveMarket === 'mcx' && rates?.mcxMarket
        ? code === 'XAU'
          ? rates.mcxMarket.gold
          : rates.mcxMarket.silver
        : null;

    let high = 0;
    let low = 0;
    let prev = 0;
    let changePct = m?.changePct ?? 0;

    if (mcxNode) {
      const baseDiv = code === 'XAU' ? 10 : 1000;
      const gFactor = unit === 'oz' ? 31.1034768 : unit === 'g' ? 1 : unit === '10g' ? 10 : 1000;
      high = ((code === 'XAU' ? mcxNode.highPer10g : mcxNode.highPerKg) / baseDiv) * gFactor;
      low = ((code === 'XAU' ? mcxNode.lowPer10g : mcxNode.lowPerKg) / baseDiv) * gFactor;
      prev = ((code === 'XAU' ? mcxNode.prevClosePer10g : mcxNode.prevClosePerKg) / baseDiv) * gFactor;
      changePct = mcxNode.changePct;
    } else {
      const premiumRatio = spotPrice > 0 ? price / spotPrice : 1;
      high = m ? convertUsdPerOz(m.dayHighUsdPerOz, fxRate, unit) * premiumRatio : 0;
      low = m ? convertUsdPerOz(m.dayLowUsdPerOz, fxRate, unit) * premiumRatio : 0;
      prev = m ? convertUsdPerOz(m.prevCloseUsdPerOz, fxRate, unit) * premiumRatio : 0;
    }

    const isUp = changePct >= 0;

    return (
      <div
        className={`metal-card ${variantClass} ${isActive ? 'active' : ''}`}
        onClick={() => setSelectedMetal(code)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setSelectedMetal(code)}
      >
        <div className="card-header">
          <div>
            <span className={`metal-badge ${variantClass}`}>
              {code === 'XAU' ? '◆' : '◇'} {name} · {mcxNode ? `MCX ${mcxNode.expiry}` : code}
            </span>
          </div>
          {m && (
            <span className={`delta-badge ${isUp ? 'up' : 'down'} mono`}>
              {isUp ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {isUp ? '+' : ''}
              {changePct}%
            </span>
          )}
        </div>

        <div className="price-main mono">
          {m ? formatMoney(price, currency) : '—'}
        </div>
        <div className="price-sub mono">
          per {unit} · International Spot:{' '}
          {m ? `$${m.priceUsdPerOz.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / oz` : '—'}
        </div>

        <div className="card-metrics">
          <div className="metric-item">
            <label>24h High</label>
            <span className="mono">{m ? formatMoney(high, currency) : '—'}</span>
          </div>
          <div className="metric-item">
            <label>24h Low</label>
            <span className="mono">{m ? formatMoney(low, currency) : '—'}</span>
          </div>
          <div className="metric-item">
            <label>Prev Close</label>
            <span className="mono">{m ? formatMoney(prev, currency) : '—'}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-emblem">
            <Crown size={22} />
          </div>
          <div>
            <div className="brand-title">AURUM</div>
            <div className="brand-subtitle">
              LIVE BULLION TERMINAL · AUTO-SYNCED SPOT RATES
            </div>
          </div>
        </div>

        <div className="topbar-controls">
          {currency === 'INR' && (
            <div className="control-pill" title="Pricing Market">
              <select value={market} onChange={(e) => setMarket(e.target.value)}>
                <option value="india">India Retail (IBJA)</option>
                <option value="mcx">MCX Live Futures</option>
                <option value="spot">Global Spot (COMEX)</option>
              </select>
            </div>
          )}

          {effectiveMarket === 'india' && (
            <CitySelector
              city={city}
              cities={rates?.supportedCities?.length ? rates.supportedCities : INDIA_CITIES}
              onChange={setCity}
            />
          )}

          <div className="control-pill" title="Display Currency">
            <Globe size={14} color="var(--gold-400)" />
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="control-pill" title="Weight Unit">
            <Scale size={14} color="var(--gold-400)" />
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u.code} value={u.code}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div className="control-pill" title="Auto-Refresh Interval">
            <Clock size={14} color="var(--emerald)" />
            <select
              value={syncSeconds}
              onChange={(e) => setSyncSeconds(Number(e.target.value))}
            >
              <option value={15}>Auto: 15s</option>
              <option value={30}>Auto: 30s</option>
              <option value={60}>Auto: 60s</option>
              <option value={0}>Manual</option>
            </select>
          </div>

          <button type="button" className="btn-ghost" onClick={handleManualSync}>
            <RefreshCw size={14} className={syncing ? 'spin' : ''} />
            Sync Now
          </button>
        </div>
      </header>

      <div className="sync-banner">
        <div className="sync-left">
          <span className="live-dot" />
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>Automatic Live Detection Active</strong>
            {' — '}Rates auto-update from live global bullion &amp; FX feeds
          </span>
        </div>
        <div className="sync-right mono">
          {rates && (
            <span>
              Au/Ag Ratio: <strong style={{ color: 'var(--gold-400)' }}>{rates.goldSilverRatio}x</strong>
            </span>
          )}
          <span>·</span>
          <span>Updated: {formatTimeAgo(rates?.fetchedAt)}</span>
          {syncSeconds > 0 && (
            <>
              <span>·</span>
              <span>Next sync in {countdown}s</span>
            </>
          )}
        </div>
      </div>

      {error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderRadius: 12,
            background: 'var(--rose-bg)',
            border: '1px solid rgba(251, 113, 133, 0.35)',
            color: 'var(--rose)',
            marginBottom: 20,
            fontSize: 13,
          }}
        >
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="hero-grid">
        {renderMetalCard('XAU', 'Gold', 'gold')}
        {renderMetalCard('XAG', 'Silver', 'silver')}
      </div>

      <BullionChart
        metal={selectedMetal}
        onSelectMetal={setSelectedMetal}
        interval={intervalKey}
        onSelectInterval={setIntervalKey}
        currency={currency}
        unit={unit}
        history={history}
        loading={chartLoading}
      />

      <div className="bottom-grid">
        <PurityTable rates={rates} currency={currency} market={effectiveMarket} />
        <BullionCalculator rates={rates} currency={currency} market={effectiveMarket} />
      </div>
    </div>
  );
}
