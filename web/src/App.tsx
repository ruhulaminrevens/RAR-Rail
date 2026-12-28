import { useEffect, useState } from 'react';
import type { PublicUser, RouteNotice, SeatClassCode } from '../../shared/types';
import { AuthGate } from './components/AuthGate';
import { Icon, type IconName } from './components/Icon';
import { NoticeBanner } from './components/NoticeBanner';
import { COPY, type Lang } from './i18n';
import { api } from './lib/api';
import {
  canUseOfflinePlanner,
  clearPrivateClientCache,
  loadLang,
  rememberApproval,
  saveLang,
} from './lib/storage';
import {
  applyColorScheme,
  getStoredColorScheme,
  syncColorSchemeAcrossTabs,
  type ColorSchemePref,
} from './lib/theme';
import { AdminPage } from './pages/AdminPage';
import { GroupBookingPage } from './pages/GroupBookingPage';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { SplitMatrixPage } from './pages/SplitMatrixPage';
import { StationBoardPage } from './pages/StationBoardPage';
import { TicketVaultPage } from './pages/TicketVaultPage';

type RouteKey = 'home' | 'split' | 'board' | 'group' | 'vault' | 'admin' | 'settings';

/** Telegram passes the signed Mini App login data in the URL fragment. */
function readTelegramInitData(): string | null {
  return new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppData');
}

