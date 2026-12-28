import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { normalizeBengaliDigits } from '../../../shared/nl-query';
import type { MemberDetails } from '../../../shared/account';
import type { PaymentRequest, PublicUser, RouteNotice } from '../../../shared/types';
import { ActivityCard } from '../components/ActivityCard';
import { Area, Inp, Seg } from '../components/fields';
import { Icon } from '../components/Icon';
import { MemberCards, type MemberPatch } from '../components/MemberCards';
import { RailwayCard } from '../components/RailwayCard';
import { api } from '../lib/api';
import { errorText, formatDate } from '../lib/format';
import { useUi } from '../lib/ui';

const EMPTY_NOTICE = { titleBn: '', titleEn: '', bodyBn: '', bodyEn: '' };

export function AdminPage({ currentUser }: { currentUser: PublicUser }) {
  const { T, say } = useUi();
  const [users, setUsers] = useState<MemberDetails[]>([]);
  const [notices, setNotices] = useState<RouteNotice[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  // Counts what the admin did, so the log below shows it at once
  const [changes, setChanges] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(EMPTY_NOTICE);
  const [severity, setSeverity] = useState<RouteNotice['severity']>('warning');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [u, n, p] = await Promise.all([
        api.adminListUsers(),
        api.adminListNotices(),
        api.adminListPayments().catch(() => ({ payments: [] })),
      ]);
      setUsers(u.users);
      setNotices(n.notices);
      setPayments(p.payments);
    } catch (err) {
      say(errorText(err, T));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function updateUser(member: MemberDetails, patch: MemberPatch): Promise<boolean> {
    try {
      const res = await api.adminUpdateUser(member.id, patch);
      setUsers((prev) => prev.map((u) => (u.id === member.id ? res.user : u)));
      setChanges((n) => n + 1);
      say(
        member.status !== 'approved' && res.user.status === 'approved'
          ? T(`${res.user.name} এখন app ব্যবহার করতে পারবেন।`, `${res.user.name} can now use the app.`)
          : member.status === 'approved' && res.user.status !== 'approved'
            ? T(`${res.user.name}-এর access বন্ধ হয়েছে।`, `${res.user.name} no longer has access.`)
            : T('সেভ হয়েছে।', 'Saved.'),
      );
      return true;
    } catch (err) {
      say(errorText(err, T));
      return false;
    }
  }

  async function reviewPayment(id: string, action: 'approve' | 'reject') {
    try {
      const res = await api.adminReviewPayment(id, action);
      say(
        action === 'approve'
          ? T(`Pro চালু হয়েছে, মেয়াদ ${res.planExpiresAt?.slice(0, 10) ?? '–'}।`, `Pro is on until ${res.planExpiresAt?.slice(0, 10) ?? '–'}.`)
          : T('পেমেন্ট বাতিল হয়েছে।', 'Payment rejected.'),
      );
      setChanges((n) => n + 1);
      await refresh();
    } catch (err) {
      say(errorText(err, T));
    }
  }

  async function publishNotice(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.adminCreateNotice({
        ...notice,
        titleEn: notice.titleEn || notice.titleBn,
        bodyEn: notice.bodyEn || notice.bodyBn,
        severity,
      });
      setNotices((prev) => [res.notice, ...prev]);
      setNotice(EMPTY_NOTICE);
      setChanges((n) => n + 1);
      say(T('নোটিশ প্রকাশ হয়েছে, সদস্যদের কাছে বার্তাও যাচ্ছে।', 'Notice published. Members are being notified too.'));
    } catch (err) {
      say(errorText(err, T));
    }
  }

  async function toggleNotice(id: string, active: boolean) {
    try {
      await api.adminToggleNotice(id, active);
      setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, active } : n)));
      setChanges((n) => n + 1);
    } catch (err) {
      say(errorText(err, T));
    }
  }

  const severityNames: Record<RouteNotice['severity'], string> = {
    info: T('তথ্য', 'Info'),
    warning: T('সতর্কতা', 'Warning'),
    critical: T('জরুরি', 'Urgent'),
  };
  return (
    <>
      <div className="row sb wr">
        <div className="ph">
          <h1>{T('অ্যাডমিন', 'Admin')}</h1>
          <p className="mu">{T('এই page শুধু অ্যাডমিন দেখে।', 'Only the admin sees this page.')}</p>
        </div>
        <button type="button" className="b2" onClick={() => void refresh()} disabled={loading}>
          <Icon name="refresh" /> {loading ? T('লোড হচ্ছে', 'Loading') : T('রিফ্রেশ', 'Refresh')}
        </button>
      </div>

      <div className="stat">
        <div>
          <b>{users.length}</b>
          <span>{T('মোট user', 'Users')}</span>
        </div>
        <div>
          <b>{users.filter((u) => u.status === 'pending').length}</b>
          <span>{T('অনুমোদনের অপেক্ষায়', 'Waiting for approval')}</span>
        </div>
        <div>
          <b>{payments.filter((p) => p.status === 'pending').length}</b>
          <span>{T('পেন্ডিং পেমেন্ট', 'Pending payments')}</span>
        </div>
      </div>

      <MemberCards
        members={users}
        myId={currentUser.id}
        onUpdate={updateUser}
        onChanged={() => {
          setChanges((n) => n + 1);
          void refresh();
        }}
      />

      <ActivityCard version={changes} />

      <section className="card">
        <div className="ph">
          <h2>{T('পেমেন্ট যাচাই', 'Check payments')}</h2>
          <p className="mu sm">
            {T('TrxID মিলিয়ে Approve করলে Pro আর মেয়াদ নিজে বসে।', 'Match the TrxID and approve. Pro and its end date are set for you.')}
          </p>
        </div>
        {payments.length === 0 ? (
          <p className="mu">{T('কোনো পেমেন্ট জমা পড়েনি।', 'No payments submitted.')}</p>
        ) : (
          <div>
            {payments.map((p) => (
              <div key={p.id} className="li row wr">
                <div className="gr" style={{ minWidth: 160 }}>
                  <b>
                    {p.method} · {p.trxId}
                  </b>
                  <div className="mu sm">
                    {p.userName ?? p.userId} · ****{p.senderLast4} · ৳{p.amountBdt} · {T(`${p.durationDays} দিন`, `${p.durationDays} days`)}
                  </div>
                </div>
                {p.status === 'pending' ? (
                  <div className="row">
                    <button type="button" className="b1" onClick={() => void reviewPayment(p.id, 'approve')}>
                      Approve
                    </button>
                    <button type="button" className="b2" onClick={() => void reviewPayment(p.id, 'reject')}>
                      Reject
                    </button>
                  </div>
                ) : (
                  <span className={p.status === 'approved' ? 'tag g' : 'tag r'}>
                    {p.status === 'approved' ? T('অনুমোদিত', 'Approved') : T('বাতিল', 'Rejected')}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <RailwayCard
        onSynced={() => {
          setChanges((n) => n + 1);
          void refresh();
        }}
      />

      <section className="card">
        <div className="ph">
          <h2>{T('রেলওয়ে নোটিশ', 'Railway notices')}</h2>
          <p className="mu sm">
            {T('যাত্রীদের official নোটিশ এখানে নিজে আসে, tender বা সভার নোটিশ বাদ যায়।', 'Official passenger notices arrive by themselves. Tenders and meetings are left out.')}
          </p>
        </div>
        {notices.length > 0 && (
          <div>
            {notices.map((n) => (
              <div key={n.id} className="li">
                <div className="gr">
                  <b>{T(normalizeBengaliDigits(n.titleBn), normalizeBengaliDigits(n.titleEn))}</b>
                  <div className="mu sm note-t">{T(normalizeBengaliDigits(n.bodyBn), normalizeBengaliDigits(n.bodyEn))}</div>
                  <div className="mu sm">
                    {formatDate(n.createdAt.slice(0, 10))} · {severityNames[n.severity]} ·{' '}
                    {n.sourceUrl ? (
                      <a href={n.sourceUrl} target="_blank" rel="noopener noreferrer">
                        railway.gov.bd
                      </a>
                    ) : (
                      T('নিজের লেখা', 'Written here')
                    )}
                  </div>
                </div>
                <button type="button" className="b2" onClick={() => void toggleNotice(n.id, !n.active)}>
                  {n.active ? T('লুকান', 'Hide') : T('চালু করুন', 'Show')}
                </button>
              </div>
            ))}
          </div>
        )}
        <details className="fold">
          <summary>{T('নিজে নোটিশ লিখুন', 'Write a notice yourself')}</summary>
          <form className="net" onSubmit={publishNotice}>
            <Inp label="শিরোনাম (বাংলা)" required value={notice.titleBn} onChange={(titleBn) => setNotice({ ...notice, titleBn })} />
            <Inp label="Title (English)" value={notice.titleEn} onChange={(titleEn) => setNotice({ ...notice, titleEn })} />
            <div className="g2">
              <Area label="বিস্তারিত (বাংলা)" required value={notice.bodyBn} onChange={(bodyBn) => setNotice({ ...notice, bodyBn })} />
              <Area label="Details (English)" value={notice.bodyEn} onChange={(bodyEn) => setNotice({ ...notice, bodyEn })} />
            </div>
            <Seg
              label={T('গুরুত্ব', 'Importance')}
              value={severity}
              options={[
                ['info', severityNames.info],
                ['warning', severityNames.warning],
                ['critical', severityNames.critical],
              ]}
              onChange={setSeverity}
            />
            <button type="submit" className="b1">
              {T('প্রকাশ করুন', 'Publish')}
            </button>
          </form>
        </details>
      </section>
    </>
  );
}
