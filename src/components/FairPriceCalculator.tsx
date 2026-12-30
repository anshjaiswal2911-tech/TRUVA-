import React, { useState } from 'react';
import { triggerSelectionHaptic } from '../services/haptics';

type UnitType = 'g' | 'kg' | 'ml' | 'l';

interface PackInput {
  label: string;
  price: string;
  qty: string;
  unit: UnitType;
}

const PRESETS: Array<{
  id: string;
  title: string;
  mode: 'compare' | 'shrinkflation';
  a: PackInput;
  b: PackInput;
}> = [
  {
    id: 'wafers',
    title: '₹10 vs ₹20 Wafers',
    mode: 'compare',
    a: { label: 'Small Pack', price: '10', qty: '24', unit: 'g' },
    b: { label: 'Family Pack', price: '20', qty: '52', unit: 'g' },
  },
  {
    id: 'oil',
    title: '500ml vs 1L Oil',
    mode: 'compare',
    a: { label: '500ml Pouch', price: '98', qty: '500', unit: 'ml' },
    b: { label: '1L Pouch', price: '185', qty: '1', unit: 'l' },
  },
  {
    id: 'shrink',
    title: 'Shrinkflation: 100g → 82g',
    mode: 'shrinkflation',
    a: { label: 'Earlier Pack', price: '50', qty: '100', unit: 'g' },
    b: { label: 'New Pack', price: '50', qty: '82', unit: 'g' },
  },
];

function toBaseUnits(qty: number, unit: UnitType): { amount: number; baseLabel: 'g' | 'ml' } {
  if (unit === 'kg') return { amount: qty * 1000, baseLabel: 'g' };
  if (unit === 'l') return { amount: qty * 1000, baseLabel: 'ml' };
  if (unit === 'ml') return { amount: qty, baseLabel: 'ml' };
  return { amount: qty, baseLabel: 'g' };
}