export function App() {
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [theme, setTheme] = useState<ColorSchemePref>(() => getStoredColorScheme());
  const [route, setRoute] = useState<RouteKey>('home');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [notices, setNotices] = useState<RouteNotice[]>([]);

  // Cross-tab handoff state
  const [splitContext, setSplitContext] = useState<{
    train: string;
    from: string;
    to: string;
    date: string;
    classCode: SeatClassCode;
  } | null>(null);
  const [boardTrain, setBoardTrain] = useState<string>('705');

  const t = COPY[lang];

  useEffect(() => {
    const cleanup = syncColorSchemeAcrossTabs(setTheme);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      cleanup();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        // Check Telegram Mini App initData first if running inside Telegram
        const initData = readTelegramInitData();
        const me = await api.getMe();
        rememberApproval(me.user);
        if (me.user) {
          setUser(me.user);
        } else if (initData) {
          try {
            const tgRes = await api.loginTelegramMiniApp(initData);
            rememberApproval(tgRes.user);
            setUser(tgRes.user);
          } catch {
            // user hasn't linked telegram yet
          }
        }
        const nRes = await api.getNotices().catch(() => ({ notices: [] }));
        setNotices(nRes.notices);
      } catch {
        // Server unreachable: only a device last used by an approved member gets the offline planner
        setOfflineMode(canUseOfflinePlanner());
      } finally {
        setAuthChecked(true);
      }
    }
    bootstrap();
  }, []);

  // A new page starts at its top, not at the previous page's scroll position
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  function handleChangeLang(next: Lang) {
    setLang(next);
    saveLang(next);
    document.documentElement.lang = next;
  }

  function handleChangeTheme(next: ColorSchemePref) {
    setTheme(next);
    applyColorScheme(next);
  }

  async function handleLogout() {
    await api.logout().catch(() => {});
    clearPrivateClientCache();
    setUser(null);
    setOfflineMode(false);
    setRoute('home');
  }

  if (!authChecked) {
    return (
      <div className="auth-wrap">
        <div className="muted">RAR Rail লোড হচ্ছে...</div>
      </div>
    );
  }

  // Enforce Auth & Admin Approval Gate unless an approved member is using Offline Planner Mode
  const isApproved = user?.status === 'approved';
  if (!offlineMode && !isApproved) {
    return (
      <AuthGate
        lang={lang}
        user={user}
        onAuthenticated={(u) => {
          rememberApproval(u);
          setUser(u);
          setOfflineMode(false);
        }}
        onLogout={handleLogout}
        onEnterOfflineMode={canUseOfflinePlanner() ? () => setOfflineMode(true) : undefined}
      />
    );
  }

  const navItems: Array<{ key: RouteKey; icon: IconName; label: string; mobile?: boolean }> = [
    { key: 'home', icon: 'timer', label: t.navHome, mobile: true },
    { key: 'split', icon: 'split', label: t.navSplit, mobile: true },
    { key: 'board', icon: 'board', label: t.navBoard, mobile: true },
    { key: 'group', icon: 'users', label: t.navGroup, mobile: true },
    { key: 'vault', icon: 'ticket', label: t.navVault, mobile: true },
    ...(user?.role === 'admin' ? [{ key: 'admin' as const, icon: 'shield' as const, label: t.navAdmin }] : []),
    { key: 'settings', icon: 'settings', label: t.navSettings },
  ];

  return (
    <div className="app-shell">
      {/* Desktop Sidebar Navigation */}
      <aside className="desktop-sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Icon name="train" size={20} /></div>
          <div>
            <div className="brand-title">{t.appName}</div>
            <div className="brand-sub">rail.freebangla.com</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className="nav-item"
              aria-current={route === item.key ? 'page' : undefined}
              onClick={() => setRoute(item.key)}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="card-subtle" style={{ fontSize: '0.78rem' }}>
          <div>
            <strong>{user ? user.name : t.offlineMode}</strong>
          </div>
          <div className="muted">
            {user ? `${user.role} · ${user.planTier}` : isOnline ? 'Local Timetable' : 'Airplane Mode'}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="app-main">
        <header className="topbar">
          <div className="topbar-page">{navItems.find((item) => item.key === route)?.label}</div>
          <div className="brand-lockup topbar-brand">
            <div className="brand-mark"><Icon name="train" size={20} /></div>
            <div>
              <div className="brand-title">{t.appName}</div>
              <div className="brand-sub">{t.appSubtitle}</div>
            </div>
          </div>

          <div className="topbar-actions">
            <span
              className={`sync-status ${isOnline && !offlineMode ? 'is-synced' : 'is-offline'}`}
              title={isOnline && !offlineMode ? t.synced : t.offlineMode}
            >
              <span className="sync-label">{isOnline && !offlineMode ? t.synced : t.offlineMode}</span>
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
              onClick={() => handleChangeLang(lang === 'bn' ? 'en' : 'bn')}
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>
            {user?.role === 'admin' && (
              <button
                type="button"
                className="icon-btn topbar-nav"
                aria-label={t.navAdmin}
                title={t.navAdmin}
                aria-current={route === 'admin' ? 'page' : undefined}
                onClick={() => setRoute('admin')}
              >
                <Icon name="shield" size={20} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn topbar-nav"
              aria-label={t.navSettings}
              title={t.navSettings}
              aria-current={route === 'settings' ? 'page' : undefined}
              onClick={() => setRoute('settings')}
            >
              <Icon name="settings" size={20} />
            </button>
          </div>
        </header>

        <main className="page-content">
          <NoticeBanner notices={notices} lang={lang} />

          {route === 'home' && (
            <HomePage
              lang={lang}
              user={user}
              offlineMode={offlineMode}
              onJumpToSplit={(train, from, to, date, classCode) => {
                setSplitContext({ train, from, to, date, classCode });
                setRoute('split');
              }}
              onJumpToCoach={(trainNumber) => {
                setBoardTrain(trainNumber);
                setRoute('board');
              }}
            />
          )}

          {route === 'split' && (
            <SplitMatrixPage
              lang={lang}
              initialTrain={splitContext?.train}
              initialFrom={splitContext?.from}
              initialTo={splitContext?.to}
              initialDate={splitContext?.date}
              initialClass={splitContext?.classCode}
            />
          )}

          {route === 'board' && (
            <StationBoardPage
              lang={lang}
              user={user}
              offlineMode={offlineMode}
              initialTrainNumber={boardTrain}
            />
          )}

          {route === 'group' && <GroupBookingPage lang={lang} user={user} offlineMode={offlineMode} />}

          {route === 'vault' && <TicketVaultPage lang={lang} />}

          {route === 'admin' && user?.role === 'admin' && <AdminPage lang={lang} currentUser={user} />}

          {route === 'settings' && (
            <SettingsPage
              lang={lang}
              onChangeLang={handleChangeLang}
              theme={theme}
              onChangeTheme={handleChangeTheme}
              user={user}
              offlineMode={offlineMode}
              onUserUpdated={setUser}
              onLogout={handleLogout}
              onExitOfflineMode={() => setOfflineMode(false)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navItems
          .filter((item) => item.mobile)
          .map((item) => (
            <button
              key={item.key}
              type="button"
              className="nav-item"
              aria-current={route === item.key ? 'page' : undefined}
              onClick={() => setRoute(item.key)}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </button>
          ))}
      </nav>
    </div>
  );
}
