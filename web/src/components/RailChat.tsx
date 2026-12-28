import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_CHAT_MESSAGES, MAX_QUESTION_CHARS, type RailChatAnswer } from '../../../shared/ai-chat';
import { answerRailQuery } from '../../../shared/nl-query';
import type { Lang } from '../i18n';
import { api } from '../lib/api';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

export interface ChatEntry {
  id: number;
  question: string;
  /** Missing while the answer is on its way. */
  reply?: RailChatAnswer;
}

export const CHAT_EXAMPLES: Record<Lang, string[]> = {
  bn: ['ঢাকা থেকে সান্তাহার ট্রেন', '705 এর CHA বগি কোথায়?', '753 টিকিট কখন খুলবে?', 'ঢাকা স্টেশন বোর্ড'],
  en: ['Dhaka to Santahar trains', 'Where is coach CHA on 705?', 'When do tickets open for 753?', 'Dhaka station board'],
};

function builtInAnswer(question: string, lang: Lang): RailChatAnswer {
  const result = answerRailQuery(question);
  return {
    answer: lang === 'bn' ? result.answerBn : result.answerEn,
    source: 'rules',
    reason: 'unavailable',
    portalUrl: result.portalUrl,
    smsUri: result.smsUri,
    suggestedAction: result.suggestedAction,
  };
}

/** Holds the conversation while the app is open. Nothing is stored on the phone or the server. */
export function useRailChat(lang: Lang, online: boolean) {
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
      reply = await api.askRailAi(messages, lang);
    } catch {
      reply = builtInAnswer(question, lang);
    }
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, reply } : e)));
  }

  return { entries, busy, ask, clear: () => setEntries([]) };
}

export function RailChat({ chat, onClose }: { chat: ReturnType<typeof useRailChat>; onClose: () => void }) {
  const { lang, T, go, online } = useUi();
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);
  const { entries, busy } = chat;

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
    if (reply.source === 'ai') return T('RAR AI · app-এর সময়সূচি দেখে', "RAR AI · from the app's timetable");
    if (reply.reason === 'limit') {
      return T('আজকের AI সীমা শেষ, তাই app-এর সাধারণ উত্তর', "Today's AI limit is used up, so this is the app's basic answer");
    }
    return T('app-এর সাধারণ উত্তর', "The app's basic answer");
  }

  function openFrom(reply: RailChatAnswer, page: 'split' | 'board') {
    const action = reply.suggestedAction;
    onClose();
    go(page, { train: action?.trainNumber, from: action?.fromStationId, to: action?.toStationId });
  }

  return (
    <aside className="chat" role="dialog" aria-label="RAR AI">
      <header className="chat-h">
        <span className="mark">
          <Icon name="spark" />
        </span>
        <div className="gr">
          <h2>RAR AI</h2>
          <div className="mu sm">{T('ট্রেন, টিকিট আর এই app নিয়ে প্রশ্ন করুন', 'Ask about trains, tickets and this app')}</div>
        </div>
        {entries.length > 0 && (
          <button type="button" className="ib" onClick={chat.clear} disabled={busy} aria-label={T('নতুন করে শুরু করুন', 'Start again')}>
            <Icon name="refresh" />
          </button>
        )}
        <button type="button" className="ib" onClick={onClose} aria-label={T('বন্ধ করুন', 'Close')}>
          <Icon name="x" />
        </button>
      </header>

      <div className="chat-b" aria-live="polite">
        {entries.length === 0 && (
          <>
            <div className="bub">
              {T(
                'কোথায় যাবেন, কবে, কী দরকার লিখুন। ট্রেন মিলিয়ে দেখা, ভাড়া, টিকিট খোলার সময়, বগির জায়গা বা app-এর কোন page-এ কী আছে, সব জিজ্ঞাসা করতে পারেন।',
                'Tell me where and when you want to go. I can compare trains, fares, ticket opening times and coach positions, or explain any page of this app.',
              )}
            </div>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {CHAT_EXAMPLES[lang].map((q) => (
                <button key={q} type="button" className="chip" onClick={() => void chat.ask(q)}>
                  {q}
                </button>
              ))}
            </div>
          </>
        )}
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
                          <Icon name="external" size={18} /> {T('পোর্টাল', 'Portal')}
                        </a>
                      )}
                      {reply.smsUri && (
                        <a className="b2" href={reply.smsUri}>
                          <Icon name="message" size={18} /> 16318 SMS
                        </a>
                      )}
                      {action?.tab === 'split' && action.trainNumber && (
                        <button type="button" className="b2" onClick={() => openFrom(reply, 'split')}>
                          <Icon name="split" size={18} /> {T('ব্রেক জার্নি', 'Split journey')}
                        </button>
                      )}
                      {action?.tab === 'board' && action.trainNumber && (
                        <button type="button" className="b2" onClick={() => openFrom(reply, 'board')}>
                          <Icon name="coach" size={18} /> {T('বগি ম্যাপ', 'Coach map')}
                        </button>
                      )}
                    </div>
                    <span className="mu sm">{sourceNote(reply)}</span>
                  </>
                ) : (
                  <div className="bub">
                    <span className="dots" role="status" aria-label={T('উত্তর লিখছে', 'Writing an answer')}>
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
        <div className="row">
          <input
            ref={inputRef}
            className="in gr"
            value={text}
            maxLength={MAX_QUESTION_CHARS}
            onChange={(e) => setText(e.target.value)}
            aria-label={T('আপনার প্রশ্ন', 'Your question')}
            placeholder={T('প্রশ্ন লিখুন', 'Type a question')}
          />
          <button type="submit" className="b1" disabled={busy || !text.trim()} aria-label={T('পাঠান', 'Send')}>
            <Icon name="send" />
          </button>
        </div>
        <p className="mu sm">
          {online
            ? T('AI ভুল করতে পারে। খালি সিট আর live অবস্থান জানে না, পোর্টালে মিলিয়ে নিন।', 'AI can be wrong and cannot see free seats or live positions. Check the portal.')
            : T('অফলাইনে শুধু app-এর সাধারণ উত্তর পাওয়া যাবে।', "Offline, only the app's basic answers are available.")}
        </p>
      </form>
    </aside>
  );
}
