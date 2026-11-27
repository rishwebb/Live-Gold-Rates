import React from 'react';
import { convertMetalPrice, formatMoney } from '../utils/format.js';

export default function PurityTable({ rates, currency, market }) {
  const goldPurities = rates?.purities?.XAU || [
    { code: '24K', label: '24K Pure Gold (999)', factor: 0.999 },
    { code: '22K', label: '22K Standard (916)', factor: 0.916 },
    { code: '18K', label: '18K Jewellery (750)', factor: 0.75 },
    { code: '14K', label: '14K Alloy (585)', factor: 0.585 },
  ];

  const silverPurities = rates?.purities?.XAG || [
    { code: '999', label: '999 Fine Silver', factor: 0.999 },
    { code: '925', label: '925 Sterling Silver', factor: 0.925 },
  ];

  return (
    <section className="panel" style={{ marginBottom: 0 }}>
      <h2 className="section-title">Live Purity &amp; Weight Matrix</h2>
      <p className="section-desc">
        Auto-calculated{' '}
        {market === 'mcx' && currency === 'INR'
          ? 'MCX futures'
          : market === 'india' && currency === 'INR'
            ? 'Indian retail'
            : 'global spot'}{' '}
        rates in {currency} — zero manual updates needed.
      </p>

      <div style={{ overflowX: 'auto' }}>
        <table className="purity-table">
          <thead>
            <tr>
              <th>Metal &amp; Purity</th>
              <th>1 Gram</th>
              <th>8 Grams</th>
              <th>10 Grams</th>
              <th>1 Kilogram</th>
            </tr>
          </thead>
          <tbody>
            {goldPurities.map((p) => {
              const g1 = convertMetalPrice(rates, 'XAU', currency, 'g', market, p.code, p.factor);
              return (
                <tr key={`xau-${p.code}`}>
                  <td>
                    <span style={{ color: 'var(--gold-400)', fontWeight: 600 }}>{p.code}</span>{' '}
                    <span className="purity-label-sub" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                      {p.label.replace(p.code, '').trim()}
                    </span>
                  </td>
                  <td className="mono">{formatMoney(g1, currency)}</td>
                  <td className="mono">{formatMoney(g1 * 8, currency)}</td>
                  <td className="mono" style={{ fontWeight: 600, color: 'var(--gold-400)' }}>
                    {formatMoney(g1 * 10, currency)}
                  </td>
                  <td className="mono">{formatMoney(g1 * 1000, currency)}</td>
                </tr>
              );
            })}
            {silverPurities.map((p) => {
              const g1 = convertMetalPrice(rates, 'XAG', currency, 'g', market, p.code, p.factor);
              return (
                <tr key={`xag-${p.code}`}>
                  <td>
                    <span style={{ color: 'var(--silver-300)', fontWeight: 600 }}>Ag {p.code}</span>{' '}
                    <span className="purity-label-sub" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                      {p.label.replace(p.code, '').trim()}
                    </span>
                  </td>
                  <td className="mono">{formatMoney(g1, currency)}</td>
                  <td className="mono">{formatMoney(g1 * 8, currency)}</td>
                  <td className="mono">{formatMoney(g1 * 10, currency)}</td>
                  <td className="mono" style={{ fontWeight: 600, color: 'var(--silver-300)' }}>
                    {formatMoney(g1 * 1000, currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
