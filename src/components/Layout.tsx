import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  FileText,
  GitFork,
  HandHeart,
  Home,
  LogOut,
  Menu,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NavTab } from '../types';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<string, string> = {
  ketua_rt: 'Ketua RT',
  sekretaris: 'Sekretaris',
  bendahara: 'Bendahara',
  seksi_sosial: 'Seksi Sosial',
  pengurus: 'Pengurus',
};

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  primaryActionLabel,
  onPrimaryAction,
  children,
}) => {
  const { profile, permissions, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    { id: 'dashboard', label: 'Beranda & Statistik', icon: BarChart3, visible: true },
    { id: 'residents', label: 'Data Warga', icon: Users, visible: true },
    { id: 'households', label: 'Kartu Keluarga', icon: Home, visible: true },
    { id: 'lineage', label: 'Pohon Silsilah', icon: GitFork, visible: true },
    { id: 'events', label: 'Peristiwa Warga', icon: Activity, visible: true },
    {
      id: 'economics',
      label: 'Sosial Ekonomi',
      icon: Wallet,
      visible: permissions.canViewEconomic,
    },
    {
      id: 'assistance',
      label: 'Bantuan Sosial',
      icon: HandHeart,
      visible: permissions.canViewEconomic,
    },
    { id: 'letters', label: 'Administrasi Surat', icon: FileText, visible: true },
    { id: 'settings', label: 'Pengurus & Audit', icon: Settings, visible: true },
  ];

  const activeItem = navItems.find((i) => i.id === activeTab);

  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-5 py-5 border-b border-slate-200">
          <div className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            SIM-WARGA RT.01
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            RW.02 · Singotrunan, Banyuwangi
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 truncate">
              {profile?.fullName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {ROLE_LABELS[profile?.role || 'pengurus'] || profile?.role} ·{' '}
              {profile?.positionTitle}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-base font-bold text-slate-900">
                  SIM-WARGA RT.01
                </div>
                <div className="text-xs text-slate-500">
                  RW.02 Singotrunan
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems
                .filter((item) => item.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </nav>
            <div className="p-4 border-t border-slate-200 flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {profile?.fullName}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {ROLE_LABELS[profile?.role || 'pengurus']}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
              >
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: 3 clean zones */}
        <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                RT.01 RW.02
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="text-base font-semibold text-slate-900 truncate">
                {activeItem?.label || 'SIM-WARGA'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {profile?.fullName} · {ROLE_LABELS[profile?.role || 'pengurus']}
            </span>
            {primaryActionLabel && onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {primaryActionLabel}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
