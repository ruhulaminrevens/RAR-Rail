import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { MAX_CHAT_MESSAGES, MAX_QUESTION_CHARS, type RailChatAnswer } from '../../../shared/ai-chat';
import { STATION_BY_ID } from '../../../shared/br-data';
import { answerRailQuery } from '../../../shared/nl-query';
import { api } from '../lib/api';
import { CHAT_EXAMPLES, greetingAt } from '../lib/chat-text';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';
import { Robot } from './Robot';

export interface ChatEntry {
  id: number;
  question: string;
  /** Missing while the answer is on its way. */
  reply?: RailChatAnswer;
}

/** "ঢাকা (কমলাপুর)" → "ঢাকা" */
function shortName(stationId: string): string {
  return (STATION_BY_ID[stationId]?.nameBn ?? stationId).replace(/ \(.*\)$/, '');
}

function builtInAnswer(question: string): RailChatAnswer {
  const result = answerRailQuery(question);
  return {
    answer: result.answerBn,
    source: 'rules',
    reason: 'unavailable',
    portalUrl: result.portalUrl,
    smsUri: result.smsUri,
    suggestedAction: result.suggestedAction,
  };
}

/** Holds the conversation while the app is open. Nothing is stored on the phone or the server. */
export function useRailChat(online: boolean) {
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const nextId = useRef(1);
  const busy = entries.some((e) => !e.reply);

  async function ask(text: string) {
    const question = text.trim().slice(0, MAX_QUESTION_CHARS);
    if (!question || busy) return;
    const id = nextId.current++;
    const history = entries.flatMap((e) => [
      { role: 'user' as const, content: e.question },
      { role: 'assistant' as const, content: e.reply?.answer ?? '' },
    ]);
    setEntries((prev) => [...prev, { id, question }]);
    let reply: RailChatAnswer;
    try {
      if (!online) throw new Error('offline');
      const messages = [...history, { role: 'user' as const, content: question }].slice(-MAX_CHAT_MESSAGES);
      reply = await api.askRailAi(messages, 'bn');
    } catch {
      reply = builtInAnswer(question);
    }
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, reply } : e)));
  }

  return { entries, busy, ask, clear: () => setEntries([]) };
}

