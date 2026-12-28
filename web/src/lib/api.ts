import type { AccountInfo, ActivityEntry, MemberDetails, RailwaySyncStatus } from '../../../shared/account';
import type { ChatMessage, RailChatAnswer } from '../../../shared/ai-chat';
import type { ExtensionFile, ExtensionInfo } from '../../../shared/extension-files';
import type { DayReport, LiveTrain, LiveTrainDetail, TrainMessage, TrainStatus } from '../../../shared/live-train';
import type { NotifyPrefs, NotifySettings } from '../../../shared/notify';
import type { RunItem, RunWindow } from '../../../shared/run-windows';
import type { TimetableUpdates } from '../../../shared/portal-timetable';
import type {
  FamilyCheckin,
  GroupBookingPlan,
  PlanTier,
  PublicUser,
  RouteNotice,
  SeatClassCode,
  TripWatch,
  UserRole,
  UserStatus,
} from '../../../shared/types';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const EMBEDDED_HEADER: Record<string, string> = window.self !== window.top ? { 'x-rar-embedded': '1' } : {};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...EMBEDDED_HEADER,
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      String(data.error ?? 'API_ERROR'),
      String(data.message ?? data.error ?? `Request failed (${res.status})`),
    );
  }
  return data as T;
}

export const api = {
  // Railway windows that the app can start and stop
  getWindows: () => request<{ windows: RunWindow[] }>('/api/windows'),
  linkWindow: (number: number) => request<{ code: string }>('/api/windows', { method: 'POST', body: JSON.stringify({ number }) }),
  unlinkWindow: (number: number) => request<{ ok: boolean }>(`/api/windows/${number}`, { method: 'DELETE' }),
  runWindows: (items: RunItem[], releaseAt: number | null) =>
    request<{ windows: RunWindow[] }>('/api/windows/run', { method: 'POST', body: JSON.stringify({ items, releaseAt }) }),
  stopWindows: () => request<{ windows: RunWindow[] }>('/api/windows/stop', { method: 'POST', body: '{}' }),
  getMe: () => request<{ user: PublicUser | null }>('/api/auth/me'),
  register: (payload: { email: string; password: string; name: string; phone?: string }) =>
    request<{ user: PublicUser; message: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string; code?: string }) =>
    request<{ user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  loginTelegramMiniApp: (initData: string) =>
    request<{ user: PublicUser }>('/api/auth/telegram-miniapp', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getAccount: () => request<AccountInfo>('/api/account'),
  saveProfile: (payload: { name?: string; photo?: string | null }) =>
    request<{ ok: boolean }>('/api/account', { method: 'PATCH', body: JSON.stringify(payload) }),
  changePassword: (current: string, next: string) =>
    request<{ ok: boolean }>('/api/account/password', { method: 'POST', body: JSON.stringify({ current, next }) }),
  unlock: (password: string) => request<{ ok: boolean }>('/api/account/unlock', { method: 'POST', body: JSON.stringify({ password }) }),
  startTwoFactor: (password: string) =>
    request<{ secret: string; uri: string }>('/api/account/2fa', { method: 'POST', body: JSON.stringify({ password }) }),
  finishTwoFactor: (code: string) =>
    request<{ recoveryCodes: string[] }>('/api/account/2fa', { method: 'PUT', body: JSON.stringify({ code }) }),
  turnOffTwoFactor: (code: string) => request<{ ok: boolean }>('/api/account/2fa', { method: 'DELETE', body: JSON.stringify({ code }) }),

  getNotices: () => request<{ notices: RouteNotice[] }>('/api/notices'),

  /** Train times that changed since this version was built. */
  getTimetable: () => request<TimetableUpdates>('/api/timetable'),

  getWatches: () => request<{ watches: TripWatch[] }>('/api/watches'),
  createWatch: (payload: {
    trainNumber: string;
    fromStationId: string;
    toStationId: string;
    journeyDate: string;
    classCode: SeatClassCode;
    qty: number;
    notifyTelegram?: boolean;
  }) => request<{ watch: TripWatch }>('/api/watches', { method: 'POST', body: JSON.stringify(payload) }),
  deleteWatch: (id: string) => request<{ ok: boolean }>(`/api/watches/${id}`, { method: 'DELETE' }),

  getGroupPlans: () => request<{ plans: GroupBookingPlan[] }>('/api/group-plans'),
  createGroupPlan: (payload: {
    title?: string;
    trainNumber: string;
    fromStationId: string;
    toStationId: string;
    journeyDate: string;
    classCode: SeatClassCode;
    totalSeats: number;
    targetCoach?: string;
    assigneeNames?: string[];
    ids?: Array<{ seats: number; coach?: string }>;
    notes?: string;
  }) =>
    request<{ plan: GroupBookingPlan }>('/api/group-plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteGroupPlan: (planId: string) =>
    request<{ ok: boolean }>(`/api/group-plans/${planId}`, { method: 'DELETE' }),
  updateGroupSlot: (
    planId: string,
    slotId: string,
    payload: {
      assigneeName?: string;
      targetCoach?: string;
      status?: 'ready' | 'searching' | 'booked';
      bookedCoach?: string | null;
      bookedSeats?: string | null;
    },
  ) =>
    request<{ ok: boolean; updatedAt: string }>(`/api/group-plans/${planId}/slots/${slotId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCheckins: (trainNumber?: string) =>
    request<{ checkins: FamilyCheckin[] }>(
      trainNumber ? `/api/checkins?train=${encodeURIComponent(trainNumber)}` : '/api/checkins',
    ),
  createCheckin: (payload: {
    trainNumber: string;
    stationId: string;
    delayMinutes: number;
    note?: string;
  }) => request<{ checkin: FamilyCheckin }>('/api/checkins', { method: 'POST', body: JSON.stringify(payload) }),

  getLiveTrains: () => request<{ trains: LiveTrain[] }>('/api/live'),
  getLiveTrain: (train: string) => request<LiveTrainDetail>(`/api/live/trains/${train}`),
  getDayReport: (train: string, date?: string) =>
    request<DayReport>(`/api/live/trains/${train}/day${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  sendPosition: (train: string, position: { lat: number; lon: number; speed: number | null }) =>
    request<{ arrived: boolean; km: number; delay: number; runDate: string }>(`/api/live/trains/${train}/position`, {
      method: 'POST',
      body: JSON.stringify(position),
    }),
  stopSharing: () => request<{ ok: boolean }>('/api/live/share', { method: 'DELETE' }),
  followTrain: (train: string, on: boolean) =>
    request<{ following: boolean }>(`/api/live/trains/${train}/follow`, { method: 'PUT', body: JSON.stringify({ on }) }),
  getTrainMessages: (train: string) => request<{ messages: TrainMessage[] }>(`/api/live/trains/${train}/messages`),
  sendTrainMessage: (
    train: string,
    payload: { text?: string; coach?: string; replyTo?: string; options?: string[]; status?: TrainStatus; stationId?: string },
  ) =>
    request<{ messages: TrainMessage[] }>(`/api/live/trains/${train}/messages`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteTrainMessage: (id: string) => request<{ ok: boolean }>(`/api/live/messages/${id}`, { method: 'DELETE' }),
  voteTrainPoll: (id: string, option: number | null) =>
    request<{ ok: boolean }>(`/api/live/messages/${id}/vote`, { method: 'PUT', body: JSON.stringify({ option }) }),

  linkTelegram: (telegramChatId: string | null) =>
    request<{ ok: boolean; telegramChatId: string | null }>('/api/telegram/link', {
      method: 'POST',
      body: JSON.stringify({ telegramChatId }),
    }),

  askRailAi: (messages: ChatMessage[], lang: 'bn' | 'en') =>
    request<RailChatAnswer>('/api/v1/ai/chat', { method: 'POST', body: JSON.stringify({ messages, lang }) }),

  getNotify: () => request<{ settings: NotifySettings; vapidPublicKey: string }>('/api/notify'),
  saveNotifyPrefs: (prefs: NotifyPrefs) =>
    request<{ prefs: NotifyPrefs }>('/api/notify', { method: 'PUT', body: JSON.stringify({ prefs }) }),
  subscribePush: (subscription: PushSubscriptionJSON) =>
    request<{ ok: boolean }>('/api/notify/push', { method: 'POST', body: JSON.stringify(subscription) }),
  unsubscribePush: (endpoint: string) =>
    request<{ ok: boolean }>('/api/notify/push', { method: 'DELETE', body: JSON.stringify({ endpoint }) }),
  testNotify: () => request<{ telegram: boolean; push: number }>('/api/notify/test', { method: 'POST' }),
  createAlarm: (payload: {
    id: string;
    trainNumber: string;
    fromStationId: string;
    toStationId: string;
    journeyDate: string;
    minutesBefore: number;
  }) => request<{ ok: boolean; scheduled: boolean }>('/api/alarms', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAlarm: (id: string) => request<{ ok: boolean }>(`/api/alarms/${id}`, { method: 'DELETE' }),

  getExtension: () => request<ExtensionInfo>('/api/extension'),
  adminSyncExtension: () =>
    request<{ updated: boolean; file: ExtensionFile | null }>('/api/admin/extension/sync', { method: 'POST' }),
  adminPutExtension: (file: File) =>
    request<{ file: ExtensionFile }>(`/api/admin/extension/${encodeURIComponent(file.name)}`, {
      method: 'PUT',
      body: file,
      headers: { 'content-type': 'application/zip' },
    }),

  adminListUsers: () => request<{ users: MemberDetails[] }>('/api/admin/users'),
  adminUpdateUser: (
    userId: string,
    payload: {
      name?: string;
      status?: UserStatus;
      role?: UserRole;
      planTier?: PlanTier;
      planExpiresAt?: string | null;
      maxActiveWatches?: number;
    },
  ) =>
    request<{ user: MemberDetails }>(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminResetPassword: (userId: string) => request<{ password: string }>(`/api/admin/users/${userId}/password`, { method: 'POST' }),
  adminSecurity: (userId: string, action: 'two_factor_off' | 'sign_out') =>
    request<{ ok: boolean }>(`/api/admin/users/${userId}/security`, { method: 'POST', body: JSON.stringify({ action }) }),
  adminActivity: (limit: number, before?: string) =>
    request<{ entries: ActivityEntry[]; more: boolean }>(
      `/api/admin/activity?limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ''}`,
    ),
  adminRailway: () => request<RailwaySyncStatus>('/api/admin/railway'),
  /** Without `since` it starts a new round; with it, it compares the next trains of that round. */
  adminRailwaySync: (since?: number) =>
    request<RailwaySyncStatus & { since: number }>('/api/admin/railway', { method: 'POST', body: JSON.stringify({ since }) }),
  adminListNotices: () => request<{ notices: RouteNotice[] }>('/api/admin/notices'),
  adminCreateNotice: (payload: {
    titleBn: string;
    titleEn?: string;
    bodyBn: string;
    bodyEn?: string;
    severity?: 'info' | 'warning' | 'critical';
  }) =>
    request<{ notice: RouteNotice }>('/api/admin/notices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminToggleNotice: (noticeId: string, active: boolean) =>
    request<{ ok: boolean }>(`/api/admin/notices/${noticeId}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),

  getBillingConfig: () => request<{ config: import('../../../shared/types').BillingConfig }>('/api/billing/config'),
  getMyPayments: () => request<{ payments: import('../../../shared/types').PaymentRequest[] }>('/api/billing/my-requests'),
  submitPayment: (payload: {
    durationDays: 30 | 90 | 365;
    method: import('../../../shared/types').PaymentMethod;
    senderLast4: string;
    trxId: string;
    note?: string;
  }) =>
    request<{ payment: import('../../../shared/types').PaymentRequest }>('/api/billing/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminListPayments: () =>
    request<{ payments: import('../../../shared/types').PaymentRequest[] }>('/api/admin/payments'),
  adminReviewPayment: (paymentId: string, action: 'approve' | 'reject', note?: string) =>
    request<{ ok: boolean; status: string; planExpiresAt?: string }>(`/api/admin/payments/${paymentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action, note }),
    }),
};
