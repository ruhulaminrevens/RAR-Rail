import { useState } from 'react';
import { loadLook, PALETTES, saveLook, type Palette } from '../lib/prefs';
import { glide } from '../lib/motion';
import { PURCHASE_HISTORY_URL } from '../lib/links';
import { useUi, type Jump, type PageKey } from '../lib/ui';
import { Icon, type IconName } from './Icon';
import { Modal } from './Modal';

interface Item {
  icon: IconName;
  bn: string;
  en: string;
  /** Where it is. A link opens outside the app; 'ai' opens the assistant. */
  to: [page: PageKey, jump?: Jump] | 'ai' | { href: string };
  admin?: boolean;
}

const GROUPS: Array<{ bn: string; en: string; items: Item[] }> = [
  {
    bn: 'বুকিং',
    en: 'Booking',
    items: [
      { icon: 'ticket', bn: 'নতুন বুকিং', en: 'New booking', to: ['home'] },
      { icon: 'split', bn: 'ব্রেক জার্নি, 2 টিকিট', en: 'Broken journey, 2 tickets', to: ['home', { spot: 'ways' }] },
      { icon: 'users', bn: 'পরিবারের সব ID-তে Run', en: 'Run all family IDs', to: ['home', { spot: 'run' }] },
      { icon: 'seat', bn: 'সিট, বগি ও retry-র নিয়ম', en: 'Seat, coach and retry rules', to: ['home', { spot: 'rules' }] },
      { icon: 'timer', bn: 'টিকিট খোলার countdown', en: 'Countdown to opening', to: ['home', { spot: 'book-pass' }] },
      { icon: 'calendar', bn: 'টিকিট খোলার নিয়ম', en: 'Ticket opening rule', to: ['settings', { spot: 'set-rule' }] },
      { icon: 'history', bn: 'চলমান বুকিং ও এলার্ট', en: 'Bookings and alerts', to: ['home', { spot: 'book-saved' }] },
      { icon: 'puzzle', bn: 'Extension', en: 'Extension', to: ['settings', { spot: 'set-extension' }] },
    ],
  },
  {
    bn: 'ট্রেন',
    en: 'Trains',
    items: [
      { icon: 'pin', bn: 'লাইভ ম্যাপ ও 3D', en: 'Live map and 3D', to: ['board'] },
      { icon: 'board', bn: 'স্টেশন বোর্ড', en: 'Station board', to: ['board', { spot: 'board' }] },
      { icon: 'coach', bn: 'বগি কোথায় থামে', en: 'Where the coach stops', to: ['board', { train: '705' }] },
      { icon: 'message', bn: 'ট্রেনের chat ও সব স্টেশন', en: 'Train chat and all stops', to: ['board', { train: '705' }] },
      { icon: 'star', bn: 'পছন্দের ট্রেন', en: 'Favourite trains', to: ['home', { spot: 'book-saved' }] },
      { icon: 'share', bn: 'পরিবারের কে কোথায়', en: 'Where the family is', to: ['board', { spot: 'live-family' }] },
      { icon: 'alert', bn: 'দেরি বা অবস্থান জানানো', en: 'Report a delay or place', to: ['board', { spot: 'live-family' }] },
    ],
  },
  {
    bn: 'টিকিট',
    en: 'Tickets',
    items: [
      { icon: 'file', bn: 'সেভ করা টিকিট', en: 'Saved tickets', to: ['vault'] },
      { icon: 'download', bn: 'e-Ticket PDF থেকে নেওয়া', en: 'Read an e-Ticket PDF', to: ['vault', { spot: 'vault-add' }] },
      { icon: 'edit', bn: 'হাতে লিখে টিকিট যোগ', en: 'Type in a ticket', to: ['vault', { spot: 'vault-add' }] },
      { icon: 'whatsapp', bn: 'WhatsApp-এ পাঠানো', en: 'Send tickets on WhatsApp', to: ['vault'] },
      { icon: 'bell', bn: 'নামার আগে alarm', en: 'Alarm before arrival', to: ['vault', { spot: 'vault-add' }] },
      { icon: 'external', bn: 'Purchase History', en: 'Purchase history', to: { href: PURCHASE_HISTORY_URL } },
    ],
  },
  {
    bn: 'আমার app',
    en: 'My app',
    items: [
      { icon: 'message', bn: 'RAR AI-কে জিজ্ঞাসা', en: 'Ask RAR AI', to: 'ai' },
      { icon: 'send', bn: 'Telegram ও phone এলার্ট', en: 'Telegram and phone alerts', to: ['settings', { spot: 'set-alerts' }] },
      { icon: 'lock', bn: 'Password, 2FA ও auto-lock', en: 'Password, 2FA and auto-lock', to: ['settings', { spot: 'set-security' }] },
      { icon: 'settings', bn: 'লেখা, robot ও শুরুর page', en: 'Text, robot and start page', to: ['settings', { spot: 'set-look' }] },
      { icon: 'refresh', bn: 'Update, sync ও offline copy', en: 'Update, sync and offline copy', to: ['settings', { spot: 'set-app' }] },
      { icon: 'user', bn: 'অ্যাকাউন্ট ও logout', en: 'Account and sign-out', to: ['settings', { spot: 'set-account' }] },
      { icon: 'shield', bn: 'সদস্য ও অ্যাডমিন', en: 'Members and admin', to: ['admin'], admin: true },
    ],
  },
];

