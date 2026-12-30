import React from 'react';
import { Product } from '../types';
import { ProductCard } from './ProductCard';
import { triggerTabHaptic, triggerSelectionHaptic } from '../services/haptics';
import { useAuth } from '../context/AuthContext';

interface HomeViewProps {
  recentProducts: Product[];
  onScanClick: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAccessFilter: (category: string) => void;
  isOffline?: boolean;
  isMobileMode?: boolean;
}

export const HomeView: React.FC<HomeViewProps> = ({
  recentProducts,
  onScanClick,
  onSelectProduct,
  onQuickAccessFilter,
  isOffline = false,
  isMobileMode = false,
}) => {
  const { isInspector } = useAuth();

  const verifiedCount = recentProducts.filter((p) => p.overallVerdict === 'Compliant').length;
  const reviewCount = recentProducts.filter(
    (p) => p.overallVerdict === 'Requires Verification' || p.overallVerdict === 'Potential Violation'
  ).length;

  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterVerdict, setFilterVerdict] = React.useState<'all' | 'compliant' | 'review'>('all');

  const filteredProducts = recentProducts.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.barcode && p.barcode.includes(searchQuery)) ||
      (p.inspectionId && p.inspectionId.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (filterVerdict === 'compliant') return p.overallVerdict === 'Compliant';
    if (filterVerdict === 'review') return p.overallVerdict !== 'Compliant';
    return true;
  });

  const primaryBg = isInspector ? 'bg-[#0f5238] hover:bg-[#184835]' : 'bg-[#1d4ed8] hover:bg-[#1e40af]';
  const accentText = isInspector ? 'text-[#0f5238]' : 'text-[#1d4ed8]';

  return (
    <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6 pb-28 sm:pb-12">
      {/* Offline Banner */}
      {isOffline && (
        <div className="bg-[#fff8f6] border border-[#ffdad6] rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="material-symbols-outlined text-[18px] text-[#ba1a1a]">cloud_off</span>
            <span className="text-[#191c1a]">
              <strong>Offline Mode:</strong> Showing {recentProducts.length} locally saved scans.
            </span>
          </div>
        </div>
      )}

      {/* Clean Focused Header Card */}
      <section className="bg-white border border-[#bfc9c1]/60 rounded-2xl p-5 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className={`font-mono text-[11px] font-bold uppercase tracking-wider ${accentText}`}>
              {isInspector ? 'Legal Metrology · Officer Desk' : 'Citizen Consumer Portal'}
            </span>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#191c1a] leading-tight">
              {isInspector
                ? 'Inspect & enforce packaged commodity compliance'
                : 'Check product labels & fair prices'}
            </h1>
            <p className="text-xs sm:text-sm text-[#404943] leading-relaxed">
              {isInspector
                ? 'Scan packaging labels for Rule 6(1) checks, flag non-compliant batches, and export Section 36 dossiers.'
                : 'Scan any packet to check printed MRP, net weight, and expiry—or compare pack prices for hidden shrinkflation.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerTabHaptic();
                onScanClick();
              }}
              className={`${primaryBg} text-white font-bold text-xs sm:text-sm rounded-xl px-5 py-3 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap`}
            >
              <span className="material-symbols-outlined text-[18px]">document_scanner</span>
              <span>{isInspector ? 'New Label Audit' : 'Scan Product'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerSelectionHaptic();
                onQuickAccessFilter(isInspector ? 'requires_verification' : 'compare');
              }}
              className="bg-[#f2f4f0] hover:bg-[#e5e9e4] text-[#191c1a] border border-[#bfc9c1]/70 font-bold text-xs sm:text-sm rounded-xl px-4 py-3 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isInspector ? 'policy' : 'compare_arrows'}
              </span>
              <span>{isInspector ? 'Review Flagged' : 'Compare & USP'}</span>
            </button>
          </div>
        </div>

        {/* Clean Inline Metrics Strip */}
        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-dashed border-[#bfc9c1]/60">
          <div>
            <span className="text-[11px] font-semibold text-[#707973] block">
              {isInspector ? 'Total Dossiers' : 'My Scans'}
            </span>
            <span className="font-display text-xl sm:text-2xl font-bold text-[#191c1a]">
              {recentProducts.length}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#707973] block">Compliant</span>
            <span className="font-display text-xl sm:text-2xl font-bold text-[#15803d]">
              {verifiedCount}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#707973] block">
              {isInspector ? 'Est. Penalties' : 'Warnings'}
            </span>
            <span className="font-display text-xl sm:text-2xl font-bold text-[#ba1a1a]">
              {isInspector ? `₹${(reviewCount * 25000).toLocaleString('en-IN')}` : reviewCount}
            </span>
          </div>
        </div>
      </section>

      {/* Recent Scans / Dossiers List */}
      <section className="flex flex-col gap-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg sm:text-xl font-bold text-[#191c1a]">
            {isInspector ? 'Recent Inspection Dossiers' : 'My Recent Scanned Products'}
          </h2>

          <div className="flex items-center gap-1.5 bg-[#f2f4f0] p-1 rounded-xl border border-[#bfc9c1]/50 w-fit">
            <button
              onClick={() => setFilterVerdict('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterVerdict === 'all' ? `bg-white ${accentText} shadow-2xs` : 'text-[#525e56]'
              }`}
            >
              All ({recentProducts.length})
            </button>
            <button
              onClick={() => setFilterVerdict('compliant')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterVerdict === 'compliant' ? 'bg-white text-[#15803d] shadow-2xs' : 'text-[#525e56]'
              }`}
            >
              Safe ({verifiedCount})
            </button>
            <button
              onClick={() => setFilterVerdict('review')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterVerdict === 'review' ? 'bg-white text-[#ba1a1a] shadow-2xs' : 'text-[#525e56]'
              }`}
            >
              Alerts ({reviewCount})
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-2.5 bg-white px-3.5 py-2.5 rounded-xl border border-[#bfc9c1]/60">
          <span className="material-symbols-outlined text-[#707973] text-[19px]">search</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isInspector
                ? 'Search by product, manufacturer, or dossier ID...'
                : 'Search scanned products by name or barcode...'
            }
            className="flex-1 bg-transparent text-sm text-[#191c1a] placeholder-[#707973] outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-xs text-[#707973] hover:text-[#191c1a] font-semibold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#bfc9c1]/60 rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-[32px] text-[#707973]">inventory_2</span>
            <div className="max-w-sm">
              <h3 className="text-sm font-bold text-[#191c1a] mb-1">
                {searchQuery || filterVerdict !== 'all' ? 'No matching scans' : 'No products scanned yet'}
              </h3>
              <p className="text-xs text-[#404943]">
                {searchQuery || filterVerdict !== 'all'
                  ? 'Try clearing your search or filter.'
                  : 'Tap Scan Product above to check any packaged food, beverage, or household item.'}
              </p>
            </div>
            {(searchQuery || filterVerdict !== 'all') ? (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterVerdict('all');
                }}
                className={`${primaryBg} text-white text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer`}
              >
                Reset Filter
              </button>
            ) : (
              <button
                onClick={onScanClick}
                className={`${primaryBg} text-white text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer`}
              >
                Scan First Product
              </button>
            )}
          </div>
        ) : (
          <div className={`flex flex-col ${isMobileMode ? '' : 'lg:grid lg:grid-cols-2'} gap-3`}>
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onClick={() => onSelectProduct(product)}
                isOfflineCached={true}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
