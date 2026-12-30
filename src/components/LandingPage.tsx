import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { triggerSelectionHaptic } from '../services/haptics';
import { MOCK_PRODUCTS } from '../data/mockProducts';
import { Product } from '../types';

interface LandingPageProps {
  onLaunchApp: (role?: 'inspector' | 'consumer') => void;
  onOpenLogin: (role?: 'inspector' | 'consumer') => void;
  onQuickScanProduct?: (product: Product) => void;
}

const SAMPLE_SECTORS = [
  { productId: 'fmcg-packaged-basket', label: 'Groceries', image: '/images/fmcg_packaged_goods.jpg' },
  { productId: 'cold-drinks-beverages', label: 'Drinks', image: '/images/beverages_cold_drinks.jpg' },
  { productId: 'packaged-snacks-biscuits', label: 'Snacks', image: '/images/packaged_snacks_biscuits.jpg' },
  { productId: 'personal-care-household', label: 'Hygiene', image: '/images/personal_care_household.jpg' },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Capture photo or barcode',
    desc: 'Upload a packet photo or enter the printed barcode number in seconds.',
  },
  {
    num: '02',
    title: 'Verify Rule 6 declarations',
    desc: 'Checks MRP, net weight, manufacturing date, and unit price per 100g/ml.',
  },
  {
    num: '03',
    title: 'Save report or act',
    desc: 'Store scans offline, compare pack value, or copy an NCH 1915 complaint draft.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchApp,
  onOpenLogin,
  onQuickScanProduct,
}) => {
  const { isAuthenticated } = useAuth();

  const findProductById = (id: string): Product =>
    MOCK_PRODUCTS.find((p) => p.id === id) || MOCK_PRODUCTS[0];

  const [selectedDemoProduct, setSelectedDemoProduct] = useState<Product>(() =>
    findProductById('fmcg-packaged-basket')
  );
  const [simulatedScanning, setSimulatedScanning] = useState(false);

  const handleSimulateScan = (prod: Product) => {
    triggerSelectionHaptic();
    setSelectedDemoProduct(prod);
    setSimulatedScanning(true);
    setTimeout(() => setSimulatedScanning(false), 320);
  };

  const handleActionClick = (targetRole: 'inspector' | 'consumer') => {
    triggerSelectionHaptic();
    if (isAuthenticated) {
      onLaunchApp(targetRole);
    } else {
      onOpenLogin(targetRole);
    }
  };

  const handleInstantScanTry = () => {
    triggerSelectionHaptic();
    if (onQuickScanProduct) {
      onQuickScanProduct(selectedDemoProduct);
    } else {
      handleActionClick('consumer');
    }
  };

  return (
    <div
      className="w-full min-h-screen antialiased flex flex-col"
      style={{ backgroundColor: 'var(--background)', color: 'var(--text)' }}
    >
      {/* 1. CLEAN HEADER */}
      <header
        className="sticky top-0 z-50 backdrop-blur-md border-b"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--background) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-bold"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary)',
                border: '1.5px solid var(--border-strong)',
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className="font-display font-bold text-xl sm:text-2xl tracking-tight">
              TRUVA
            </span>
          </a>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <a
              href="#how-it-works"
              className="hidden sm:inline-flex px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
              style={{ color: 'var(--text-muted)' }}
            >
              How it works
            </a>

            {isAuthenticated ? (
              <button
                onClick={() => onLaunchApp()}
                className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer truva-tactile-btn whitespace-nowrap"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              >
                Open App →
              </button>
            ) : (
              <>
                <button
                  onClick={() => onOpenLogin('consumer')}
                  className="px-3.5 py-2 text-xs font-bold rounded-xl border cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  Citizen
                </button>
                <button
                  onClick={() => handleActionClick('inspector')}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer truva-tactile-btn whitespace-nowrap"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                >
                  Inspector
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. FOCUSED HERO */}
        <section id="top" className="py-10 sm:py-16 px-4 sm:px-6 max-w-[1200px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 flex flex-col items-start gap-5">
              <p
                className="font-mono text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--primary)' }}
              >
                Legal Metrology · Rule 6 Label Audit
              </p>

              <h1 className="font-display font-bold text-3xl sm:text-5xl lg:text-[54px] leading-[1.1]">
                Check every packet{' '}
                <span className="underline decoration-2 underline-offset-4" style={{ color: 'var(--primary)' }}>
                  before you pay.
                </span>
              </h1>

              <p className="text-base sm:text-lg leading-relaxed max-w-xl" style={{ color: 'var(--text-muted)' }}>
                Scan any packaged food, beverage, or household item to verify printed MRP,
                net weight, expiry dates, and statutory label details in seconds.
              </p>

              <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <button
                  onClick={handleInstantScanTry}
                  className="px-6 py-3.5 rounded-xl text-sm font-bold cursor-pointer truva-tactile-btn flex items-center justify-center gap-2"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                >
                  <span className="material-symbols-outlined text-[19px]">document_scanner</span>
                  <span>Scan a Label Now</span>
                </button>

                <a
                  href="#how-it-works"
                  className="px-5 py-3.5 rounded-xl text-sm font-bold border text-center flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: 'var(--secondary)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span>How it works</span>
                  <span aria-hidden="true">↓</span>
                </a>
              </div>

              <div
                className="w-full grid grid-cols-3 gap-4 pt-5 border-t border-dashed text-xs"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                <div>
                  <strong className="font-display text-lg sm:text-xl block" style={{ color: 'var(--text)' }}>
                    8 Rules
                  </strong>
                  Rule 6(1) checks
                </div>
                <div>
                  <strong className="font-display text-lg sm:text-xl block" style={{ color: 'var(--text)' }}>
                    Offline
                  </strong>
                  Local scan cache
                </div>
                <div>
                  <strong className="font-display text-lg sm:text-xl block" style={{ color: 'var(--text)' }}>
                    NCH 1915
                  </strong>
                  1-tap complaint draft
                </div>
              </div>
            </div>

            {/* Right: Clean Interactive Sample Label Check Card */}
            <div className="lg:col-span-5">
              <div
                className="rounded-2xl border-2 p-5"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border-strong)',
                  boxShadow: 'var(--shadow-tactile)',
                }}
              >
                <div
                  className="flex items-center justify-between pb-3 border-b text-xs"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="font-display font-bold text-sm">Sample Label Check</span>
                  <span className="font-mono text-[11px] font-semibold" style={{ color: 'var(--primary)' }}>
                    {selectedDemoProduct.inspectionId || 'INS-2026'}
                  </span>
                </div>

                <div
                  className="relative w-full h-52 sm:h-60 rounded-xl border mt-3 overflow-hidden flex items-center justify-center p-2 bg-white"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <img
                    src={selectedDemoProduct.imageUrl}
                    alt={selectedDemoProduct.name}
                    className={`w-full h-full object-contain transition-all duration-300 ${
                      simulatedScanning ? 'scale-95 opacity-55' : 'scale-100 opacity-100'
                    }`}
                  />
                  <div className="absolute w-full h-0.5 bg-emerald-500/80 shadow-[0_0_10px_#10b981] animate-scan-laser pointer-events-none" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                    <span className="font-mono text-[10px] bg-black/80 text-white px-2 py-1 rounded">
                      {selectedDemoProduct.volume || selectedDemoProduct.quantity}
                    </span>
                    <span className="font-mono text-[10px] bg-[#0f5238] text-white px-2 py-1 rounded">
                      {selectedDemoProduct.mrp}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2">
                  {SAMPLE_SECTORS.map((sector) => {
                    const prod = findProductById(sector.productId);
                    const isSelected = selectedDemoProduct.id === prod.id;
                    return (
                      <button
                        key={sector.productId}
                        type="button"
                        onClick={() => handleSimulateScan(prod)}
                        className="p-1.5 rounded-xl border text-center transition-all cursor-pointer"
                        style={
                          isSelected
                            ? { backgroundColor: 'var(--secondary)', borderColor: 'var(--primary)' }
                            : { backgroundColor: 'var(--background)', borderColor: 'var(--border)' }
                        }
                      >
                        <div className="w-9 h-9 mx-auto mb-1 bg-white rounded-lg border border-gray-200 overflow-hidden flex items-center justify-center p-0.5">
                          <img src={sector.image} alt={sector.label} className="w-full h-full object-contain" />
                        </div>
                        <span className="text-[10px] font-semibold truncate block">{sector.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="mt-4 p-3 rounded-xl border flex items-center justify-between gap-3 text-xs"
                  style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{selectedDemoProduct.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Verdict: <strong style={{ color: 'var(--primary)' }}>{selectedDemoProduct.overallVerdict}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleInstantScanTry}
                    className="px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                  >
                    Scan Yours →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. CLEAN 3-STEP HOW IT WORKS */}
        <section
          id="how-it-works"
          className="py-12 sm:py-14 px-4 sm:px-6 border-t"
          style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
        >
          <div className="max-w-[1200px] mx-auto">
            <div className="mb-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--primary)' }}>
                How It Works
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl mt-1">
                Three simple steps to verify any packet
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="p-5 sm:p-6 rounded-2xl border flex flex-col gap-2"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <span className="font-display text-2xl font-bold" style={{ color: 'var(--primary)' }}>
                    {step.num}
                  </span>
                  <h3 className="font-bold text-base">{step.title}</h3>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* CLEAN FOOTER */}
      <footer
        className="py-7 border-t px-4 sm:px-6 text-xs"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-sm" style={{ color: 'var(--text)' }}>
              TRUVA
            </span>
            <span>· Legal Metrology &amp; Fair Price Checker</span>
          </div>
          <span>Legal Metrology Act, 2009</span>
        </div>
      </footer>
    </div>
  );
};
