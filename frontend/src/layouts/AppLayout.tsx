import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BellRing,
  Box,
  Droplets,
  Gauge,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Power,
  Settings,
  ShieldAlert,
  Volume2,
  VolumeX,
  Waves,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useSystem } from '../hooks/useSystem';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tank', label: 'Tank Monitoring', icon: Droplets },
  { to: '/flow', label: 'Water Flow', icon: Waves },
  { to: '/leakage', label: 'Leakage Detection', icon: ShieldAlert },
  { to: '/motor', label: 'Motor Control', icon: Power },
  { to: '/twin', label: '3D Model & Circuit', icon: Box },
  { to: '/alerts', label: 'Alerts & Sounds', icon: BellRing },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/about', label: 'About AquaSentinel', icon: Info },
];

export function AppLayout() {
  const { user, notifications, logout } = useAuth();
  const { snapshot, connected, toasts, dismissToast, toggleMute } = useSystem();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeAlerts = snapshot?.alerts.activeAlerts ?? 0;
  const muted = notifications?.muted ?? false;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const overallTone =
    snapshot?.overallStatus === 'CRITICAL'
      ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
      : snapshot?.overallStatus === 'FAULT_LOCKED'
        ? 'bg-orange-500/20 text-orange-200 border-orange-400/40'
        : snapshot?.overallStatus === 'WARNING'
          ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
          : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-navy-950 text-white">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-aqua-500/20 border border-aqua-400/40 flex items-center justify-center">
            <Gauge className="w-5 h-5 text-aqua-300" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight leading-none">AquaSentinel</p>
            <p className="text-[10px] uppercase tracking-widest text-aqua-300/90 mt-1">
              Smart IoT Water
            </p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Mode Badge */}
      <div className="px-4 pt-4 pb-2">
        <div className="rounded-xl bg-navy-900 border border-white/10 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {snapshot?.dataSourceMode || 'DEMO'} MODE
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${overallTone}`}>
              {snapshot?.overallStatus?.replace('_', ' ') || 'INIT'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
            {snapshot?.dataSourceMode === 'HARDWARE'
              ? 'Hardware telemetry mode active.'
              : 'Simulated readings — no physical sensors attached.'}
          </p>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const showBadge = item.to === '/alerts' && activeAlerts > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-aqua-500/15 text-aqua-300 border border-aqua-400/25 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {showBadge && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white telemetry-num">
                  {activeAlerts}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Admin Footer */}
      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-aqua-500/20 border border-aqua-400/30 flex items-center justify-center text-xs font-bold text-aqua-200">
            {(user?.name || 'A').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user?.name || 'Admin'}</p>
            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 bg-white/5 hover:bg-rose-500/20 hover:text-rose-200 border border-white/10 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f3f6fb]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 h-full shadow-2xl">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-navy-900 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300/60 shrink-0">
                <Activity className="w-3 h-3" />
                DEMO MODE
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 truncate">
                {snapshot?.simulation.running
                  ? `Scenario: ${snapshot.simulation.scenario.replace(/_/g, ' ')}`
                  : 'Simulation paused'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {connected ? 'Live' : 'Connecting'}
            </div>

            <button
              onClick={() => void toggleMute()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                muted
                  ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
                  : 'bg-aqua-50 text-aqua-700 border-aqua-200 hover:bg-aqua-100/70'
              }`}
              title={muted ? 'Unmute alert sounds' : 'Mute alert sounds'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound On'}</span>
            </button>

            <button
              onClick={() => navigate('/alerts')}
              className="relative p-2 rounded-xl text-navy-900 hover:bg-slate-100 transition-colors"
              aria-label="View alerts"
            >
              <BellRing className="w-4 h-4" />
              {activeAlerts > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {activeAlerts > 9 ? '9+' : activeAlerts}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Live Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
        {toasts.map((t) => {
          const style =
            t.severity === 'CRITICAL'
              ? 'bg-navy-950 border-rose-500/70 text-white'
              : t.severity === 'WARNING'
                ? 'bg-navy-950 border-amber-400/70 text-white'
                : t.severity === 'SUCCESS'
                  ? 'bg-navy-950 border-emerald-400/70 text-white'
                  : 'bg-navy-950 border-aqua-400/60 text-white';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-2xl border-l-4 p-3.5 shadow-panel-navy animate-fade-in-up ${style}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold">{t.title}</p>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{t.message}</p>
                </div>
                <button
                  onClick={() => dismissToast(t.id)}
                  className="text-slate-400 hover:text-white"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
