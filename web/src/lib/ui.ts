import { createContext, useContext } from 'react';
import type { BookingRuleMode } from '../../../shared/booking-window';
import type { PublicUser, SeatClassCode } from '../../../shared/types';
import type { Lang, Translate } from '../i18n';
import type { LiveShare } from './live-share';

export const PAGE_KEYS = ['home', 'split', 'seat', 'board', 'group', 'vault', 'settings', 'admin'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

/** The journey chosen on the home page, shared with the seat assistant. */
export interface Trip {
  from: string;
  to: string;
  date: string;
  cls: SeatClassCode;
  seats: number;
  rule: BookingRuleMode;
}

/** What one page passes to the next when a button opens it for a certain train. */
export interface Jump {
  train?: string;
  from?: string;
  to?: string;
  date?: string;
  cls?: SeatClassCode;
  seats?: number;
  coach?: string;
  /** The part of the page to show: an element id, or for the booking 'ways', 'run' or 'rules'. */
  spot?: string;
  /** Seat numbers that an extension has just held, for the ticket form. */
  heldSeats?: string;
}

export interface Ui {
  lang: Lang;
  T: Translate;
  /** True when the screen is dark, chosen in the app or by the phone. */
  dark: boolean;
  /** Shows a short message at the bottom of the screen. */
  say: (text: string) => void;
  go: (page: PageKey, jump?: Jump) => void;
  /** Opens RAR AI, and asks the question if one is given. */
  openChat: (question?: string) => void;
  user: PublicUser | null;
  /** True when signed in and not in the offline planner, so server features can be used. */
  online: boolean;
  trip: Trip;
  /** This phone's location, sent for the train the person is on. */
  share: LiveShare;
  setTrip: (patch: Partial<Trip>) => void;
}

export const UiContext = createContext<Ui | null>(null);

export function useUi(): Ui {
  const ui = useContext(UiContext);
  if (!ui) throw new Error('UiContext is missing');
  return ui;
}
