import React, { useState, useRef, useEffect } from 'react';
import { MapPin, ChevronDown, Search } from 'lucide-react';

export default function CitySelector({ city, cities, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const activeLabel =
    cities.find((c) => c.code === city)?.label ||
    city.charAt(0).toUpperCase() + city.slice(1);

  const filtered = query.trim()
    ? cities.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()))
    : cities;

  return (
    <div ref={wrapperRef} className="city-selector-wrap" style={{ position: 'relative' }}>
      <button
        type="button"
        className="control-pill"
        onClick={() => setOpen((o) => !o)}
        title="Select any Indian city"
        style={{ cursor: 'pointer', fontWeight: 600 }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <MapPin size={14} color="var(--gold-400)" />
          <span>{activeLabel}</span>
        </span>
        <ChevronDown size={13} color="var(--text-secondary)" />
      </button>

      {open && (
        <div className="city-dropdown-menu">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 11px',
              borderBottom: '1px solid var(--border-subtle)',
              background: '#0b0d14',
            }}
          >
            <Search size={13} color="var(--text-muted)" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${cities.length} Indian cities...`}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: 12,
                outline: 'none',
              }}
            />
          </div>

          <div style={{ maxHeight: 260, overflowY: 'auto', padding: 4 }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '12px 10px', fontSize: 12, color: 'var(--text-muted)' }}>
                No matching city found
              </div>
            ) : (
              filtered.map((c) => {
                const selected = c.code === city;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      onChange(c.code);
                      setOpen(false);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: selected ? 'rgba(229, 184, 75, 0.16)' : 'transparent',
                      color: selected ? 'var(--gold-400)' : 'var(--text-primary)',
                      border: 'none',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 13,
                      fontWeight: selected ? 600 : 400,
                      cursor: 'pointer',
                    }}
                  >
                    {c.label}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
