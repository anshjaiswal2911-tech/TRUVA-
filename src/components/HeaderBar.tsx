import React from 'react';
import { ActiveTab } from '../types';
import { triggerTabHaptic } from '../services/haptics';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

interface HeaderBarProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  unreadCount?: number;
  isOffline?: boolean;
  isMobileMode?: boolean;
  onSignOut?: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  showBack = false,
  onBack,
  activeTab,
  setActiveTab,
  unreadCount = 0,
  isMobileMode = false,
  onSignOut,
}) => {
  const { profile, isInspector, isAuthenticated, canSwitchRole, signOut, switchRoleDemo } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const handleNavTab = (tab: ActiveTab) => {
    if (tab !== activeTab) {
      triggerTabHaptic();
    }
    setActiveTab(tab);
  };

  const primaryColorClass = isInspector ? 'text-[#0f5238]' : 'text-[#1d4ed8]';
  const primaryBgClass = isInspector ? 'bg-[#0f5238]' : 'bg-[#1d4ed8]';
  const primaryHoverBgClass = isInspector ? 'hover:bg-[#184835]' : 'hover:bg-[#1e40af]';
  const activeTabClass = isInspector
    ? 'text-[#0f5238] bg-[#0f5238]/10 font-bold'
    : 'text-[#1d4ed8] bg-[#1d4ed8]/10 font-bold';

  const navItems: Array<{ id: ActiveTab; label: string; icon: string }> = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'scan', label: 'Scan', icon: 'document_scanner' },
    { id: 'history', label: isInspector ? 'Dossiers' : 'History', icon: 'inventory_2' },
    { id: 'compare', label: 'Compare', icon: 'compare_arrows' },
    ...(isInspector ? [{ id: 'states' as ActiveTab, label: 'Rules', icon: 'policy' }] : []),
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ];

  return (
    <header className="w-full top-0 sticky bg-white/95 backdrop-blur-md border-b border-[#e5e9e4] z-40 transition-colors">
      <div className="flex items-center justify-between gap-2 px-3 sm:px-6 w-full max-w-[1360px] mx-auto h-14 sm:h-16">
        {/* Left: Brand & Optional Back */}
        <div className="flex items-center gap-2 shrink-0">
          {showBack && (
            <button
              type="button"
              onClick={() => {
                triggerTabHaptic();
                onBack?.();
              }}
              aria-label="Go back"
              className={`${primaryColorClass} hover:bg-[#f2f5f1] transition-colors p-1.5 rounded-lg flex items-center justify-center cursor-pointer border border-[#e5e9e4]`}
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNavTab('home')}
            className="flex items-center gap-2 cursor-pointer select-none bg-transparent border-0 p-0"
            title="TRUVA Home"
          >
            <div className={`w-8 h-8 rounded-xl ${primaryBgClass} flex items-center justify-center text-white shrink-0`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className={`font-display font-bold text-lg sm:text-xl tracking-tight ${primaryColorClass} whitespace-nowrap`}>
              TRUVA
            </span>
          </button>
        </div>

        {/* Center: Clean Single-Line Navigation */}
        {!isMobileMode && (
          <nav
            aria-label="App Navigation"
            className="hidden md:flex items-center gap-1 bg-[#f8faf6] p-1 rounded-xl border border-[#e5e9e4] overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    active
                      ? activeTabClass
                      : 'text-[#525e56] hover:text-[#191c1a] hover:bg-black/[0.04] font-medium'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]" data-fill={active ? '1' : '0'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Right: Compact Uncrowded Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isMobileMode && (
            <button
              type="button"
              onClick={() => handleNavTab('scan')}
              className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg ${primaryBgClass} ${primaryHoverBgClass} text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer`}
            >
              <span className="material-symbols-outlined text-[16px]">add_a_photo</span>
              <span>{isInspector ? 'New Audit' : 'Scan'}</span>
            </button>
          )}

          {isAuthenticated && profile && canSwitchRole && (
            <button
              type="button"
              onClick={() => {
                triggerTabHaptic();
                switchRoleDemo(isInspector ? 'consumer' : 'inspector');
              }}
              className={`h-8 text-[11px] font-bold px-2.5 rounded-lg border whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                isInspector
                  ? 'bg-[#f0fdf4] text-[#0f5238] border-[#bbf7d0]'
                  : 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]'
              }`}
              title={`Switch to ${isInspector ? 'Citizen' : 'Inspector'} view`}
            >
              <span className="material-symbols-outlined text-[14px]">
                {isInspector ? 'shield' : 'person'}
              </span>
              <span>{isInspector ? 'Inspector' : 'Citizen'}</span>
              <span className="material-symbols-outlined text-[12px] opacity-60">swap_horiz</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              triggerTabHaptic();
              toggleTheme();
            }}
            className="w-8 h-8 flex items-center justify-center text-[#525e56] hover:text-[#191c1a] hover:bg-[#f2f5f1] rounded-lg transition-colors cursor-pointer border border-[#e5e9e4] shrink-0"
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode (Alt + T)`}
            aria-label="Toggle color theme"
          >
            <span className="material-symbols-outlined text-[17px]">
              {resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {!isMobileMode && (
            <button
              type="button"
              onClick={() => handleNavTab('notifications')}
              className="hidden sm:flex w-8 h-8 items-center justify-center text-[#525e56] hover:text-[#191c1a] hover:bg-[#f2f5f1] rounded-lg transition-colors relative cursor-pointer border border-[#e5e9e4] shrink-0"
              title="Notifications"
              aria-label="View notifications"
            >
              <span className="material-symbols-outlined text-[17px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#dc2626] rounded-full"></span>
              )}
            </button>
          )}

          {isAuthenticated && profile && (
            <>
              {!isMobileMode && (
                <button
                  type="button"
                  onClick={() => handleNavTab('settings')}
                  className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg hover:ring-2 hover:ring-[#0f5238]/30 transition-all cursor-pointer shrink-0"
                  title={`${profile.fullName || profile.email} (${profile.role}) — Settings`}
                >
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.fullName || profile.email}
                      className="w-8 h-8 rounded-lg object-cover"
                    />
                  ) : (
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white ${
                        isInspector ? 'bg-[#0f5238]' : 'bg-[#1d4ed8]'
                      }`}
                    >
                      {profile.role === 'inspector'
                        ? 'RS'
                        : (profile.fullName?.[0] || profile.email[0] || 'C').toUpperCase()}
                    </div>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  onSignOut?.();
                }}
                className="w-8 h-8 flex items-center justify-center text-[#707973] hover:text-[#dc2626] hover:bg-[#fef2f2] rounded-lg transition-colors cursor-pointer shrink-0"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <span className="material-symbols-outlined text-[17px]">logout</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