/** Every feature of the app in one searchable place, with the quick choices on top. */
export function AppMenu({ dark, onTheme, onLang, onClose }: { dark: boolean; onTheme: () => void; onLang: () => void; onClose: () => void }) {
  const { lang, T, go, openChat, user } = useUi();
  const [find, setFind] = useState('');
  const words = find.trim().toLowerCase();
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => (!i.admin || user?.role === 'admin') && `${i.bn} ${i.en} ${g.bn} ${g.en}`.toLowerCase().includes(words)),
  })).filter((g) => g.items.length > 0);

  function open(to: Item['to']) {
    if (typeof to === 'object' && 'href' in to) return;
    onClose();
    if (to === 'ai') openChat();
    else go(to[0], to[1]);
  }

  return (
    <Modal title={T('সব ফিচার', 'All features')} onClose={onClose}>
      <div className="am">
        <div className="am-q">
          <Swatches />
          <button type="button" className="b2" onClick={onTheme}>
            <Icon name={dark ? 'sun' : 'moon'} size={18} /> {dark ? T('লাইট', 'Light') : T('ডার্ক', 'Dark')}
          </button>
          <button type="button" className="b2" onClick={onLang}>
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>
        <label className="am-s">
          <Icon name="search" size={18} />
          <input id="menu-find" type="search" value={find} placeholder={T('কী খুঁজছেন?', 'What are you looking for?')} aria-label={T('ফিচার খুঁজুন', 'Find a feature')} onChange={(e) => setFind(e.target.value)} />
        </label>
        <div className="am-g">
          {groups.map((g) => (
            <section key={g.en}>
              <h3>{T(g.bn, g.en)}</h3>
              <ul>
                {g.items.map((i) => {
                  const text = (
                    <>
                      <i>
                        <Icon name={i.icon} size={18} />
                      </i>
                      {T(i.bn, i.en)}
                    </>
                  );
                  return (
                    <li key={i.en}>
                      {typeof i.to === 'object' && 'href' in i.to ? (
                        <a href={i.to.href} target="_blank" rel="noopener noreferrer">
                          {text}
                        </a>
                      ) : (
                        <button type="button" onClick={() => open(i.to)}>
                          {text}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {groups.length === 0 && <p className="mu">{T('এই নামে কিছু নেই।', 'Nothing by that name.')}</p>}
        </div>
      </div>
    </Modal>
  );
}

const NAMES: Record<Palette, [bn: string, en: string]> = {
  rose: ['গোলাপি', 'Rose'],
  sky: ['আকাশ', 'Sky'],
  slate: ['স্লেট', 'Slate'],
};

/** The colours of the whole app. */
export function Swatches({ named }: { named?: boolean }) {
  const { T } = useUi();
  const [now, setNow] = useState(() => loadLook().palette);
  const pick = (palette: Palette) =>
    glide('look', () => {
      setNow(palette);
      saveLook({ ...loadLook(), palette });
    });
  return (
    <div className={named ? 'sw named' : 'sw'} role="group" aria-label={T('App-এর রঙ', 'App colours')}>
      {PALETTES.map((p) => (
        <button key={p} type="button" className={p === now ? `on sw-${p}` : `sw-${p}`} aria-pressed={p === now} aria-label={T(...NAMES[p])} title={T(...NAMES[p])} onClick={() => pick(p)}>
          <i />
          {named && T(...NAMES[p])}
        </button>
      ))}
    </div>
  );
}
