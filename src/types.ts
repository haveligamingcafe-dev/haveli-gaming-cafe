import type { Timestamp } from 'firebase/firestore';

export type StationId = 'ps5-43' | 'ps5-55' | 'steering-wheel' | 'carrom';

export type BookingStatus = 'pending' | 'confirmed' | 'active' | 'completed' | 'cancelled';

export type DayRateType = 'weekday' | 'weekend';

export type BookingSource = 'web' | 'walkin';

export interface StationTierRate {
  players: number;
  label: string;
  weekdayRate: number;
  weekendRate: number;
}

export interface StationInfo {
  id: StationId;
  name: string;
  shortName: string;
  displayLabel: string;
  subtitle: string;
  maxPlayers: number;
  highlights: string[];
  rates: StationTierRate[];
}

export type MenuCategory =
  | 'Puffs'
  | 'Maggie'
  | 'Snacks'
  | 'Street Food'
  | 'Sandwich'
  | 'Combos';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  description?: string;
}

export interface PublicSlot {
  id: string;
  date: string;
  stationId: StationId;
  startMinutes: number;
  durationHours: number;
  endMinutes: number;
  status: BookingStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BookingRecord {
  id: string;
  bookingRef: string;
  slotId: string;
  customerName: string;
  customerPhone: string;
  stationId: StationId;
  stationLabel: string;
  players: number;
  date: string;
  startTime: string;
  startMinutes: number;
  durationHours: number;
  endMinutes: number;
  dayRateType: DayRateType;
  gamingTotal: number;
  foodOrder: string[];
  foodTotal: number;
  grandTotal: number;
  notes: string;
  status: BookingStatus;
  source: BookingSource;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CafeConfig {
  instagramHandle: string;
  instagramUrl: string;
  openHoursText: string;
  announcement: string;
}
