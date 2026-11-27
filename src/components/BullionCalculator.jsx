import React, { useState } from 'react';
import { Calculator } from 'lucide-react';
import { convertMetalPrice, formatMoney } from '../utils/format.js';

export default function BullionCalculator({ rates, currency, market }) {
  const [metal, setMetal] = useState('XAU');
  const [purityCode, setPurityCode] = useState('22K');
  const [weight, setWeight] = useState('10');
  const [unit, setUnit] = useState('g');
  const [makingPct, setMakingPct] = useState('0');
  const [gstPct, setGstPct] = useState('3');

  const purities =
    metal === 'XAU'
      ? rates?.purities?.XAU || [
          { code: '24K', label: '24K Pure Gold (999)', factor: 0.999 },
          { code: '22K', label: '22K Standard (916)', factor: 0.916 },
          { code: '18K', label: '18K Jewellery (750)', factor: 0.75 },
          { code: '14K', label: '14K Alloy (585)', factor: 0.585 },
        ]
      : rates?.purities?.XAG || [
          { code: '999', label: '999 Fine Silver', factor: 0.999 },
          { code: '925', label: '925 Sterling Silver', factor: 0.925 },
        ];

  const activePurity = purities.find((p) => p.code === purityCode) || purities[0];

  const handleMetalChange = (nextMetal) => {
    setMetal(nextMetal);
    setPurityCode(nextMetal === 'XAU' ? '22K' : '999');
  };

  const numericWeight = Math.max(0, parseFloat(weight) || 0);
  const unitPrice = convertMetalPrice(
    rates,
    metal,
    currency,
    unit,
    market,
    activePurity.code,
    activePurity.factor
  );
  const baseValue = unitPrice * numericWeight;
  const makingCharge = baseValue * ((parseFloat(makingPct) || 0) / 100);
  const subTotal = baseValue + makingCharge;
  const gstAmount = subTotal * ((parseFloat(gstPct) || 0) / 100);
  const grandTotal = subTotal + gstAmount;

  return (
    <section className="panel" style={{ marginBottom: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <Calculator size={18} color="var(--gold-400)" />
        <h2 className="section-title" style={{ marginBottom: 0 }}>
          Instant Bullion Valuation
        </h2>
      </div>
      <p className="section-desc">
        Live price estimator using real-time spot &amp; FX feeds.
      </p>

      <div className="calc-form">
        <div className="form-row">
          <div className="field">
            <label>Metal</label>
            <select value={metal} onChange={(e) => handleMetalChange(e.target.value)}>
              <option value="XAU">Gold (XAU)</option>
              <option value="XAG">Silver (XAG)</option>
            </select>
          </div>
          <div className="field">
            <label>Purity</label>
            <select
              value={activePurity.code}
              onChange={(e) => setPurityCode(e.target.value)}
            >
              {purities.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label>Weight</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Unit</label>
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="g">Grams (g)</option>
              <option value="10g">10 Grams</option>
              <option value="oz">Troy Ounce (oz)</option>
              <option value="kg">Kilogram (kg)</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label>Making / Premium (%)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={makingPct}
              onChange={(e) => setMakingPct(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Tax / GST (%)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={gstPct}
              onChange={(e) => setGstPct(e.target.value)}
            />
          </div>
        </div>

        <div className="calc-result">
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Estimated Live Valuation ({currency})
          </div>
          <div className="total mono">{formatMoney(grandTotal, currency)}</div>
          <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span>Metal: {formatMoney(baseValue, currency)}</span>
            <span>Making: {formatMoney(makingCharge, currency)}</span>
            <span>Tax: {formatMoney(gstAmount, currency)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
