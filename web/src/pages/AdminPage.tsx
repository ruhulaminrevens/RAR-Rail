import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { normalizeBengaliDigits } from '../../../shared/nl-query';
import type { PaymentRequest, PlanTier, PublicUser, RouteNotice, UserRole, UserStatus } from '../../../shared/types';
import { Area, Inp, Seg } from '../components/fields';
import { Icon } from '../components/Icon';
import { api } from '../lib/api';
import { errorText, planName, roleName } from '../lib/format';
import { useUi } from '../lib/ui';

const PRO_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const EMPTY_NOTICE = { titleBn: '', titleEn: '', bodyBn: '', bodyEn: '' };

export function AdminPage({ currentUser }: { currentUser: PublicUser }) {
  const { T, say } = useUi();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [notices, setNotices] = useState<RouteNotice[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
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

  async function updateUser(
    user: PublicUser,
    patch: { status?: UserStatus; role?: UserRole; planTier?: PlanTier; planExpiresAt?: string | null },
  ) {
    try {
      const res = await api.adminUpdateUser(user.id, patch);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      say(
        patch.status === 'suspended'
          ? T(`${user.name}-এর access বন্ধ হয়েছে।`, `${user.name} no longer has access.`)
          : T(`${user.name} এখন app ব্যবহার করতে পারবেন।`, `${user.name} can now use the app.`),
      );
    } catch (err) {
      say(errorText(err, T));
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
      say(T('নোটিশ প্রকাশ হয়েছে, সদস্যদের কাছে বার্তাও যাচ্ছে।', 'Notice published. Members are being notified too.'));
    } catch (err) {
      say(errorText(err, T));
    }
  }

  async function toggleNotice(id: string, active: boolean) {
    try {
      await api.adminToggleNotice(id, active);
      setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, active } : n)));
    } catch (err) {
      say(errorText(err, T));
    }
  }

  const userStatus: Record<UserStatus, [string, string]> = {
    approved: ['tag g', T('অনুমোদিত', 'Approved')],
    pending: ['tag a', T('অপেক্ষায়', 'Pending')],
    suspended: ['tag r', T('স্থগিত', 'Suspended')],
    rejected: ['tag r', T('বাতিল', 'Rejected')],
  };
  const severityNames: Record<RouteNotice['severity'], string> = {
    info: T('তথ্য', 'Info'),
    warning: T('সতর্কতা', 'Warning'),
    critical: T('জরুরি', 'Urgent'),
  };
  // People who are waiting come first
  const orderedUsers = [...users].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));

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

      <section className="card">
        <h2>User</h2>
        <div>
          {orderedUsers.map((u) => (
            <div key={u.id} className="li row wr">
              <span className="mark">{u.name.trim().charAt(0).toUpperCase()}</span>
              <div className="gr" style={{ minWidth: 170 }}>
                <b>{u.name}</b>
                <div className="mu sm" style={{ overflowWrap: 'anywhere' }}>
                  {u.email}
                  {u.phone ? ` · ${u.phone}` : ''}
                  <br />
                  {roleName(u.role, T)} · {planName(u.planTier)}
                  {u.planExpiresAt ? T(` · মেয়াদ ${u.planExpiresAt.slice(0, 10)}`, ` · until ${u.planExpiresAt.slice(0, 10)}`) : ''}
                </div>
              </div>
              <span className={userStatus[u.status][0]}>{userStatus[u.status][1]}</span>
              {u.id === currentUser.id ? (
                <span className="mu sm">{T('আপনি', 'You')}</span>
              ) : u.status === 'approved' ? (
                <button type="button" className="b3 rdx" onClick={() => void updateUser(u, { status: 'suspended' })}>
                  <Icon name="ban" /> {T('স্থগিত করুন', 'Suspend')}
                </button>
              ) : (
                <div className="row wr">
                  <button
                    type="button"
                    className="b1"
                    onClick={() =>
                      void updateUser(u, { status: 'approved', role: 'family', planTier: 'family_free', planExpiresAt: null })
                    }
                  >
                    {T('Family Free দিন', 'Give Family Free')}
                  </button>
                  <button
                    type="button"
                    className="b2"
                    onClick={() =>
                      void updateUser(u, {
                        status: 'approved',
                        role: 'user',
                        planTier: 'pro',
                        planExpiresAt: new Date(Date.now() + PRO_DAYS_MS).toISOString(),
                      })
                    }
                  >
                    {T('Pro 30 দিন', 'Pro 30 days')}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="cols ch">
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

        <section className="card">
          <h2>{T('রেলওয়ে নোটিশ', 'Railway notices')}</h2>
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
          {notices.length > 0 && (
            <div>
              {notices.map((n) => (
                <div key={n.id} className="li">
                  <div className="gr">
                    <b>{T(normalizeBengaliDigits(n.titleBn), n.titleEn)}</b>
                    <div className="mu sm">
                      {severityNames[n.severity]} · {T(normalizeBengaliDigits(n.bodyBn), n.bodyEn)}
                    </div>
                  </div>
                  <button type="button" className="b2" onClick={() => void toggleNotice(n.id, !n.active)}>
                    {n.active ? T('লুকান', 'Hide') : T('চালু করুন', 'Show')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
