import { useEffect, useState, type FormEvent } from 'react';
import type { PlanTier, PublicUser, RouteNotice, UserRole, UserStatus } from '../../../shared/types';
import type { Lang } from '../i18n';
import { api } from '../lib/api';

export function AdminPage({ lang, currentUser }: { lang: Lang; currentUser: PublicUser }) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [notices, setNotices] = useState<RouteNotice[]>([]);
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
      const [uRes, nRes] = await Promise.all([api.adminListUsers(), api.adminListNotices()]);
      setUsers(uRes.users);
      setNotices(nRes.notices);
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
      setFeedback('✅ User updated successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleAddNotice(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.adminCreateNotice({ titleBn, titleEn: titleEn || titleBn, bodyBn, bodyEn: bodyEn || bodyBn, severity });
      setNotices((prev) => [res.notice, ...prev]);
      setTitleBn('');
      setTitleEn('');
      setBodyBn('');
      setBodyEn('');
      setFeedback('✅ Route notice published.');
    } catch {
      setFeedback('Failed to publish notice.');
    }
  }

  async function handleToggleNotice(id: string, active: boolean) {
    await api.adminToggleNotice(id, active);
    setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, active } : n)));
  }

  const pendingUsers = users.filter((u) => u.status === 'pending');

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              🛡️ {lang === 'bn' ? 'সুপার অ্যাডমিন প্যানেল — ইউজার অনুমোদন ও প্ল্যান' : 'Super Admin — User Approval & Subscription Control'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'নতুন রেজিস্ট্রেশন অনুমোদন করুন, ফ্যামিলি ফ্রি বা পেইড প্রো মেয়াদ সেট করুন, এবং রেলওয়ে নোটিশ প্রকাশ করুন।'
                : 'Approve pending registrations, assign Family Free or Paid Pro tiers with expiry dates, and manage BR route notices.'}
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={refreshAll}>
            🔄 Refresh
          </button>
        </div>

        <div className="grid-3" style={{ marginBottom: '16px' }}>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'মোট ইউজার' : 'Total Users'}</div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>{users.length}</div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approval'}</div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warning)' }}>
              {pendingUsers.length}
            </div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'সক্রিয় নোটিশ' : 'Active Notices'}</div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
              {notices.filter((n) => n.active).length}
            </div>
          </div>
        </div>

        {feedback && (
          <div className="notice-banner notice-info" style={{ marginBottom: '12px' }}>
            <span>ℹ️</span>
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
                          {u.status}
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
                                  ✅ Approve (Family Free)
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
                                  💎 Approve Pro (30d)
                                </button>
                              </>
                            )}
                            {u.status === 'approved' && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => updateUser(u.id, { status: 'suspended' })}
                              >
                                ⛔ Suspend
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

      {/* BR Route Notices Manager */}
      <section className="card">
        <h2 className="section-title" style={{ marginBottom: '12px' }}>
          📢 {lang === 'bn' ? 'রেলওয়ে নোটিশ ব্যানার প্রকাশ করুন' : 'Publish Bangladesh Railway Notice Banner'}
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
