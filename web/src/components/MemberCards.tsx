import { useState, type FormEvent } from 'react';
import type { MemberDetails } from '../../../shared/account';
import type { PlanTier, UserRole, UserStatus } from '../../../shared/types';
import { api } from '../lib/api';
import { errorText, formatDate, planName, roleName } from '../lib/format';
import { useUi } from '../lib/ui';
import { Avatar } from './Avatar';
import { Inp, Seg, Sel } from './fields';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { CopyButton } from './SecurityCard';
import { SetRow } from './SetRow';

export interface MemberPatch {
  name?: string;
  status?: UserStatus;
  role?: UserRole;
  planTier?: PlanTier;
  planExpiresAt?: string | null;
  maxActiveWatches?: number;
}

const PRO_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
type Filter = 'all' | 'pending' | UserRole;

interface Props {
  members: MemberDetails[];
  myId: string;
  onUpdate: (member: MemberDetails, patch: MemberPatch) => Promise<boolean>;
  /** After a password reset or a security change. */
  onChanged: () => void;
}

export function MemberCards({ members, myId, onUpdate, onChanged }: Props) {
  const { T, go } = useUi();
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<{ kind: 'edit' | 'password' | 'security'; id: string } | null>(null);
  const close = () => setOpen(null);
  const chosen = members.find((m) => m.id === open?.id);

  const matches = (m: MemberDetails, f: Filter) => f === 'all' || (f === 'pending' ? m.status === 'pending' : m.role === f);
  const filters: Array<[Filter, string]> = [
    ['all', T('সবাই', 'All')],
    ['pending', T('অপেক্ষায়', 'Pending')],
    ['admin', roleName('admin', T)],
    ['family', roleName('family', T)],
    ['user', roleName('user', T)],
  ];
  // People who are waiting come first
  const shown = members.filter((m) => matches(m, filter)).sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
  const statusTag: Record<UserStatus, [string, string]> = {
    approved: ['tag g', T('চালু', 'Active')],
    pending: ['tag a', T('অপেক্ষায়', 'Pending')],
    suspended: ['tag r', T('স্থগিত', 'Suspended')],
    rejected: ['tag r', T('বাতিল', 'Rejected')],
  };

  return (
    <>
      <div className="jump" role="group" aria-label={T('সদস্য বাছুন', 'Filter members')}>
        {filters
          .map(([f, label]) => [f, label, members.filter((m) => matches(m, f)).length] as const)
          .filter(([f, , count]) => f === 'all' || count > 0)
          .map(([f, label, count]) => (
            <button key={f} type="button" className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {label} <span className="cnt">{count}</span>
            </button>
          ))}
      </div>

      <div className="mems">
        {shown.map((m) => (
          <article key={m.id} className={m.status === 'suspended' || m.status === 'rejected' ? 'card mem off' : 'card mem'}>
            <div className="row">
              <Avatar name={m.name} photo={m.photo} size={46} />
              <div className="gr">
                <h3 className="cut">{m.name}</h3>
                <div className="mu sm cut" title={m.email}>
                  {m.email}
                </div>
              </div>
              <span className="tag b">{roleName(m.role, T)}</span>
            </div>
            <div className="mem-tags">
              <span className={statusTag[m.status][0]}>{statusTag[m.status][1]}</span>
              {m.twoFactor && (
                <span className="tag g">
                  <Icon name="lock" size={14} /> 2FA
                </span>
              )}
              {m.pushDevices > 0 && (
                <span className="tag b" title={T('Notification চালু থাকা device', 'Devices with notifications on')}>
                  <Icon name="phone" size={14} /> {m.pushDevices}
                </span>
              )}
              {m.telegramChatId && (
                <span className="tag b">
                  <Icon name="send" size={14} /> Telegram
                </span>
              )}
              {m.id === myId && <span className="tag">{T('আপনি', 'You')}</span>}
            </div>
            <div className="mem-i sm">
              <div>
                <span className="mu">{T('প্ল্যান', 'Plan')}</span> <b>{planName(m.planTier)}</b>
                {m.planExpiresAt && ` · ${T('মেয়াদ', 'until')} ${formatDate(m.planExpiresAt.slice(0, 10))}`}
              </div>
              <div>
                <span className="mu">{T('এলার্ট', 'Alerts')}</span> <b>{m.maxActiveWatches}</b>
                {m.phone && ` · ${m.phone}`}
              </div>
              <div className="mu">
                {T('যোগ দিয়েছেন', 'Joined')} {formatDate(m.createdAt.slice(0, 10))}
              </div>
            </div>
            <div className="mem-b">
              {m.id === myId ? (
                <button type="button" className="b2 wide" onClick={() => go('settings')}>
                  <Icon name="settings" /> {T('নিজের সেটিংস', 'My settings')}
                </button>
              ) : m.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    className="b1"
                    onClick={() => void onUpdate(m, { status: 'approved', role: 'family', planTier: 'family_free', planExpiresAt: null })}
                  >
                    Family Free
                  </button>
                  <button
                    type="button"
                    className="b2"
                    onClick={() =>
                      void onUpdate(m, { status: 'approved', role: 'user', planTier: 'pro', planExpiresAt: new Date(Date.now() + PRO_DAYS_MS).toISOString() })
                    }
                  >
                    {T('Pro 30 দিন', 'Pro 30 days')}
                  </button>
                  <button type="button" className="b2 rdx wide" onClick={() => void onUpdate(m, { status: 'rejected' })}>
                    {T('বাতিল করুন', 'Reject')}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="b1" onClick={() => setOpen({ kind: 'edit', id: m.id })}>
                    <Icon name="edit" /> {T('বদলান', 'Edit')}
                  </button>
                  <button type="button" className="b2" onClick={() => setOpen({ kind: 'security', id: m.id })}>
                    <Icon name="shield" /> Security
                  </button>
                  <button type="button" className="b2 wide" onClick={() => setOpen({ kind: 'password', id: m.id })}>
                    <Icon name="key" /> Password reset
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      {chosen && open?.kind === 'edit' && <EditModal member={chosen} onClose={close} onUpdate={onUpdate} />}
      {chosen && open?.kind === 'password' && <ResetModal member={chosen} onClose={close} onChanged={onChanged} />}
      {chosen && open?.kind === 'security' && <MemberSecurityModal member={chosen} onClose={close} onChanged={onChanged} />}
    </>
  );
}

function EditModal({ member, onClose, onUpdate }: { member: MemberDetails; onClose: () => void; onUpdate: Props['onUpdate'] }) {
  const { T } = useUi();
  const [name, setName] = useState(member.name);
  const [role, setRole] = useState(member.role);
  const [active, setActive] = useState(member.status === 'approved');
  const [plan, setPlan] = useState(member.planTier);
  const [until, setUntil] = useState(member.planExpiresAt?.slice(0, 10) ?? '');
  const [alerts, setAlerts] = useState(String(member.maxActiveWatches));
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const sameDay = until === (member.planExpiresAt?.slice(0, 10) ?? '');
    setBusy(true);
    const ok = await onUpdate(member, {
      name: name.trim(),
      role,
      status: active ? 'approved' : member.status === 'approved' ? 'suspended' : member.status,
      planTier: plan,
      // The end of that day in Bangladesh
      planExpiresAt: sameDay ? member.planExpiresAt : until ? new Date(`${until}T23:59:59+06:00`).toISOString() : null,
      maxActiveWatches: Number(alerts),
    });
    setBusy(false);
    if (ok) onClose();
  }

  const roles: UserRole[] = member.role === 'admin' ? ['admin', 'family', 'user'] : ['family', 'user'];
  return (
    <Modal title={member.name} onClose={onClose}>
      <form className="net" onSubmit={save}>
        <Inp label={T('নাম', 'Name')} required minLength={2} maxLength={60} value={name} onChange={setName} />
        <Seg
          label={T('App ব্যবহার', 'Access')}
          value={active ? 'on' : 'off'}
          options={[
            ['on', T('চালু', 'On')],
            ['off', T('বন্ধ', 'Off')],
          ]}
          onChange={(v) => setActive(v === 'on')}
        />
        <Seg label="Role" value={role} options={roles.map((r) => [r, roleName(r, T)] as const)} onChange={setRole} />
        <div className="g2">
          <Sel
            label={T('প্ল্যান', 'Plan')}
            value={plan}
            options={(['family_free', 'pro', 'free'] as const).map((p) => ({ value: p, label: planName(p) }))}
            onChange={(v) => setPlan(v as PlanTier)}
          />
          <Inp label={T('এলার্টের সীমা', 'Alert limit')} type="number" required min={1} max={100} value={alerts} onChange={setAlerts} />
        </div>
        <Inp label={T('মেয়াদ (খালি মানে শেষ নেই)', 'Until (empty means no end)')} type="date" value={until} onChange={setUntil} />
        <button type="submit" className="b1" disabled={busy}>
          {T('সেভ করুন', 'Save')}
        </button>
      </form>
    </Modal>
  );
}

function ResetModal({ member, onClose, onChanged }: { member: MemberDetails; onClose: () => void; onChanged: () => void }) {
  const { T } = useUi();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    setError('');
    try {
      setPassword((await api.adminResetPassword(member.id)).password);
      onChanged();
    } catch (err) {
      setError(errorText(err, T));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Password reset · ${member.name}`} onClose={onClose}>
      {error && <p className="err">{error}</p>}
      {password ? (
        <>
          <p className="sm">
            {T(
              'নতুন password একবারই দেখানো হচ্ছে। সদস্যকে দিন, আর বলুন login করে Settings থেকে বদলে নিতে।',
              'The new password is shown once. Give it to the member and ask them to change it in Settings after signing in.',
            )}
          </p>
          <ul className="codes one">
            <li>{password}</li>
          </ul>
          <CopyButton
            onCopy={() =>
              navigator.clipboard.writeText(password).then(
                () => true,
                () => false,
              )
            }
          />
        </>
      ) : (
        <>
          <p className="sm">
            {T(
              'App নিজে একটি নতুন password বানাবে। পুরোনোটি আর চলবে না, আর সদস্য সব device থেকে logout হবেন।',
              'The app makes a new password. The old one stops working and the member is signed out everywhere.',
            )}
          </p>
          <button type="button" className="b1" disabled={busy} onClick={() => void reset()}>
            <Icon name="key" /> {T('নতুন password বানান', 'Make a new password')}
          </button>
        </>
      )}
    </Modal>
  );
}

function MemberSecurityModal({ member, onClose, onChanged }: { member: MemberDetails; onClose: () => void; onChanged: () => void }) {
  const { T, say } = useUi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function act(action: 'two_factor_off' | 'sign_out', done: string) {
    setBusy(true);
    setError('');
    try {
      await api.adminSecurity(member.id, action);
      onChanged();
      onClose();
      say(done);
    } catch (err) {
      setError(errorText(err, T));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Security · ${member.name}`} onClose={onClose}>
      {error && <p className="err">{error}</p>}
      <div>
        <SetRow
          title="2-step verification (2FA)"
          hint={member.twoFactor ? T('ফোন হারালে এখান থেকে বন্ধ করুন', 'Turn it off here if the phone is lost') : T('চালু নেই। সদস্য নিজে চালু করতে পারেন।', 'Not on. The member can turn it on.')}
        >
          <button type="button" className="b2 rdx" disabled={busy || !member.twoFactor} onClick={() => void act('two_factor_off', T('2FA বন্ধ হয়েছে।', '2FA is off.'))}>
            {T('বন্ধ করুন', 'Turn off')}
          </button>
        </SetRow>
        <SetRow title={T('সব device', 'All devices')} hint={T('আবার login করতে হবে', 'They have to sign in again')}>
          <button type="button" className="b2 rdx" disabled={busy} onClick={() => void act('sign_out', T('সব device থেকে logout হয়েছে।', 'Signed out on every device.'))}>
            {T('লগআউট করুন', 'Sign out')}
          </button>
        </SetRow>
      </div>
    </Modal>
  );
}