export function RailChat({
  chat,
  pageName,
  onClose,
}: {
  chat: ReturnType<typeof useRailChat>;
  pageName: string;
  onClose: () => void;
}) {
  const { go, online, user, trip } = useUi();
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const [{ greeting, clock }] = useState(() => greetingAt(new Date()));
  // How much of the screen the phone keyboard covers, so the panel can sit above it.
  const [keyboard, setKeyboard] = useState(0);
  const { entries, busy } = chat;
  const suggestions = [`${pageName} page-এ কী কী করা যায়?`, `${shortName(trip.from)} থেকে ${shortName(trip.to)} ট্রেন`, ...CHAT_EXAMPLES];

  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => setKeyboard(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    measure();
    view.addEventListener('resize', measure);
    view.addEventListener('scroll', measure);
    return () => {
      view.removeEventListener('resize', measure);
      view.removeEventListener('scroll', measure);
    };
  }, []);

  useEffect(() => {
    // On phones the keyboard would cover the examples, so only larger screens start in the text box.
    if (window.matchMedia('(min-width: 680px)').matches) inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    lastRef.current?.scrollIntoView({ block: 'start' });
  }, [entries]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !text.trim()) return;
    void chat.ask(text);
    setText('');
  }

  function sourceNote(reply: RailChatAnswer): string {
    if (reply.source === 'ai') return 'App-এর timetable দেখে AI-এর উত্তর';
    if (reply.reason === 'limit') {
      return 'আজকের AI limit শেষ, তাই app-এর সাধারণ উত্তর';
    }
    return 'App-এর সাধারণ উত্তর';
  }

  function openFrom(reply: RailChatAnswer, page: 'split' | 'board') {
    const action = reply.suggestedAction;
    onClose();
    go(page, { train: action?.trainNumber, from: action?.fromStationId, to: action?.toStationId });
  }

  return (
    <>
      <div className="chat-bg" onClick={onClose} />
      <aside
        className="chat"
        role="dialog"
        aria-label="RAR AI"
        style={{ '--kb': `${keyboard}px` } as CSSProperties}
      >
        <header className="chat-h">
          <Robot size={44} face />
          <div className="gr">
            <h2>{user ? `${user.name}-এর assistant` : 'আপনার assistant'}</h2>
            <div className="mu sm">এখন দেখছেন: {pageName}</div>
          </div>
          {entries.length > 0 && (
            <button type="button" className="ib" onClick={chat.clear} disabled={busy} aria-label="নতুন chat শুরু করুন">
              <Icon name="refresh" />
            </button>
          )}
          <button type="button" className="ib" onClick={onClose} aria-label="Chat বন্ধ করুন">
            <Icon name="x" />
          </button>
        </header>

        <div className="chat-b" aria-live="polite">
          <div className="chat-t mu sm">আজ {clock}</div>
          <div className="msg">
            <div className="bub">
              {greeting}
              {user ? `, ${user.name}` : ''}! কোথায় যাবেন আর কবে, লিখে দিন। Train, ভাড়া, ticket খোলার সময় বা coach-এর জায়গা, সব বলে দেব।
            </div>
          </div>
          {entries.map((entry, i) => {
            const { reply } = entry;
            const action = reply?.suggestedAction;
            return (
              <div key={entry.id} className="net" ref={i === entries.length - 1 ? lastRef : undefined}>
                <div className="msg me">
                  <div className="bub">{entry.question}</div>
                </div>
                <div className="msg">
                  {reply ? (
                    <>
                      <div className="bub">{reply.answer}</div>
                      <div className="row wr">
                        {reply.portalUrl && (
                          <a className="b2" href={reply.portalUrl} target="_blank" rel="noopener noreferrer">
                            <Icon name="external" size={18} /> Portal খুলুন
                          </a>
                        )}
                        {reply.smsUri && (
                          <a className="b2" href={reply.smsUri}>
                            <Icon name="message" size={18} /> 16318 SMS
                          </a>
                        )}
                        {action?.tab === 'split' && action.trainNumber && (
                          <button type="button" className="b2" onClick={() => openFrom(reply, 'split')}>
                            <Icon name="split" size={18} /> ব্রেক জার্নি
                          </button>
                        )}
                        {action?.tab === 'board' && action.trainNumber && (
                          <button type="button" className="b2" onClick={() => openFrom(reply, 'board')}>
                            <Icon name="coach" size={18} /> Coach map
                          </button>
                        )}
                      </div>
                      <span className="mu sm">{sourceNote(reply)}</span>
                    </>
                  ) : (
                    <div className="bub">
                      <span className="dots" role="status" aria-label="উত্তর লিখছে">
                        <i />
                        <i />
                        <i />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form className="chat-f" onSubmit={submit}>
          <div className="ask">
            <div className="chips" ref={chipsRef}>
              {suggestions.map((q) => (
                <button key={q} type="button" className="chip" disabled={busy} onClick={() => void chat.ask(q)}>
                  {q}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ask-n"
              aria-label="আরও প্রশ্ন দেখুন"
              onClick={() => {
                const row = chipsRef.current;
                if (!row) return;
                const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
                row.scrollTo({ left: atEnd ? 0 : row.scrollLeft + row.clientWidth * 0.7, behavior: 'smooth' });
              }}
            >
              <Icon name="chevron" size={18} />
            </button>
          </div>
          <div className="chat-i">
            <input
              ref={inputRef}
              value={text}
              maxLength={MAX_QUESTION_CHARS}
              onChange={(e) => setText(e.target.value)}
              aria-label="আপনার প্রশ্ন"
              placeholder="এখানে লিখুন..."
            />
            <button type="submit" disabled={busy || !text.trim()} aria-label="পাঠান">
              <Icon name="send" />
            </button>
          </div>
          <p className="mu">
            {online ? 'AI ভুল করতে পারে। খালি seat portal-এ দেখে নিন।' : 'Offline-এ শুধু app-এর সাধারণ উত্তর পাবেন।'}
          </p>
        </form>
      </aside>
    </>
  );
}
