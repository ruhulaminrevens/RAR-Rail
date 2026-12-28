import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDaysToIsoDate, getDhakaTodayIso } from '../../shared/booking-window';
import { isExtensionLink, readExtensionLink } from '../../shared/extension-link';
import type { AccountInfo } from '../../shared/account';
import type { PublicUser, RouteNotice } from '../../shared/types';
import { AuthGate } from './components/AuthGate';
import { Avatar } from './components/Avatar';
import { Icon, type IconName } from './components/Icon';
import { LockScreen } from './components/LockScreen';
import { NoticeBanner } from './components/NoticeBanner';
import { Robot } from './components/Robot';
import { UpdatePrompt } from './components/UpdatePrompt';
import { RailChat, useRailChat } from './components/RailChat';
import type { Lang, Translate } from './i18n';
import { api } from './lib/api';
import { planName, roleName } from './lib/format';
import { useLock } from './lib/lock';
import { applyLook, loadLook } from './lib/prefs';
import { useLiveShare } from './lib/live-share';
import { disablePush, refreshPush } from './lib/push';
import { addSeatCounts, canUseOfflinePlanner, clearPrivateClientCache, loadLang, loadLastTrain, rememberApproval, saveLang } from './lib/storage';
import { refreshTimetable } from './lib/timetable';
import { applyColorScheme, getStoredColorScheme, syncColorSchemeAcrossTabs, type ColorSchemePref } from './lib/theme';
import { PAGE_KEYS, UiContext, type Jump, type PageKey, type Trip, type Ui } from './lib/ui';
import { AdminPage } from './pages/AdminPage';
import { GroupBookingPage } from './pages/GroupBookingPage';
import { HomePage } from './pages/HomePage';
import { LiveTrainPage } from './pages/LiveTrainPage';
import { SeatAssistantPage } from './pages/SeatAssistantPage';
import { SettingsPage } from './pages/SettingsPage';
import { SplitMatrixPage } from './pages/SplitMatrixPage';
import { TicketVaultPage } from './pages/TicketVaultPage';

const PAGES: Array<{ key: PageKey; icon: IconName; bn: string; en: string; tab?: boolean }> = [
  { key: 'home', icon: 'timer', bn: 'স্নাইপার', en: 'Sniper', tab: true },
  { key: 'split', icon: 'split', bn: 'ব্রেক জার্নি', en: 'Split', tab: true },
  { key: 'seat', icon: 'seat', bn: 'সিট সহকারী', en: 'Seats', tab: true },
  { key: 'board', icon: 'pin', bn: 'লাইভ ট্রেন', en: 'Live trains', tab: true },
  { key: 'group', icon: 'users', bn: 'গ্রুপ বুকিং', en: 'Group' },
  { key: 'vault', icon: 'ticket', bn: 'টিকিট ভল্ট', en: 'Ticket vault' },
  { key: 'settings', icon: 'settings', bn: 'সেটিংস', en: 'Settings' },
  { key: 'admin', icon: 'shield', bn: 'অ্যাডমিন', en: 'Admin' },
];

/** Telegram passes the signed Mini App login data in the URL fragment. */
function readTelegramInitData(): string | null {
  return new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppData');
}

/** Notifications open a page with ?page=, and a train with &train=. Both are then removed so a refresh does not repeat it. */
function readStartPage(): { page: PageKey; jump: Jump } {
  const url = new URL(window.location.href);
  const wanted = url.searchParams.get('page');
  if (wanted === null) return { page: loadLook().startPage, jump: {} };
  const train = url.searchParams.get('train') ?? undefined;
  url.searchParams.delete('page');
  url.searchParams.delete('train');
  window.history.replaceState(null, '', url);
  return { page: PAGE_KEYS.find((key) => key === wanted) ?? 'home', jump: { train } };
}

applyLook(loadLook());
const start = readStartPage();
const RECONNECT_MS = 30_000;

