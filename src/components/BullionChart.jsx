import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { INTERVALS, formatMoney, formatCompactMoney } from '../utils/format.js';

function CustomTooltip({ active, payload, currency }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0].payload;
  return (
    <div
      style={{
        background: 'rgba(14, 16, 23, 0.96)',
        border: '1px solid rgba(229, 184, 75, 0.35)',
        borderRadius: 12,
        padding: '10px 14px',
        boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
      }}
    >
      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>
        {new Date(pt.time).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </div>
      <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc' }}>
        {formatMoney(pt.price, currency)}
      </div>
      {pt.high !== pt.low && (
        <div className="mono" style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
          H: {formatMoney(pt.high, currency)} · L: {formatMoney(pt.low, currency)}
        </div>
      )}
    </div>
  );
}

export default function BullionChart({
  metal,
  onSelectMetal,
  interval,
  onSelectInterval,
  currency,
  unit,
  history,
  loading,
}) {
  const isGold = metal === 'XAU';
  const strokeColor = isGold ? '#e5b84b' : '#cbd5e1';
  const gradientId = isGold ? 'goldAreaGrad' : 'silverAreaGrad';
  const stats = history?.stats;
  const points = history?.points || [];
  const isUp = (stats?.change ?? 0) >= 0;

  return (
    <section className="panel">
      <div className="chart-toolbar">
        <div>
          <h2 className="section-title">
            {isGold ? 'Gold (XAU)' : 'Silver (XAG)'} Market Trajectory
          </h2>
          <p className="section-desc" style={{ marginBottom: 0 }}>
            Historical &amp; intraday price action per {unit} in {currency}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented" role="group" aria-label="Select metal">
            <button
              type="button"
              className={metal === 'XAU' ? 'active-gold' : ''}
              onClick={() => onSelectMetal('XAU')}
            >
              Gold · XAU
            </button>
            <button
              type="button"
              className={metal === 'XAG' ? 'active-silver' : ''}
              onClick={() => onSelectMetal('XAG')}
            >
              Silver · XAG
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Select time interval">
            {INTERVALS.map((iv) => (
              <button
                key={iv}
                type="button"
                className={
                  interval === iv ? (isGold ? 'active-gold' : 'active-silver') : ''
                }
                onClick={() => onSelectInterval(iv)}
              >
                {iv}
              </button>
            ))}
          </div>
        </div>
      </div>

      {stats && (
        <div className="chart-stats-strip">
          <div className="stat-box">
            <label>{interval} Open</label>
            <div className="val mono">{formatMoney(stats.open, currency)}</div>
          </div>
          <div className="stat-box">
            <label>{interval} High</label>
            <div className="val mono" style={{ color: 'var(--emerald)' }}>
              {formatMoney(stats.high, currency)}
            </div>
          </div>
          <div className="stat-box">
            <label>{interval} Low</label>
            <div className="val mono" style={{ color: 'var(--rose)' }}>
              {formatMoney(stats.low, currency)}
            </div>
          </div>
          <div className="stat-box">
            <label>{interval} Change</label>
            <div
              className="val mono chart-change-val"
              style={{
                color: isUp ? 'var(--emerald)' : 'var(--rose)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                whiteSpace: 'nowrap',
              }}
            >
              {isUp ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
              {isUp ? '+' : ''}
              {formatMoney(stats.change, currency)} ({isUp ? '+' : ''}
              {stats.changePct}%)
            </div>
          </div>
        </div>
      )}

      <div className="chart-container-wrap">
        {loading && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(14, 16, 23, 0.55)',
              borderRadius: 12,
              zIndex: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#cbd5e1' }}>
              <Loader2 size={18} className="spin" /> Loading {interval} market data...
            </div>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e5b84b" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#e5b84b" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="silverAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#cbd5e1" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="#64748b"
              tick={{ fill: '#64748b', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={34}
            />
            <YAxis
              domain={['auto', 'auto']}
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              tickLine={false}
              axisLine={false}
              width={74}
              tickFormatter={(v) => formatCompactMoney(v, currency)}
            />
            <Tooltip content={<CustomTooltip currency={currency} />} />
            <Area
              type="monotone"
              dataKey="price"
              stroke={strokeColor}
              strokeWidth={2.2}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 5, stroke: '#07080c', strokeWidth: 2, fill: strokeColor }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
