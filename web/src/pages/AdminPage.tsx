import { useEffect, useState, type FormEvent } from 'react';
import type { PaymentRequest, PlanTier, PublicUser, RouteNotice, UserRole, UserStatus } from '../../../shared/types';
import { Icon } from '../components/Icon';
import type { Lang } from '../i18n';
import { api } from '../lib/api';

const USER_STATUS_BN: Record<UserStatus, string> = {
  pending: 'অপেক্ষায়',
  approved: 'অনুমোদিত',
  suspended: 'স্থগিত',
  rejected: 'বাতিল',
};

export function AdminPage({ lang, currentUser }: { lang: Lang; currentUser: PublicUser }) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [notices, setNotices] = useState<RouteNotice[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Notice form
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [bodyBn, setBodyBn] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [severity, setSeverity] = useState<'info' | 'warning' | 'critical'>('warning');

  async function refreshAll() {
    setLoading(true);
    try {
      const [uRes, nRes, pRes] = await Promise.all([
        api.adminListUsers(),
        api.adminListNotices(),
        api.adminListPayments().catch(() => ({ payments: [] })),
      ]);
      setUsers(uRes.users);
      setNotices(nRes.notices);
      setPayments(pRes.payments);
    } catch {
      setFeedback('Could not load admin data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

  async function updateUser(
    userId: string,
    patch: { status?: UserStatus; role?: UserRole; planTier?: PlanTier; planExpiresAt?: string | null },
  ) {
    setFeedback(null);
    try {
      const res = await api.adminUpdateUser(userId, patch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
      setFeedback('User updated successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleReviewPayment(paymentId: string, action: 'approve' | 'reject') {
    setFeedback(null);
    try {
      const res = await api.adminReviewPayment(paymentId, action);
      setFeedback(
        action === 'approve'
          ? `Payment approved — Pro upgraded until ${res.planExpiresAt?.slice(0, 10) ?? 'active'}.`
          : 'Payment request rejected.',
      );
      await refreshAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Payment review failed.');
    }
  }

  async function handleAddNotice(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.adminCreateNotice({
        titleBn,
        titleEn: titleEn || titleBn,
        bodyBn,
        bodyEn: bodyEn || bodyBn,
        severity,
      });
      setNotices((prev) => [res.notice, ...prev]);
      setTitleBn('');
      setTitleEn('');
      setBodyBn('');
      setBodyEn('');
      setFeedback('Route notice published.');
    } catch {
      setFeedback('Failed to publish notice.');
    }
  }

  async function handleToggleNotice(id: string, active: boolean) {
    await api.adminToggleNotice(id, active);
    setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, active } : n)));
  }

  const pendingUsers = users.filter((u) => u.status === 'pending');
  const pendingPayments = payments.filter((p) => p.status === 'pending');

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              {lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'নতুন রেজিস্ট্রেশন অনুমোদন করুন, bKash/Nagad পেমেন্ট ভেরিফাই করে Pro চালু করুন এবং রেলওয়ে নোটিশ প্রকাশ করুন।'
                : 'Approve pending registrations, verify bKash/Nagad/Rocket TrxIDs for Pro upgrades, and publish BR route notices.'}
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={refreshAll}>
            <Icon name="refresh" size={16} /> Refresh
          </button>
        </div>

        <div className="stats">
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'মোট ইউজার' : 'Total Users'}</div>
            <div className="stat-value">{users.length}</div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'অনুমোদনের অপেক্ষায় ইউজার' : 'Pending Approvals'}</div>
            <div className="stat-value">
              {pendingUsers.length}
            </div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'পেন্ডিং পেমেন্ট (TrxID)' : 'Pending Payments'}</div>
            <div className="stat-value">
              {pendingPayments.length}
            </div>
          </div>
        </div>

        {feedback && (
          <div className="notice-banner notice-info" style={{ marginBottom: '12px' }}>
            <Icon name="info" />
            <span>{feedback}</span>
          </div>
        )}

        {loading ? (
          <p className="muted">Loading...</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Registered users table" className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{lang === 'bn' ? 'ইউজার' : 'User'}</th>
                  <th>{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th>{lang === 'bn' ? 'রোল ও প্ল্যান' : 'Role / Plan'}</th>
                  <th>{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const plus30DaysIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
                  return (
                    <tr key={u.id}>
                      <th>
                        <div>{u.name}</div>
                        <div className="muted mono" style={{ fontWeight: 400 }}>{u.email}</div>
                      </th>
                      <td>
                        <span
                          className={`badge ${
                            u.status === 'approved'
                              ? 'badge-brand'
                              : u.status === 'pending'
                                ? 'badge-warning'
                                : 'badge-danger'
                          }`}
                        >
                          {lang === 'bn' ? USER_STATUS_BN[u.status] : u.status}
                        </span>
                      </td>
                      <td>
                        <div className="mono">{u.role} · {u.planTier}</div>
                        <div className="muted">
                          {u.planExpiresAt ? `Exp: ${u.planExpiresAt.slice(0, 10)}` : 'No expiry'}
                        </div>
                      </td>
                      <td>
                        {isSelf ? (
                          <span className="muted">Super Admin (You)</span>
                        ) : (
                          <div className="row-actions">
                            {u.status !== 'approved' && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() =>
                                    updateUser(u.id, {
                                      status: 'approved',
                                      role: 'family',
                                      planTier: 'family_free',
                                      planExpiresAt: null,
                                    })
                                  }
                                >
                                  <Icon name="check" size={16} /> Approve (Family Free)
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() =>
                                    updateUser(u.id, {
                                      status: 'approved',
                                      role: 'user',
                                      planTier: 'pro',
                                      planExpiresAt: plus30DaysIso,
                                    })
                                  }
                                >
                                  <Icon name="check" size={16} /> Approve Pro (30d)
                                </button>
                              </>
                            )}
                            {u.status === 'approved' && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => updateUser(u.id, { status: 'suspended' })}
                              >
                                <Icon name="ban" size={16} /> Suspend
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Manual bKash / Nagad / Rocket Payment Verification Queue */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="section-title">
              {lang === 'bn' ? 'পেমেন্ট ভেরিফিকেশন কিউ (bKash / Nagad / Rocket)' : 'Subscription Payment Verification Queue'}
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'TrxID মিলিয়ে ১ ক্লিকে Approve করলে ইউজারের Pro প্ল্যান ও মেয়াদ অটোমেটিক আপডেট হবে।'
                : 'Verify TrxID & click Approve to atomically upgrade user to Pro and extend plan expiry.'}
            </p>
          </div>
          <span className="badge badge-info">{payments.length} Total</span>
        </div>

        {payments.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            {lang === 'bn' ? 'কোনো পেমেন্ট রিকোয়েস্ট এখনো জমা পড়েনি।' : 'No payment requests submitted yet.'}
          </p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Payment requests table" className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{lang === 'bn' ? 'ইউজার' : 'User'}</th>
                  <th>{lang === 'bn' ? 'মাধ্যম ও TrxID' : 'Method & TrxID'}</th>
                  <th>{lang === 'bn' ? 'প্ল্যান ও টাকা' : 'Plan & Amount'}</th>
                  <th>{lang === 'bn' ? 'স্ট্যাটাস / অ্যাকশন' : 'Status / Action'}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <th>
                      <div>{p.userName ?? p.userId}</div>
                      <div className="muted mono" style={{ fontWeight: 400 }}>{p.userEmail ?? ''}</div>
                    </th>
                    <td className="mono">
                      <div>
                        <strong>{p.method.toUpperCase()}</strong> · ****{p.senderLast4}
                      </div>
                      <div>TrxID: {p.trxId}</div>
                    </td>
                    <td className="mono">
                      ৳{p.amountBdt} · {p.durationDays}d Pro
                    </td>
                    <td>
                      {p.status === 'pending' ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleReviewPayment(p.id, 'approve')}
                          >
                            <Icon name="check" size={16} /> Approve Pro
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleReviewPayment(p.id, 'reject')}
                          >
                            <Icon name="x" size={16} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className={`badge ${p.status === 'approved' ? 'badge-brand' : 'badge-danger'}`}>
                          {p.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* BR Route Notices Manager */}
      <section className="card">
        <h2 className="section-title" style={{ marginBottom: '12px' }}>
          {lang === 'bn' ? 'রেলওয়ে নোটিশ ব্যানার প্রকাশ করুন' : 'Publish Bangladesh Railway Notice Banner'}
        </h2>
        <form onSubmit={handleAddNotice} className="grid-2" style={{ marginBottom: '16px' }}>
          <div className="field">
            <label htmlFor="nt-tbn">শিরোনাম (বাংলা)</label>
            <input id="nt-tbn" className="input" required value={titleBn} onChange={(e) => setTitleBn(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="nt-ten">Title (English)</label>
            <input id="nt-ten" className="input" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="nt-bbn">বিস্তারিত (বাংলা)</label>
            <textarea id="nt-bbn" className="textarea" rows={2} required value={bodyBn} onChange={(e) => setBodyBn(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="nt-ben">Details (English)</label>
            <textarea id="nt-ben" className="textarea" rows={2} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="nt-sev">Severity</label>
            <select id="nt-sev" className="select" value={severity} onChange={(e) => setSeverity(e.target.value as 'info' | 'warning' | 'critical')}>
              <option value="warning">Warning (Amber)</option>
              <option value="critical">Critical (Red — Suspension)</option>
              <option value="info">Info (Blue)</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              + Publish Notice
            </button>
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {notices.map((n) => (
            <div key={n.id} className="card-subtle row-actions" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>{n.titleBn}</strong>
                <div className="muted">{n.bodyBn}</div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${n.active ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => handleToggleNotice(n.id, !n.active)}
              >
                {n.active ? 'Hide' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
