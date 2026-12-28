import { calculateBookingWindow } from '../../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { ANY_COACH, buildDefaultGroupSlots, isValidTrainRoute, MAX_GROUP_SEATS, MAX_TICKETS_PER_ID } from '../../../shared/planner';
import type { PublicUser, SeatClassCode } from '../../../shared/types';
import { json } from '../auth';
import type { Env } from '../env';
import { broadcast } from '../notify';

/** A notice from railway.gov.bd leaves the home page by itself after this time. */
const OFFICIAL_NOTICE_SHOWN_MS = 30 * 24 * 60 * 60 * 1000;

export async function handleListNotices(env: Env, includeInactive = false): Promise<Response> {
  const { results } = await (includeInactive
    ? env.DB.prepare('SELECT * FROM route_notices ORDER BY created_at DESC LIMIT 30')
    : env.DB.prepare(
        'SELECT * FROM route_notices WHERE active = 1 AND (source_url IS NULL OR created_at > ?) ORDER BY created_at DESC LIMIT 15',
      ).bind(new Date(Date.now() - OFFICIAL_NOTICE_SHOWN_MS).toISOString())
  ).all();
  const notices = (
    results as Array<{
      id: string;
      title_bn: string;
      title_en: string;
      body_bn: string;
      body_en: string;
      severity: 'info' | 'warning' | 'critical';
      active: number;
      created_at: string;
      source_url: string | null;
    }>
  ).map((n) => ({
    id: n.id,
    titleBn: n.title_bn,
    titleEn: n.title_en,
    bodyBn: n.body_bn,
    bodyEn: n.body_en,
    severity: n.severity,
    active: Boolean(n.active),
    createdAt: n.created_at,
    sourceUrl: n.source_url,
  }));
  return json({ notices });
}

export async function handleListWatches(user: PublicUser, env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT * FROM trip_watches WHERE user_id = ? ORDER BY opens_at_iso ASC LIMIT 50',
  )
    .bind(user.id)
    .all();

  const watches = (
    results as Array<{
      id: string;
      user_id: string;
      train_number: string;
      from_station_id: string;
      to_station_id: string;
      journey_date: string;
      class_code: SeatClassCode;
      qty: number;
      notify_telegram: number;
      status: 'active' | 'notified' | 'booked' | 'expired';
      opens_at_iso: string;
      created_at: string;
    }>
  ).map((w) => ({
    id: w.id,
    userId: w.user_id,
    trainNumber: w.train_number,
    fromStationId: w.from_station_id,
    toStationId: w.to_station_id,
    journeyDate: w.journey_date,
    classCode: w.class_code,
    qty: w.qty,
    notifyTelegram: Boolean(w.notify_telegram),
    status: w.status,
    opensAtIso: w.opens_at_iso,
    createdAt: w.created_at,
  }));

  return json({ watches });
}

