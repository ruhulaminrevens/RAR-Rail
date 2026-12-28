import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_MESSAGE_CHARS, MAX_POLL_OPTIONS, plannedStops, type TrainMessage, type TrainStatus } from '../../../../shared/live-train';
import type { TrainDefinition } from '../../../../shared/types';
import { api } from '../../lib/api';
import { clockAt, errorText } from '../../lib/format';
import { usePolled } from '../../lib/live-data';
import { loadMySeat, saveMySeat } from '../../lib/storage';
import { useUi } from '../../lib/ui';
import { Inp, Sel } from '../fields';
import { Icon } from '../Icon';

const REFRESH_MS = 10_000;

const coachOf = (seat: string): string => seat.trim().split(/[\s-]/)[0].toUpperCase();

function dhakaClock(iso: string): string {
  const d = new Date(Date.parse(iso) + 6 * 60 * 60 * 1000);
  return clockAt(d.getUTCHours() * 60 + d.getUTCMinutes());
}

/** What members of one run write to each other. */
export function TrainChat({ train, onTrain, followers }: { train: TrainDefinition; onTrain: number; followers: number }) {
  const { T, online, say, user, share } = useUi();
  const { data, reload, set } = usePolled(online ? () => api.getTrainMessages(train.number) : null, train.number, REFRESH_MS);
  const messages = data?.messages ?? [];
  const [seat, setSeat] = useState(() => loadMySeat(train.number));
  const [coach, setCoach] = useState('');
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<TrainMessage | null>(null);
  const [answers, setAnswers] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sharing = share.train === train.number && share.sending;

  const coaches = [...new Set(messages.map((m) => m.coach).filter(Boolean))].sort();
  const shown = coach ? messages.filter((m) => m.kind === 'status' || m.coach === coach) : messages;

  // Follow new messages, unless the person has scrolled up to read
  const boxRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const lastId = shown[shown.length - 1]?.id;
  useEffect(() => {
    const box = boxRef.current;
    if (box && atEnd.current) box.scrollTop = box.scrollHeight;
  }, [lastId]);

  async function send(payload: Parameters<typeof api.sendTrainMessage>[1]): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      atEnd.current = true;
      set(await api.sendTrainMessage(train.number, { coach: coachOf(seat), ...payload }));
      return true;
    } catch (err) {
      say(errorText(err, T));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendDraft(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    const options = answers?.map((a) => a.trim()).filter(Boolean);
    if (options && new Set(options).size < 2) {
      say(T('Poll-এ অন্তত 2টি আলাদা উত্তর লিখুন।', 'Write at least two different answers.'));
      return;
    }
    if (await send({ text: draft, options, replyTo: replyTo?.id })) {
      setDraft('');
      setReplyTo(null);
      setAnswers(null);
    }
  }

  function sendStatus(status: TrainStatus) {
    const km = share.km ?? 0;
    const nearest = plannedStops(train).reduce((a, b) => (Math.abs(b.km - km) < Math.abs(a.km - km) ? b : a));
    void send({ status, stationId: nearest.stationId });
  }

  async function vote(message: TrainMessage, option: number) {
    try {
      await api.voteTrainPoll(message.id, message.myVote === option ? null : option);
      reload();
    } catch (err) {
      say(errorText(err, T));
    }
  }

  async function remove(message: TrainMessage) {
    try {
      await api.deleteTrainMessage(message.id);
      reload();
    } catch (err) {
      say(errorText(err, T));
    }
  }

  if (!online) {
    return (
      <section className="card">
        <h2>{T('যাত্রীদের চ্যাট', 'Passenger chat')}</h2>
        <p className="mu">{T('চ্যাট দেখতে ইন্টারনেট আর login লাগবে।', 'The chat needs the internet and a signed-in account.')}</p>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="row sb">
        <h2>{T('যাত্রীদের চ্যাট', 'Passenger chat')}</h2>
        <span className="mu sm">{T(`${onTrain} জন ট্রেনে · ${followers} জন follow করছেন`, `${onTrain} on the train · ${followers} following`)}</span>
      </div>
      <div className="g2">
        <Inp
          label={T('আমার বগি ও সিট', 'My coach and seat')}
          value={seat}
          maxLength={14}
          placeholder={T('যেমন CHA-21', 'e.g. CHA-21')}
          onChange={(v) => {
            setSeat(v);
            saveMySeat(train.number, v);
          }}
        />
        <Sel
          label={T('কোন বগির কথা', 'Show coach')}
          value={coach}
          options={[{ value: '', label: T('সব বগি', 'All coaches') }, ...[...new Set([...coaches, ...(coach ? [coach] : [])])].map((c) => ({ value: c, label: T(`শুধু ${c}`, `Only ${c}`) }))]}
          onChange={setCoach}
        />
      </div>
      <div
        className="chatb"
        ref={boxRef}
        role="log"
        aria-label={T('বার্তা', 'Messages')}
        onScroll={(e) => {
          const box = e.currentTarget;
          atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
        }}
      >
        {shown.length === 0 && <p className="mu">{T('এখনো কেউ কিছু লেখেনি।', 'Nobody has written yet.')}</p>}
        {shown.map((m) =>
          m.kind === 'status' ? (
            <div key={m.id} className="sys">
              {m.text} · {dhakaClock(m.createdAt)}
            </div>
          ) : (
            <Bubble
              key={m.id}
              message={m}
              mine={m.userId === user?.id}
              canDelete={m.userId === user?.id || user?.role === 'admin'}
              time={dhakaClock(m.createdAt)}
              onReply={() => {
                setReplyTo(m);
                inputRef.current?.focus();
              }}
              onDelete={() => void remove(m)}
              onVote={(option) => void vote(m, option)}
            />
          ),
        )}
      </div>
      {sharing ? (
        <div className="f">
          <span>{T('এক tap-এ ট্রেনের খবর দিন', 'Report with one tap')}</span>
          <div className="qs">
            {(
              [
                ['arrived', T('স্টেশনে এসেছে', 'At a station')],
                ['left', T('ছেড়ে গেছে', 'Has left')],
                ['halted', T('থেমে আছে', 'Halted')],
                ['crossing', T('ক্রসিং', 'Crossing')],
              ] as const
            ).map(([status, text]) => (
              <button key={status} type="button" disabled={busy} onClick={() => sendStatus(status)}>
                {text}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="mu sm">
          {T('“আমি এই ট্রেনে আছি” চালু করলে এক tap-এ ট্রেনের খবর দেওয়া যায়।', 'Switch on “I am on this train” to report with one tap.')}
        </p>
      )}
      <form className="net" onSubmit={sendDraft}>
        {replyTo && (
          <div className="row">
            <div className="qt gr">
              {replyTo.userName}: {replyTo.text.slice(0, 80)}
            </div>
            <button type="button" className="ib" onClick={() => setReplyTo(null)} aria-label={T('উত্তর বাতিল', 'Cancel reply')}>
              <Icon name="x" />
            </button>
          </div>
        )}
        {answers && (
          <div className="g2">
            {answers.map((answer, i) => (
              <Inp
                key={i}
                label={T(`উত্তর ${i + 1}`, `Answer ${i + 1}`)}
                value={answer}
                maxLength={60}
                onChange={(v) => setAnswers(answers.map((a, k) => (k === i ? v : a)))}
              />
            ))}
            {answers.length < MAX_POLL_OPTIONS && (
              <button type="button" className="b3" onClick={() => setAnswers([...answers, ''])}>
                <Icon name="plus" size={18} /> {T('আরও উত্তর', 'Add answer')}
              </button>
            )}
          </div>
        )}
        <div className="ci">
          <button type="button" className="ib" aria-pressed={answers !== null} aria-label={T('Poll বানান', 'Make a poll')} onClick={() => setAnswers(answers ? null : ['', ''])}>
            <Icon name={answers ? 'x' : 'board'} />
          </button>
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={MAX_MESSAGE_CHARS}
            enterKeyHint="send"
            aria-label={answers ? T('Poll-এর প্রশ্ন', 'Poll question') : T('বার্তা', 'Message')}
            placeholder={answers ? T('Poll-এর প্রশ্ন', 'Poll question') : T('বার্তা লিখুন', 'Write a message')}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="b1" disabled={busy || !draft.trim()} aria-label={T('পাঠান', 'Send')}>
            <Icon name="send" />
          </button>
        </div>
      </form>
      <p className="mu sm">
        {T(
          'শুধু অনুমোদিত সদস্যরা দেখেন। চ্যাটে শুধু বগি দেখায়, সিট নম্বর এই phone-এই থাকে। যাত্রা শেষের 24 ঘণ্টা পর চ্যাট মুছে যায়।',
          'Only approved members see this. The chat shows only your coach; the seat stays on this phone. The chat is deleted 24 hours after the journey.',
        )}
      </p>
    </section>
  );
}

function Bubble({
  message,
  mine,
  canDelete,
  time,
  onReply,
  onDelete,
  onVote,
}: {
  message: TrainMessage;
  mine: boolean;
  canDelete: boolean;
  time: string;
  onReply: () => void;
  onDelete: () => void;
  onVote: (option: number) => void;
}) {
  const { T } = useUi();
  const votes = message.options.reduce((sum, o) => sum + o.votes, 0);
  const badge = [message.onTrain && T('ট্রেনে আছেন', 'On the train'), message.coach].filter(Boolean).join(', ');
  return (
    <div className={mine ? 'cm me' : 'cm'}>
      {!mine && (
        <span className="av" aria-hidden="true">
          {[...message.userName.trim()][0]?.toUpperCase()}
        </span>
      )}
      <div className="bb">
        {!mine && (
          <div className="row wr">
            <b>{message.userName}</b>
            {badge && <span className={message.onTrain ? 'tag g' : 'tag'}>{badge}</span>}
          </div>
        )}
        {message.replyTo && (
          <div className="qt">
            {message.replyTo.userName}: {message.replyTo.text}
          </div>
        )}
        <div className="tx">{message.text}</div>
        {message.kind === 'poll' && (
          <div className="po">
            {message.options.map((o, i) => (
              <button key={o.text} type="button" aria-pressed={message.myVote === i} onClick={() => onVote(i)}>
                <i style={{ width: `${votes ? (o.votes / votes) * 100 : 0}%` }} />
                <span>
                  {message.myVote === i && '✓ '}
                  {o.text}
                </span>
                <span className="num">{o.votes}</span>
              </button>
            ))}
          </div>
        )}
        <div className="row bf">
          <span className="sm">{time}</span>
          <button type="button" onClick={onReply}>
            {T('উত্তর দিন', 'Reply')}
          </button>
          {canDelete && (
            <button type="button" onClick={onDelete}>
              {T('মুছুন', 'Delete')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
