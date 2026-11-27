import React, { useState } from 'react';
import { X, Copy, Check, Code2 } from 'lucide-react';

export default function ApiIntegrationModal({ onClose }) {
  const [copied, setCopied] = useState(false);

  const snippet = `// Auto-fetch live Gold & Silver rates in any website or app
async function fetchLiveBullionRates() {
  const res = await fetch('${window.location.origin}/api/rates');
  const data = await res.json();

  const goldUsdPerOz = data.metals.XAU.priceUsdPerOz;
  const silverUsdPerOz = data.metals.XAG.priceUsdPerOz;
  const inrRate = data.fx.rates.INR;

  // 24K Gold per 10g in INR (auto-updated)
  const gold24kPer10g = (goldUsdPerOz * inrRate * 10) / data.troyOzToGrams;
  return { gold24kPer10g, goldUsdPerOz, silverUsdPerOz, updatedAt: data.fetchedAt };
}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Code2 size={20} color="var(--gold-400)" />
            <h3 className="section-title" style={{ marginBottom: 0 }}>
              Automatic Rate Detection API
            </h3>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14, lineHeight: 1.55 }}>
          Your backend exposes live, cached JSON endpoints at{' '}
          <code className="mono" style={{ color: 'var(--gold-400)' }}>/api/rates</code> and{' '}
          <code className="mono" style={{ color: 'var(--gold-400)' }}>/api/history</code>. Any
          website or mobile app can poll this endpoint to update daily Gold &amp; Silver rates
          automatically without manual intervention.
        </p>

        <pre className="code-block">{snippet}</pre>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button type="button" className="btn-gold" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied Snippet' : 'Copy Integration Code'}
          </button>
        </div>
      </div>
    </div>
  );
}