export async function handleCreateWatch(user: PublicUser, request: Request, env: Env): Promise<Response> {
  let body: {
    trainNumber?: string;
    fromStationId?: string;
    toStationId?: string;
    journeyDate?: string;
    classCode?: SeatClassCode;
    qty?: number;
    notifyTelegram?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const train = body.trainNumber ? TRAIN_BY_NUMBER[body.trainNumber] : undefined;
  const fromStation = body.fromStationId ? STATION_BY_ID[body.fromStationId] : undefined;
  const toStation = body.toStationId ? STATION_BY_ID[body.toStationId] : undefined;
  const journeyDate = (body.journeyDate ?? '').trim();
  const qty = Math.floor(body.qty ?? 1);
  const classCode = body.classCode ?? 'SNIGDHA';

  if (!train || !fromStation || !toStation || !/^\d{4}-\d{2}-\d{2}$/.test(journeyDate) || qty < 1 || qty > 4) {
    return json({ error: 'VALIDATION_ERROR', message: 'Invalid train, station, date, or seat qty (1-4).' }, 422);
  }

  if (!isValidTrainRoute(train, fromStation.id, toStation.id)) {
    return json({ error: 'INVALID_ROUTE', message: `Train ${train.number} does not run from ${fromStation.nameEn} to ${toStation.nameEn}.` }, 422);
  }

  const activeCountRow = await env.DB.prepare(
    "SELECT COUNT(*) as total FROM trip_watches WHERE user_id = ? AND status = 'active'",
  )
    .bind(user.id)
    .first<{ total: number }>();

  if ((activeCountRow?.total ?? 0) >= user.maxActiveWatches) {
    return json(
      { error: 'WATCH_QUOTA_REACHED', message: `Active watch limit (${user.maxActiveWatches}) reached for your plan.` },
      429,
    );
  }

  const win = calculateBookingWindow(journeyDate, train.zone);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO trip_watches (id, user_id, train_number, from_station_id, to_station_id, journey_date, class_code, qty, notify_telegram, status, opens_at_iso, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
  )
    .bind(
      id,
      user.id,
      train.number,
      fromStation.id,
      toStation.id,
      journeyDate,
      classCode,
      qty,
      body.notifyTelegram === false ? 0 : 1,
      win.opensAtIso,
      createdAt,
    )
    .run();

  return json(
    {
      watch: {
        id,
        userId: user.id,
        trainNumber: train.number,
        fromStationId: fromStation.id,
        toStationId: toStation.id,
        journeyDate,
        classCode,
        qty,
        notifyTelegram: body.notifyTelegram !== false,
        status: 'active',
        opensAtIso: win.opensAtIso,
        createdAt,
      },
    },
    201,
  );
}

export async function handleDeleteWatch(user: PublicUser, watchId: string, env: Env): Promise<Response> {
  const res = await env.DB.prepare('DELETE FROM trip_watches WHERE id = ? AND user_id = ?')
    .bind(watchId, user.id)
    .run();
  if (!res.meta.changes) return json({ error: 'NOT_FOUND' }, 404);
  return json({ ok: true });
}

export async function handleListGroupPlans(user: PublicUser, env: Env): Promise<Response> {
  const { results: planRows } = await env.DB.prepare(
    'SELECT * FROM group_plans WHERE owner_id = ? ORDER BY created_at DESC LIMIT 20',
  )
    .bind(user.id)
    .all();

  const plans = [];
  for (const p of planRows as Array<{
    id: string;
    owner_id: string;
    title: string;
    train_number: string;
    from_station_id: string;
    to_station_id: string;
    journey_date: string;
    class_code: SeatClassCode;
    total_seats: number;
    notes: string;
    created_at: string;
  }>) {
    const { results: slotRows } = await env.DB.prepare(
      'SELECT * FROM group_slots WHERE plan_id = ? ORDER BY slot_index ASC',
    )
      .bind(p.id)
      .all();

    plans.push({
      id: p.id,
      ownerId: p.owner_id,
      title: p.title,
      trainNumber: p.train_number,
      fromStationId: p.from_station_id,
      toStationId: p.to_station_id,
      journeyDate: p.journey_date,
      classCode: p.class_code,
      totalSeats: slotRows.reduce((sum, s) => sum + Number(s.seat_count), 0) || p.total_seats,
      notes: p.notes,
      createdAt: p.created_at,
      slots: (
        slotRows as Array<{
          id: string;
          plan_id: string;
          slot_index: number;
          assignee_name: string;
          seat_count: number;
          target_coach: string;
          status: 'ready' | 'searching' | 'booked';
          booked_coach: string | null;
          booked_seats: string | null;
          updated_at: string;
        }>
      ).map((s) => ({
        id: s.id,
        planId: s.plan_id,
        slotIndex: s.slot_index,
        assigneeName: s.assignee_name,
        seatCount: s.seat_count,
        targetCoach: s.target_coach,
        status: s.status,
        bookedCoach: s.booked_coach,
        bookedSeats: s.booked_seats,
        updatedAt: s.updated_at,
      })),
    });
  }

  return json({ plans });
}

/** Each ID buys 1 to 4 seats, and together they buy every seat. */
function sharesFit(ids: unknown, totalSeats: number): boolean {
  return (
    Array.isArray(ids) &&
    ids.every((id) => Number.isInteger(id?.seats) && id.seats >= 1 && id.seats <= MAX_TICKETS_PER_ID && (id.coach === undefined || (typeof id.coach === 'string' && id.coach.length <= 12))) &&
    ids.reduce((sum, id) => sum + id.seats, 0) === totalSeats
  );
}

export async function handleCreateGroupPlan(user: PublicUser, request: Request, env: Env): Promise<Response> {
  let body: {
    title?: string;
    trainNumber?: string;
    fromStationId?: string;
    toStationId?: string;
    journeyDate?: string;
    classCode?: SeatClassCode;
    totalSeats?: number;
    targetCoach?: string;
    assigneeNames?: string[];
    /** Seats and coach of each ID, when the app has shared them out itself. */
    ids?: Array<{ seats: number; coach?: string }>;
    notes?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const totalSeats = Math.max(1, Math.min(MAX_GROUP_SEATS, Math.floor(Number(body.totalSeats)) || 1));
  const train = body.trainNumber ? TRAIN_BY_NUMBER[body.trainNumber] : undefined;
  if (!train || !body.fromStationId || !body.toStationId || !body.journeyDate) {
    return json({ error: 'VALIDATION_ERROR', message: 'Train, route, and journey date are required.' }, 422);
  }

  if (!isValidTrainRoute(train, body.fromStationId, body.toStationId)) {
    return json({ error: 'INVALID_ROUTE', message: `Train ${train.number} does not run on this route.` }, 422);
  }

  if (body.ids && !sharesFit(body.ids, totalSeats)) {
    return json({ error: 'VALIDATION_ERROR', message: 'The IDs do not add up to the number of seats.' }, 422);
  }

  const planId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const title = (body.title ?? '').trim() || `Family ${totalSeats}-Seat Plan (${train.nameEn})`;
  const defaultCoach = body.targetCoach?.trim().toUpperCase() || ANY_COACH;
  const generatedSlots = body.ids
    ? body.ids.map((id, i) => ({ slotIndex: i + 1, assigneeName: `Family ID #${i + 1}`, seatCount: id.seats, targetCoach: id.coach?.trim().toUpperCase() || ANY_COACH }))
    : buildDefaultGroupSlots(totalSeats, defaultCoach);

  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO group_plans (id, owner_id, title, train_number, from_station_id, to_station_id, journey_date, class_code, total_seats, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      planId,
      user.id,
      title,
      train.number,
      body.fromStationId,
      body.toStationId,
      body.journeyDate,
      body.classCode ?? 'SNIGDHA',
      // The column only accepts 1–16. The real size is the sum of the slots, which is what is read back.
      Math.min(16, totalSeats),
      (body.notes ?? '').trim(),
      nowIso,
    ),
  ];

  const slotsOut = generatedSlots.map((slot, i) => {
    const slotId = crypto.randomUUID();
    const customName = body.assigneeNames?.[i]?.trim() || slot.assigneeName;
    statements.push(
      env.DB.prepare(
        `INSERT INTO group_slots (id, plan_id, slot_index, assignee_name, seat_count, target_coach, status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'ready', ?)`,
      ).bind(slotId, planId, slot.slotIndex, customName, slot.seatCount, slot.targetCoach, nowIso),
    );
    return {
      id: slotId,
      planId,
      slotIndex: slot.slotIndex,
      assigneeName: customName,
      seatCount: slot.seatCount,
      targetCoach: slot.targetCoach,
      status: 'ready' as const,
      bookedCoach: null,
      bookedSeats: null,
      updatedAt: nowIso,
    };
  });

  await env.DB.batch(statements);

  return json(
    {
      plan: {
        id: planId,
        ownerId: user.id,
        title,
        trainNumber: train.number,
        fromStationId: body.fromStationId,
        toStationId: body.toStationId,
        journeyDate: body.journeyDate,
        classCode: body.classCode ?? 'SNIGDHA',
        totalSeats,
        notes: (body.notes ?? '').trim(),
        createdAt: nowIso,
        slots: slotsOut,
      },
    },
    201,
  );
}

export async function handleDeleteGroupPlan(
  user: PublicUser,
  planId: string,
  env: Env,
): Promise<Response> {
  const res = await env.DB.prepare('DELETE FROM group_plans WHERE id = ? AND owner_id = ?')
    .bind(planId, user.id)
    .run();
  if (!res.meta.changes) return json({ error: 'NOT_FOUND' }, 404);
  return json({ ok: true });
}

export async function handleUpdateGroupSlot(
  user: PublicUser,
  planId: string,
  slotId: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const ownerRow = await env.DB.prepare('SELECT id FROM group_plans WHERE id = ? AND owner_id = ? LIMIT 1')
    .bind(planId, user.id)
    .first();
  if (!ownerRow) return json({ error: 'NOT_FOUND' }, 404);

  let body: {
    assigneeName?: string;
    targetCoach?: string;
    status?: 'ready' | 'searching' | 'booked';
    bookedCoach?: string | null;
    bookedSeats?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE group_slots
     SET assignee_name = COALESCE(?, assignee_name),
         target_coach = COALESCE(?, target_coach),
         status = COALESCE(?, status),
         booked_coach = CASE WHEN ? THEN ? ELSE booked_coach END,
         booked_seats = CASE WHEN ? THEN ? ELSE booked_seats END,
         updated_at = ?
     WHERE id = ? AND plan_id = ?`,
  )
    .bind(
      body.assigneeName?.trim() || null,
      body.targetCoach?.trim().toUpperCase() || null,
      body.status ?? null,
      // Only a change that names the booking may clear it
      body.bookedCoach === undefined ? 0 : 1,
      body.bookedCoach ?? null,
      body.bookedSeats === undefined ? 0 : 1,
      body.bookedSeats ?? null,
      nowIso,
      slotId,
      planId,
    )
    .run();

  return json({ ok: true, updatedAt: nowIso });
}

export async function handleListCheckins(env: Env, trainNumber?: string | null): Promise<Response> {
  const stmt = trainNumber
    ? env.DB.prepare('SELECT * FROM family_checkins WHERE train_number = ? ORDER BY created_at DESC LIMIT 20').bind(
        trainNumber,
      )
    : env.DB.prepare('SELECT * FROM family_checkins ORDER BY created_at DESC LIMIT 20');
  const { results } = await stmt.all();

  const checkins = (
    results as Array<{
      id: string;
      user_id: string;
      user_name: string;
      train_number: string;
      station_id: string;
      delay_minutes: number;
      note: string;
      created_at: string;
    }>
  ).map((c) => ({
    id: c.id,
    userId: c.user_id,
    userName: c.user_name,
    trainNumber: c.train_number,
    stationId: c.station_id,
    delayMinutes: c.delay_minutes,
    note: c.note,
    createdAt: c.created_at,
  }));

  return json({ checkins });
}

export async function handleCreateCheckin(
  user: PublicUser,
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  let body: { trainNumber?: string; stationId?: string; delayMinutes?: number; note?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  if (!body.trainNumber || !body.stationId || !TRAIN_BY_NUMBER[body.trainNumber] || !STATION_BY_ID[body.stationId]) {
    return json({ error: 'VALIDATION_ERROR', message: 'Valid train and station required.' }, 422);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const delayMinutes = Math.max(-30, Math.min(480, Math.floor(body.delayMinutes ?? 0)));
  const note = (body.note ?? '').trim().slice(0, 200);

  await env.DB.prepare(
    `INSERT INTO family_checkins (id, user_id, user_name, train_number, station_id, delay_minutes, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, user.id, user.name, body.trainNumber, body.stationId, delayMinutes, note, createdAt)
    .run();

  const train = TRAIN_BY_NUMBER[body.trainNumber];
  const delayText = delayMinutes > 0 ? `${delayMinutes} মিনিট দেরি` : 'সময়মতো';
  ctx.waitUntil(
    broadcast(
      env,
      'checkin',
      {
        title: `${user.name} এখন ${STATION_BY_ID[body.stationId].nameBn}`,
        body: `${train.nameBn} (${train.number}) · ${delayText}${note ? `\n${note}` : ''}`,
        path: '/?page=board',
        tag: `checkin-${user.id}`,
      },
      { exceptUserId: user.id, familyOnly: true },
    ),
  );

  return json(
    {
      checkin: {
        id,
        userId: user.id,
        userName: user.name,
        trainNumber: body.trainNumber,
        stationId: body.stationId,
        delayMinutes,
        note,
        createdAt,
      },
    },
    201,
  );
}

export async function handleLinkTelegram(user: PublicUser, request: Request, env: Env): Promise<Response> {
  let body: { telegramChatId?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const chatId = body.telegramChatId ? String(body.telegramChatId).trim() : null;
  if (chatId && !/^-?\d{5,20}$/.test(chatId)) {
    return json({ error: 'INVALID_CHAT_ID', message: 'Telegram Chat ID must be numeric.' }, 422);
  }

  await env.DB.prepare('UPDATE users SET telegram_chat_id = ?, updated_at = ? WHERE id = ?')
    .bind(chatId, new Date().toISOString(), user.id)
    .run();

  return json({ ok: true, telegramChatId: chatId });
}
