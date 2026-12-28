import type { BillingConfig, PaymentMethod, PaymentRequest, PublicUser } from '../../../shared/types';
import { logActivity } from '../activity';
import { json } from '../auth';
import type { Env } from '../env';

const PRO_PLANS: BillingConfig['plans'] = [
  { durationDays: 30, amountBdt: 99, labelBn: '1 মাস প্রো (৳99)', labelEn: '1 Month Pro (৳99)' },
  { durationDays: 90, amountBdt: 249, labelBn: '3 মাস প্রো (৳249)', labelEn: '3 Months Pro (৳249)' },
  { durationDays: 365, amountBdt: 799, labelBn: '1 বছর প্রো (৳799)', labelEn: '1 Year Pro (৳799)' },
];

export function getBillingConfig(env: Env): BillingConfig {
  return {
    billingEnabled: env.BILLING_ENABLED === 'true',
    bkashNumber: env.BILLING_BKASH_NUMBER?.trim() || null,
    nagadNumber: env.BILLING_NAGAD_NUMBER?.trim() || null,
    rocketNumber: env.BILLING_ROCKET_NUMBER?.trim() || null,
    plans: PRO_PLANS,
  };
}

interface DbPaymentRow {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  plan_tier: 'pro';
  duration_days: 30 | 90 | 365;
  amount_bdt: number;
  method: PaymentMethod;
  sender_last4: string;
  trx_id: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  note: string;
  created_at: string;
}

function mapPayment(r: DbPaymentRow): PaymentRequest {
  return {
    id: r.id,
    userId: r.user_id,
    userName: r.user_name,
    userEmail: r.user_email,
    planTier: r.plan_tier,
    durationDays: r.duration_days,
    amountBdt: r.amount_bdt,
    method: r.method,
    senderLast4: r.sender_last4,
    trxId: r.trx_id,
    status: r.status,
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    note: r.note,
    createdAt: r.created_at,
  };
}

export function handleGetBillingConfig(env: Env): Response {
  return json({ config: getBillingConfig(env) });
}

export async function handleListMyPayments(user: PublicUser, env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT * FROM payment_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
  )
    .bind(user.id)
    .all();

  return json({
    payments: (results as unknown as DbPaymentRow[]).map(mapPayment),
  });
}

export async function handleSubmitPayment(user: PublicUser, request: Request, env: Env): Promise<Response> {
  const cfg = getBillingConfig(env);
  if (!cfg.billingEnabled && user.role !== 'admin') {
    return json({ error: 'BILLING_DISABLED', message: 'Paid subscriptions are not currently open.' }, 403);
  }

  let body: {
    durationDays?: number;
    method?: PaymentMethod;
    senderLast4?: string;
    trxId?: string;
    note?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const plan = PRO_PLANS.find((p) => p.durationDays === Number(body.durationDays));
  const method = body.method;
  const senderLast4 = (body.senderLast4 ?? '').trim();
  const trxId = (body.trxId ?? '').trim().toUpperCase();
  const note = (body.note ?? '').trim().slice(0, 200);

  if (
    !plan ||
    (method !== 'bkash' && method !== 'nagad' && method !== 'rocket') ||
    !/^\d{4}$/.test(senderLast4) ||
    !/^[A-Z0-9]{6,20}$/.test(trxId)
  ) {
    return json(
      {
        error: 'VALIDATION_ERROR',
        message: 'Valid plan (30/90/365d), method (bkash/nagad/rocket), 4-digit sender last4, and 6-20 char TrxID required.',
      },
      422,
    );
  }

  const dup = await env.DB.prepare('SELECT id FROM payment_requests WHERE trx_id = ? LIMIT 1').bind(trxId).first();
  if (dup) {
    return json({ error: 'DUPLICATE_TRX_ID', message: 'This TrxID has already been submitted.' }, 409);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO payment_requests (id, user_id, plan_tier, duration_days, amount_bdt, method, sender_last4, trx_id, status, note, created_at)
     VALUES (?, ?, 'pro', ?, ?, ?, ?, ?, 'pending', ?, ?)`,
  )
    .bind(id, user.id, plan.durationDays, plan.amountBdt, method, senderLast4, trxId, note, createdAt)
    .run();

  return json(
    {
      payment: {
        id,
        userId: user.id,
        planTier: 'pro',
        durationDays: plan.durationDays,
        amountBdt: plan.amountBdt,
        method,
        senderLast4,
        trxId,
        status: 'pending',
        reviewedBy: null,
        reviewedAt: null,
        note,
        createdAt,
      } satisfies PaymentRequest,
    },
    201,
  );
}

export async function handleAdminListPayments(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT p.*, u.name AS user_name, u.email AS user_email
     FROM payment_requests p
     JOIN users u ON u.id = p.user_id
     ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.created_at DESC
     LIMIT 100`,
  ).all();

  return json({
    payments: (results as unknown as DbPaymentRow[]).map(mapPayment),
  });
}

export async function handleAdminReviewPayment(
  paymentId: string,
  adminUser: PublicUser,
  request: Request,
  env: Env,
): Promise<Response> {
  let body: { action?: 'approve' | 'reject'; note?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  if (body.action !== 'approve' && body.action !== 'reject') {
    return json({ error: 'VALIDATION_ERROR', message: 'action must be approve or reject.' }, 422);
  }

  const payment = await env.DB.prepare('SELECT * FROM payment_requests WHERE id = ? LIMIT 1')
    .bind(paymentId)
    .first<DbPaymentRow>();
  if (!payment) return json({ error: 'NOT_FOUND' }, 404);
  if (payment.status !== 'pending') {
    return json({ error: 'ALREADY_REVIEWED', message: `Payment is already ${payment.status}.` }, 409);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const note = (body.note ?? payment.note ?? '').trim().slice(0, 200);

  if (body.action === 'reject') {
    await env.DB.prepare(
      `UPDATE payment_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, note = ? WHERE id = ?`,
    )
      .bind(adminUser.id, nowIso, note, paymentId)
      .run();
    await logActivity(env, adminUser, 'payment_reviewed', payment.trx_id, 'rejected');
    return json({ ok: true, status: 'rejected' });
  }

  // Approve: extend from max(now, existing plan_expires_at) + duration_days atomically via D1 batch
  const targetUser = await env.DB.prepare('SELECT plan_expires_at FROM users WHERE id = ? LIMIT 1')
    .bind(payment.user_id)
    .first<{ plan_expires_at: string | null }>();

  const existingExpMs = targetUser?.plan_expires_at ? Date.parse(targetUser.plan_expires_at) : 0;
  const baseMs = Math.max(now.getTime(), Number.isNaN(existingExpMs) ? 0 : existingExpMs);
  const newExpiresAt = new Date(baseMs + payment.duration_days * 86400 * 1000).toISOString();

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE payment_requests SET status = 'approved', reviewed_by = ?, reviewed_at = ?, note = ? WHERE id = ?`,
    ).bind(adminUser.id, nowIso, note, paymentId),
    env.DB.prepare(
      `UPDATE users
       SET status = 'approved', plan_tier = 'pro', plan_expires_at = ?, max_active_watches = 25, updated_at = ?
       WHERE id = ?`,
    ).bind(newExpiresAt, nowIso, payment.user_id),
  ]);

  await logActivity(env, adminUser, 'payment_reviewed', payment.trx_id, 'approved');
  return json({ ok: true, status: 'approved', planExpiresAt: newExpiresAt });
}
