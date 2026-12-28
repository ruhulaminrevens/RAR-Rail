export type RailwayZone = 'west' | 'east';

export type SeatClassCode =
  | 'AC_B'
  | 'AC_S'
  | 'SNIGDHA'
  | 'F_BERTH'
  | 'F_SEAT'
  | 'F_CHAIR'
  | 'S_CHAIR'
  | 'SHOVAN'
  | 'SHULOV';

export type ObservationState = 'KNOWN' | 'UNKNOWN' | 'STALE' | 'ERROR';

export interface Station {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  /** Exact station label expected by eticket.railway.gov.bd query params */
  portalName: string;
  zone: RailwayZone;
  aliases: string[];
  isMajorHub?: boolean;
}

export interface TrainStop {
  seq: number;
  stationId: string;
  /** HH:MM in Asia/Dhaka (null at origin for arrival, null at terminal for departure) */
  arrival: string | null;
  departure: string | null;
  /** 0 = same day as origin_date, 1 = next calendar day (overnight run) */
  dayOffset: number;
  /** Cumulative km from origin */
  distanceKm: number;
}

export interface CoachPosition {
  code: string;
  labelBn: string;
  classCode: SeatClassCode | 'ENGINE' | 'POWER' | 'DINING' | 'GUARD';
  seats: number;
}

export interface TrainDefinition {
  number: string;
  nameEn: string;
  nameBn: string;
  zone: RailwayZone;
  /** 0 = Sun, 1 = Mon, ... 6 = Sat; null = runs daily */
  offDay: number | null;
  classes: SeatClassCode[];
  rakeType: string;
  priorityHubIds: string[];
  stops: TrainStop[];
  coaches: CoachPosition[];
  /** Approximate S_CHAIR fare per 100 km for indicative comparison only (always verify on portal) */
  indicativeBasePerKm: Record<SeatClassCode, number>;
}

export interface SeatObservation {
  fromSeq: number;
  toSeq: number;
  classCode: SeatClassCode;
  state: ObservationState;
  count: number | null;
  observedAt: string | null;
  validUntil: string | null;
  source: 'manual' | 'extension' | 'approved_feed';
}

export interface SplitLeg {
  fromStop: TrainStop;
  toStop: TrainStop;
  fromStation: Station;
  toStation: Station;
  availableCount: number;
  state: ObservationState;
  observedAt: string | null;
  portalUrl: string;
  estimatedFareBdt: number;
}

export interface JourneyPlanCandidate {
  kind: 'DIRECT' | 'ONE_BREAK';
  hubStation: Station | null;
  isPriorityHub: boolean;
  legs: SplitLeg[];
  bottleneckSeats: number;
  estimatedTotalFareBdt: number;
  sameCoachVerified: false;
  ticketConfirmed: false;
}

export interface PlannerResult {
  status: 'DIRECT_AVAILABLE' | 'SPLIT_AVAILABLE' | 'INCOMPLETE_DATA' | 'NO_PATH';
  reason: string;
  requiredSeats: number;
  bestCandidate: JourneyPlanCandidate | null;
  alternatives: JourneyPlanCandidate[];
  staleOrUnknownPairs: Array<{ fromStationId: string; toStationId: string; state: ObservationState }>;
  sameCoachVerified: false;
  ticketConfirmed: false;
}

export interface BookingWindowInfo {
  journeyDate: string;
  zone: RailwayZone;
  advanceDays: number;
  ruleLabelEn: string;
  ruleLabelBn: string;
  opensAtIso: string;
  opensAtDhakaLabel: string;
  releaseHourDhaka: number;
  isOpenNow: boolean;
  isPastJourney: boolean;
  msUntilOpen: number;
}

export type UserRole = 'admin' | 'family' | 'user';
export type UserStatus = 'pending' | 'approved' | 'suspended' | 'rejected';
export type PlanTier = 'family_free' | 'free' | 'pro';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  planTier: PlanTier;
  planExpiresAt: string | null;
  maxActiveWatches: number;
  telegramChatId: string | null;
  createdAt: string;
}

export interface RouteNotice {
  id: string;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn: string;
  severity: 'info' | 'warning' | 'critical';
  active: boolean;
  createdAt: string;
  /** The page on railway.gov.bd it came from; empty when the admin wrote it. */
  sourceUrl?: string | null;
}

export interface TripWatch {
  id: string;
  userId: string;
  trainNumber: string;
  fromStationId: string;
  toStationId: string;
  journeyDate: string;
  classCode: SeatClassCode;
  qty: number;
  notifyTelegram: boolean;
  status: 'active' | 'notified' | 'booked' | 'expired';
  opensAtIso: string;
  createdAt: string;
}

export interface GroupBookingSlot {
  id: string;
  planId: string;
  slotIndex: number;
  assigneeName: string;
  seatCount: number;
  targetCoach: string;
  status: 'ready' | 'searching' | 'booked';
  bookedCoach: string | null;
  bookedSeats: string | null;
  updatedAt: string;
}

export interface GroupBookingPlan {
  id: string;
  ownerId: string;
  title: string;
  trainNumber: string;
  fromStationId: string;
  toStationId: string;
  journeyDate: string;
  classCode: SeatClassCode;
  totalSeats: number;
  notes: string;
  createdAt: string;
  slots: GroupBookingSlot[];
}

export interface FamilyCheckin {
  id: string;
  userId: string;
  userName: string;
  trainNumber: string;
  stationId: string;
  delayMinutes: number;
  note: string;
  createdAt: string;
}

export interface LocalVaultTicket {
  id: string;
  trainNumber: string;
  trainName: string;
  fromStationId: string;
  toStationId: string;
  journeyDate: string;
  departureTime: string;
  classCode: SeatClassCode;
  coach: string;
  seats: string;
  pnr: string;
  fareBdt: number;
  passengerCount: number;
  wakeUpMinutesBefore: number;
  notes: string;
  createdAt: string;
}

export type PaymentMethod = 'bkash' | 'nagad' | 'rocket';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentRequest {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  planTier: 'pro';
  durationDays: 30 | 90 | 365;
  amountBdt: number;
  method: PaymentMethod;
  senderLast4: string;
  trxId: string;
  status: PaymentStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  note: string;
  createdAt: string;
}

export interface BillingConfig {
  billingEnabled: boolean;
  bkashNumber: string | null;
  nagadNumber: string | null;
  rocketNumber: string | null;
  plans: Array<{ durationDays: 30 | 90 | 365; amountBdt: number; labelBn: string; labelEn: string }>;
}
