import { api } from './api';

export type PushState =
  /** iPhone and iPad allow notifications only after the site is added to the Home Screen. */
  | 'needs-install'
  | 'unsupported'
  | 'denied'
  | 'off'
  | 'on';

function toBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64Url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function getPushState(): Promise<PushState> {
  if (!isSupported()) {
    const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    return isIos && !window.matchMedia('(display-mode: standalone)').matches ? 'needs-install' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && (await currentSubscription()) ? 'on' : 'off';
}

async function subscribe(vapidPublicKey: string): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  const key = toBytes(vapidPublicKey);
  let subscription = await registration.pushManager.getSubscription();
  const usedKey = subscription?.options.applicationServerKey;
  if (subscription && (!usedKey || new Uint8Array(usedKey).join() !== key.join())) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await api.subscribePush(subscription.toJSON());
}

/** Must be called from a tap: browsers only show the permission question then. */
export async function enablePush(vapidPublicKey: string): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  await subscribe(vapidPublicKey);
  return 'on';
}

/** Turns this device off. The server is told first, while its address is still known. */
export async function disablePush(): Promise<void> {
  if (!isSupported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  await api.unsubscribePush(subscription.endpoint).catch(() => {});
  await subscription.unsubscribe();
}

/** Browsers sometimes renew their address, so a device that is on tells the server again at each start. */
export async function refreshPush(): Promise<void> {
  if ((await getPushState()) !== 'on') return;
  const { vapidPublicKey } = await api.getNotify();
  await subscribe(vapidPublicKey);
}
