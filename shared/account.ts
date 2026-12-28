import type { PublicUser } from './types';

export const MIN_NEW_PASSWORD = 10;
export const PHOTO_MAX_CHARS = 60_000;

/** The signed-in member's own account settings. */
export interface AccountInfo {
  twoFactor: boolean;
  recoveryCodesLeft: number;
  photo: string | null;
}

/** A member as the admin page shows them. */
export interface MemberDetails extends PublicUser {
  photo: string | null;
  twoFactor: boolean;
  /** Phones and browsers with notifications on. */
  pushDevices: number;
}

export type ActivityAction =
  | 'register'
  | 'sign_in'
  | 'password_changed'
  | 'password_reset'
  | 'two_factor_on'
  | 'two_factor_off'
  | 'signed_out_everywhere'
  | 'member_changed'
  | 'notice_published'
  | 'notice_toggled'
  | 'payment_reviewed';

export interface ActivityEntry {
  id: string;
  at: string;
  actor: string;
  action: ActivityAction;
  /** The member or notice it is about. */
  subject: string;
  detail: string;
}