export const FairPriceCalculator: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [mode, setMode] = useState<'compare' | 'shrinkflation'>('compare');
  const [activePreset, setActivePreset] = useState<string>('wafers');
  const [packA, setPackA] = useState<PackInput>(PRESETS[0].a);
  const [packB, setPackB] = useState<PackInput>(PRESETS[0].b);

  const applyPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    triggerSelectionHaptic();
    setActivePreset(found.id);
    setMode(found.mode);
    setPackA(found.a);
    setPackB(found.b);
  };

  const priceA = Math.max(0, Number(packA.price) || 0);
  const priceB = Math.max(0, Number(packB.price) || 0);
  const rawQtyA = Math.max(0, Number(packA.qty) || 0);
  const rawQtyB = Math.max(0, Number(packB.qty) || 0);

  const normA = toBaseUnits(rawQtyA, packA.unit);
  const normB = toBaseUnits(rawQtyB, packB.unit);

  const unitTypeMismatch = normA.baseLabel !== normB.baseLabel;
  const per100A = normA.amount > 0 && priceA > 0 ? (priceA / normA.amount) * 100 : 0;
  const per100B = normB.amount > 0 && priceB > 0 ? (priceB / normB.amount) * 100 : 0;

  let verdictTitle = 'Enter both pack prices and weights to check true value';
  let verdictSub = 'Calculates mandatory Rule 6(11) Unit Sale Price per 100g / 100ml.';
  let verdictTone: 'neutral' | 'good' | 'warn' = 'neutral';

  if (unitTypeMismatch) {
    verdictTitle = 'Use matching weight (g/kg) or volume (ml/L) units for both packs';
    verdictSub = 'Cannot compare grams directly against millilitres.';
    verdictTone = 'warn';
  } else if (per100A > 0 && per100B > 0) {
    if (mode === 'compare') {
      const diffPct = Math.abs(((per100A - per100B) / Math.max(per100A, per100B)) * 100);
      if (Math.abs(per100A - per100B) < 0.01) {
        verdictTitle = 'Both packs cost the exact same per 100' + normA.baseLabel;
        verdictSub = `Unit Sale Price: ₹${per100A.toFixed(2)} per 100${normA.baseLabel}`;
        verdictTone = 'good';
      } else {
        const better = per100A < per100B ? packA.label : packB.label;
        const savingsPerKg = Math.abs(per100A - per100B) * 10;
        verdictTitle = `${better} saves you ${diffPct.toFixed(1)}% per 100${normA.baseLabel}`;
        verdictSub = `That equals ₹${savingsPerKg.toFixed(0)} saved per 1 ${normA.baseLabel === 'g' ? 'kg' : 'L'}.`;
        verdictTone = 'good';
      }
    } else {
      const qtyChangePct = normA.amount > 0 ? ((normB.amount - normA.amount) / normA.amount) * 100 : 0;
      const effectivePriceHikePct = ((per100B - per100A) / per100A) * 100;
      if (effectivePriceHikePct > 1) {
        verdictTitle = `Hidden effective price hike of +${effectivePriceHikePct.toFixed(1)}%`;
        verdictSub = `Net quantity changed by ${qtyChangePct.toFixed(1)}% (${normA.amount}${normA.baseLabel} → ${normB.amount}${normB.baseLabel}).`;
        verdictTone = 'warn';
      } else if (effectivePriceHikePct < -1) {
        verdictTitle = `Better value by ${Math.abs(effectivePriceHikePct).toFixed(1)}%`;
        verdictSub = `Effective cost dropped from ₹${per100A.toFixed(2)} to ₹${per100B.toFixed(2)} per 100${normA.baseLabel}.`;
        verdictTone = 'good';
      } else {
        verdictTitle = 'No hidden shrinkflation detected';
        verdictSub = `Unit cost remains ₹${per100B.toFixed(2)} per 100${normA.baseLabel}.`;
        verdictTone = 'good';
      }
    }
  }

  return (
    <div
      className="rounded-2xl border p-5 sm:p-7"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b" style={{ borderColor: 'var(--border)' }}>
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--primary)' }}>
            Real-Life Grocery Utility · Rule 6(11)
          </span>
          <h3 className={`font-display font-bold mt-1 ${compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'}`}>
            Unit Sale Price &amp; Shrinkflation Checker
          </h3>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Compare any two packets at the store before paying—no login required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex p-1 rounded-xl border"
            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => {
                triggerSelectionHaptic();
                setMode('compare');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              style={
                mode === 'compare'
                  ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Compare Packs
            </button>
            <button
              type="button"
              onClick={() => {
                triggerSelectionHaptic();
                setMode('shrinkflation');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              style={
                mode === 'shrinkflation'
                  ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Shrinkflation Check
            </button>
          </div>
        </div>
      </div>

      {/* Quick Indian Retail Presets */}
      <div className="flex flex-wrap items-center gap-2 py-4">
        <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text-subtle)' }}>
          Quick examples:
        </span>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyPreset(preset.id)}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer"
            style={
              activePreset === preset.id
                ? {
                    backgroundColor: 'var(--secondary)',
                    borderColor: 'var(--primary)',
                    color: 'var(--text)',
                  }
                : {
                    backgroundColor: 'var(--background)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-muted)',
                  }
            }
          >
            {preset.title}
          </button>
        ))}
      </div>

      {/* Inputs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { key: 'a', data: packA, setter: setPackA, defaultLabel: mode === 'compare' ? 'Pack A' : 'Earlier Pack', per100: per100A, base: normA.baseLabel },
          { key: 'b', data: packB, setter: setPackB, defaultLabel: mode === 'compare' ? 'Pack B' : 'New Pack', per100: per100B, base: normB.baseLabel },
        ].map((item) => (
          <div
            key={item.key}
            className="p-4 rounded-xl border space-y-3"
            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={item.data.label}
                aria-label={`${item.defaultLabel} name`}
                onChange={(e) => {
                  setActivePreset('');
                  item.setter({ ...item.data, label: e.target.value });
                }}
                className="font-display font-bold text-sm bg-transparent border-b border-transparent focus:border-current outline-none w-40"
              />
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md" style={{ backgroundColor: 'var(--secondary)', color: 'var(--text)' }}>
                {item.per100 > 0 ? `₹${item.per100.toFixed(2)} / 100${item.base}` : '₹--'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  MRP (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={item.data.price}
                  onChange={(e) => {
                    setActivePreset('');
                    item.setter({ ...item.data, price: e.target.value });
                  }}
                  className="w-full px-3 py-2 rounded-lg border font-mono text-sm outline-none"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  Net Qty
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={item.data.qty}
                  onChange={(e) => {
                    setActivePreset('');
                    item.setter({ ...item.data, qty: e.target.value });
                  }}
                  className="w-full px-3 py-2 rounded-lg border font-mono text-sm outline-none"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  Unit
                </label>
                <select
                  value={item.data.unit}
                  onChange={(e) => {
                    setActivePreset('');
                    item.setter({ ...item.data, unit: e.target.value as UnitType });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border font-mono text-sm outline-none cursor-pointer"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="l">L</option>
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Output Banner */}
      <div
        className="mt-4 p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        style={{
          backgroundColor:
            verdictTone === 'warn'
              ? 'rgba(186, 26, 26, 0.08)'
              : verdictTone === 'good'
              ? 'var(--secondary)'
              : 'var(--surface-muted)',
          borderColor: verdictTone === 'warn' ? 'rgba(186, 26, 26, 0.35)' : 'var(--border)',
        }}
      >
        <div>
          <div className="font-display font-bold text-sm sm:text-base">{verdictTitle}</div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {verdictSub}
          </div>
        </div>
        <span className="font-mono text-[11px] font-semibold shrink-0" style={{ color: 'var(--primary)' }}>
          Rule 6(11) Verified
        </span>
      </div>
    </div>
  );
};
