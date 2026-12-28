export const NOTIFY_EVENTS = ['drop15', 'drop5', 'seats', 'checkin', 'train', 'arrival', 'notice'] as const;
export type NotifyEvent = (typeof NOTIFY_EVENTS)[number];
export const NOTIFY_CHANNELS = ['telegram', 'push'] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];
export type NotifyPrefs = Record<NotifyEvent, Record<NotifyChannel, boolean>>;

export interface NotifySettings {
  prefs: NotifyPrefs;
  /** Browsers and phones that currently receive push notifications for this user. */
  pushDevices: number;
  telegramReady: boolean;
}

/** Everything is on until the person turns it off; a channel that is not connected simply gets nothing. */
export function parseNotifyPrefs(raw: unknown): NotifyPrefs {
  let source: unknown = raw;
  if (typeof raw === 'string') {
    try {
      source = JSON.parse(raw);
    } catch {
      source = null;
    }
  }
  const given = (source && typeof source === 'object' ? source : {}) as Record<string, Record<string, unknown> | undefined>;
  return Object.fromEntries(
    NOTIFY_EVENTS.map((event) => [
      event,
      Object.fromEntries(NOTIFY_CHANNELS.map((channel) => [channel, given[event]?.[channel] !== false])),
    ]),
  ) as NotifyPrefs;
}