export function App() {
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [theme, setTheme] = useState<ColorSchemePref>(() => getStoredColorScheme());
  const [page, setPage] = useState<PageKey>(start.page);
  // Counts page openings, so a page starts fresh with what the previous one passed on.
  const [visit, setVisit] = useState<{ n: number; jump: Jump }>({ n: 0, jump: start.jump });
  const [user, setUser] = useState<PublicUser | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  // In the offline planner although the server answers: the person only has to sign in
  const [needsLogin, setNeedsLogin] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [notices, setNotices] = useState<RouteNotice[]>([]);
  // Goes up when new train times arrive, so the open page is drawn again with them
  const [timesVersion, setTimesVersion] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  // The robot leaves the screen while scrolling down, so it does not lie over what is being read
  const [botAway, setBotAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      if (Math.abs(y - last) < 8) return;
      setBotAway(y > last && y > 40);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [trip, setTripState] = useState<Trip>(() => ({
    from: 'dhaka',
    to: 'santahar',
    date: addDaysToIsoDate(getDhakaTodayIso(), 7),
    cls: 'S_CHAIR',
    seats: 4,
    rule: 'auto_jan2027_7day',
  }));

  const lock = useLock(offlineMode || user?.status === 'approved');
  const { lock: lockNow, open: openLock } = lock;
  const online = Boolean(user && !offlineMode && isOnline);
  const chat = useRailChat(online);
  const askChat = chat.ask;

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
        const [nRes, timesChanged] = await Promise.all([api.getNotices().catch(() => ({ notices: [] })), refreshTimetable()]);
        setNotices(nRes.notices);
        if (timesChanged) setTimesVersion((n) => n + 1);
      } catch {
        // Server unreachable: only a device last used by an approved member gets the offline planner
        setOfflineMode(canUseOfflinePlanner());
      } finally {
        setAuthChecked(true);
      }
    }
    void bootstrap();
  }, []);

  // The planner may have started because one request failed. Leave it as soon as the server knows the account again.
  useEffect(() => {
    if (!offlineMode) return;
    let stopped = false;
    async function reconnect() {
      if (document.hidden) return;
      try {
        const me = await api.getMe();
        if (stopped) return;
        setNeedsLogin(me.user?.status !== 'approved');
        if (me.user?.status !== 'approved') return;
        rememberApproval(me.user);
        setUser(me.user);
        setOfflineMode(false);
      } catch {
        if (!stopped) setNeedsLogin(false);
      }
    }
    void reconnect();
    const timer = window.setInterval(() => void reconnect(), RECONNECT_MS);
    window.addEventListener('online', reconnect);
    document.addEventListener('visibilitychange', reconnect);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('online', reconnect);
      document.removeEventListener('visibilitychange', reconnect);
    };
  }, [offlineMode]);

  const approvedId = user?.status === 'approved' ? user.id : null;
  useEffect(() => {
    if (approvedId) refreshPush().catch(() => {});
  }, [approvedId]);

  const loadAccount = useCallback(() => {
    api
      .getAccount()
      .then(setAccount)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (approvedId && online) loadAccount();
  }, [approvedId, online, loadAccount]);

  // Only while signed in with a connection, because the same password check has to open it again
  useEffect(() => {
    if (!approvedId || !online) return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || !e.shiftKey || e.code !== 'KeyL') return;
      e.preventDefault();
      lockNow();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [approvedId, online, lockNow]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // A new page starts at its top, not at the previous page's scroll position
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, visit.n]);

  const say = useCallback((text: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = window.setTimeout(() => setToast(''), 5000);
  }, []);

  const go = useCallback((next: PageKey, jump: Jump = {}) => {
    setPage(next);
    setVisit((prev) => ({ n: prev.n + 1, jump }));
    setMoreOpen(false);
  }, []);

  // A browser extension opens the app with the held seats or with the seat counts of a search page.
  useEffect(() => {
    function receive() {
      const { hash, pathname, search } = window.location;
      if (!isExtensionLink(hash)) return;
      window.history.replaceState(null, '', pathname + search);
      const sent = readExtensionLink(hash);
      if (sent?.kind === 'result') {
        go('vault', {
          train: sent.train,
          from: sent.fromId,
          to: sent.toId,
          date: sent.date,
          cls: sent.classCode,
          coach: sent.coach,
          seats: sent.seats.length,
          heldSeats: sent.seats.map((s) => (s.startsWith(`${sent.coach}-`) ? s.slice(sent.coach.length + 1) : s)).join(', '),
        });
      } else if (sent) {
        addSeatCounts(sent);
        const last = sent.rows.filter((r) => r.train === loadLastTrain());
        const best = (last.length ? last : sent.rows).reduce((a, b) => (b.count > a.count ? b : a));
        go('split', { train: best.train, cls: best.classCode, from: sent.fromId, to: sent.toId, date: sent.date });
      } else {
        const bn = loadLang() === 'bn';
        say(bn ? 'Extension-এর তথ্য পুরোনো বা অসম্পূর্ণ, তাই নেওয়া হয়নি। আবার পাঠান।' : 'The extension data was old or incomplete, so it was not used. Send it again.');
      }
    }
    receive();
    window.addEventListener('hashchange', receive);
    return () => window.removeEventListener('hashchange', receive);
  }, [go, say]);

  const translate = useCallback<Translate>((bn, en) => (lang === 'bn' ? bn : en), [lang]);
  const share = useLiveShare(online && user?.status === 'approved', translate, say);
  const closeChat = useCallback(() => setChatOpen(false), []);

  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const ui = useMemo<Ui>(
    () => ({
      lang,
      T: translate,
      dark,
      say,
      go,
      openChat: (question) => {
        setChatOpen(true);
        if (question) void askChat(question);
      },
      user,
      online,
      trip,
      share,
      setTrip: (patch) => setTripState((prev) => ({ ...prev, ...patch })),
    }),
    [lang, dark, translate, say, go, askChat, user, online, trip, share],
  );
  const { T } = ui;

  function changeLang(next: Lang) {
    setLang(next);
    saveLang(next);
  }

  function changeTheme(next: ColorSchemePref) {
    setTheme(next);
    applyColorScheme(next);
  }

  async function syncNow(): Promise<boolean> {
    try {
      const [me, fresh, timesChanged] = await Promise.all([api.getMe(), api.getNotices(), refreshTimetable()]);
      if (timesChanged) setTimesVersion((n) => n + 1);
      rememberApproval(me.user);
      setUser(me.user);
      setNotices(fresh.notices);
      loadAccount();
      return true;
    } catch {
      return false;
    }
  }

  async function handleLogout() {
    if (share.train) share.stop();
    await disablePush().catch(() => {});
    await api.logout().catch(() => {});
    clearPrivateClientCache();
    chat.clear();
    setChatOpen(false);
    openLock();
    setAccount(null);
    setUser(null);
    setOfflineMode(false);
    setPage('home');
  }

  if (!authChecked) {
    return (
      <div className="rr">
        <div className="auth">
          <div className="brand">
            <span className="mark">
              <Icon name="train" />
            </span>
            RAR Rail
          </div>
          <p className="mu">{T('লোড হচ্ছে', 'Loading')}</p>
        </div>
      </div>
    );
  }

  // Everything below is for approved members, or a device last used by one when it is offline
  if (!offlineMode && user?.status !== 'approved') {
    return (
      <>
        <AuthGate
          lang={lang}
          onChangeLang={changeLang}
          user={user}
          onAuthenticated={(u) => {
            rememberApproval(u);
            openLock();
            setUser(u);
            setOfflineMode(false);
          }}
          onLogout={handleLogout}
          onEnterOfflineMode={canUseOfflinePlanner() ? () => setOfflineMode(true) : undefined}
        />
        <UpdatePrompt T={T} />
      </>
    );
  }

  if (lock.locked) {
    return (
      <>
        <LockScreen T={T} email={user?.email} onOpen={openLock} onLogout={() => void handleLogout()} />
        <UpdatePrompt T={T} />
      </>
    );
  }

  const items = PAGES.filter((p) => p.key !== 'admin' || user?.role === 'admin');
  const current = items.some((p) => p.key === page) ? page : 'home';
  const synced = isOnline && !offlineMode;

  return (
    <UiContext.Provider value={ui}>
      <div className="rr">
        <div className="shell">
          <aside className="side">
            <div className="brand">
              <span className="mark">
                <Icon name="train" />
              </span>
              RAR Rail
            </div>
            <nav aria-label={T('প্রধান মেনু', 'Main menu')}>
              {items.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={p.key === current ? 'on' : ''}
                  aria-current={p.key === current ? 'page' : undefined}
                  onClick={() => go(p.key)}
                >
                  <span className={`ni ${p.key}`}>
                    <Icon name={p.icon} size={19} />
                  </span>
                  <span className="gr">{T(p.bn, p.en)}</span>
                </button>
              ))}
            </nav>
            <div className="me row">
              {user ? (
                <Avatar name={user.name} photo={account?.photo} />
              ) : (
                <span className="mark">
                  <Icon name="offline" />
                </span>
              )}
              <div className="gr">
                <b>{user ? user.name : T('অফলাইন প্ল্যানার', 'Offline planner')}</b>
                <div className="mu sm">{user ? `${roleName(user.role, T)} · ${planName(user.planTier)}` : T('সেভ করা সময়সূচি', 'Saved timetable')}</div>
              </div>
            </div>
          </aside>

          <div style={{ minWidth: 0 }}>
            <header className="top">
              <div className="brand">
                <span className="mark">
                  <Icon name="train" />
                </span>
                RAR Rail
              </div>
              <span className="gr" />
              <span className="sync" role="status" title={synced ? T('সিঙ্ক আছে', 'Synced') : T('অফলাইন', 'Offline')}>
                <span className={synced ? 'dot' : 'dot w'} />
                <span>{synced ? T('সিঙ্ক আছে', 'Synced') : T('অফলাইন', 'Offline')}</span>
              </span>
              <button
                type="button"
                className="ib"
                onClick={() => changeTheme(dark ? 'light' : 'dark')}
                aria-label={dark ? T('লাইট থিম', 'Light theme') : T('ডার্ক থিম', 'Dark theme')}
              >
                <Icon name={dark ? 'sun' : 'moon'} />
              </button>
              <button
                type="button"
                className="ib"
                onClick={() => changeLang(lang === 'bn' ? 'en' : 'bn')}
                aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
              >
                {lang === 'bn' ? 'EN' : 'বাং'}
              </button>
            </header>

            <main className="main" key={`${current}-${visit.n}-${timesVersion}`}>
              {share.train && (
                <div className="note g mid">
                  <Icon name="pin" />
                  <div className="gr">
                    <b>{T(`${share.train} থেকে আপনার location যাচ্ছে`, `Sharing your location from ${share.train}`)}</b>
                  </div>
                  <button type="button" className="b3" onClick={share.stop}>
                    {T('বন্ধ করুন', 'Stop')}
                  </button>
                </div>
              )}
              {current === 'home' && <NoticeBanner notices={notices} />}
              {!synced && (
                <div className="note">
                  <Icon name="offline" />
                  <div className="gr">
                    <b>
                      {needsLogin ? T('ইন্টারনেট আছে, কিন্তু login করা নেই', 'You are online but not signed in') : T('অফলাইন প্ল্যানার চলছে', 'Offline planner')}
                    </b>
                    <div>
                      {needsLogin
                        ? T(
                            'এখন শুধু সেভ করা সময়সূচি দেখা যাচ্ছে। Login করলে এলার্ট, sync আর RAR AI চালু হবে।',
                            'Only the saved timetable is shown. Sign in for alerts, sync and RAR AI.',
                          )
                        : T(
                            'ট্রেন, সময়, বগি আর সেভ করা টিকিট দেখা যাবে। এলার্ট, sync আর RAR AI ইন্টারনেট এলে নিজে চালু হবে।',
                            'Trains, times, coaches and saved tickets still work. Alerts, sync and RAR AI come back with the internet.',
                          )}
                    </div>
                  </div>
                  {needsLogin && (
                    <button type="button" className="b1" onClick={() => setOfflineMode(false)}>
                      {T('Login করুন', 'Sign in')}
                    </button>
                  )}
                </div>
              )}

              {current === 'home' && <HomePage />}
              {current === 'split' && <SplitMatrixPage jump={visit.jump} />}
              {current === 'seat' && <SeatAssistantPage jump={visit.jump} />}
              {current === 'board' && <LiveTrainPage jump={visit.jump} />}
              {current === 'group' && <GroupBookingPage />}
              {current === 'vault' && <TicketVaultPage jump={visit.jump} />}
              {current === 'admin' && user && <AdminPage currentUser={user} />}
              {current === 'settings' && (
                <SettingsPage
                  pageNames={PAGES}
                  account={account}
                  onAccountChange={loadAccount}
                  lock={lock}
                  onChangeLang={changeLang}
                  theme={theme}
                  onChangeTheme={changeTheme}
                  onUserUpdated={setUser}
                  onSync={syncNow}
                  onLogout={handleLogout}
                  onExitOfflineMode={() => setOfflineMode(false)}
                />
              )}
            </main>
          </div>
        </div>

        {!chatOpen && !moreOpen && (
          <button type="button" className={botAway ? 'fab away' : 'fab'} onClick={() => setChatOpen(true)} aria-label={T('RAR AI-কে জিজ্ঞাসা করুন', 'Ask RAR AI')}>
            <Robot size={50} />
          </button>
        )}

        <UpdatePrompt T={T} />
        <div className="bot">
          {moreOpen && (
            <div className="more" id="more-menu">
              {items
                .filter((p) => !p.tab)
                .map((p) => (
                  <button key={p.key} type="button" className="b2" onClick={() => go(p.key)}>
                    <span className={`ni ${p.key}`}>
                      <Icon name={p.icon} size={19} />
                    </span>
                    {T(p.bn, p.en)}
                  </button>
                ))}
            </div>
          )}
          <nav className="nav" aria-label={T('নিচের মেনু', 'Bottom menu')}>
            {items
              .filter((p) => p.tab)
              .map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={p.key === current && !moreOpen ? 'on' : ''}
                  aria-current={p.key === current ? 'page' : undefined}
                  onClick={() => go(p.key)}
                >
                  <Icon name={p.icon} size={22} />
                  {T(p.bn, p.en)}
                </button>
              ))}
            <button
              type="button"
              className={moreOpen || !items.find((p) => p.key === current)?.tab ? 'on' : ''}
              aria-expanded={moreOpen}
              aria-controls="more-menu"
              onClick={() => setMoreOpen((open) => !open)}
            >
              <Icon name="menu" size={22} />
              {T('আরও', 'More')}
            </button>
          </nav>
        </div>

        {chatOpen && <RailChat chat={chat} pageName={PAGES.find((p) => p.key === current)?.bn ?? ''} onClose={closeChat} />}
        <div className="toast" role="status">
          {toast}
        </div>
      </div>
    </UiContext.Provider>
  );
}
