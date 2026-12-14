import type {
  CafeConfig,
  DayRateType,
  MenuCategory,
  MenuItem,
  PublicSlot,
  StationId,
  StationInfo,
} from '../types';

export const SHOP_DETAILS = {
  name: 'Haveli – The Gaming Cafe',
  shortName: 'HAVELI',
  tagline: 'Play, Relax & Repeat',
  address:
    'Shop No. 3, Business Center, near Sahyog Chokdi, Gitanjali Society, Modasa, Gujarat 383315',
  landmark: 'Near the Modasa–Shamlaji Highway area',
  phoneDisplay: '+91 98984 58126',
  phoneHref: 'tel:+919898458126',
  googleMapsUrl: 'https://share.google/UYmTPYUbhhP1RJyB4',
  defaultInstagramHandle: '@haveli_the_gaming_cafe',
  defaultInstagramUrl: 'https://www.instagram.com/haveli_the_gaming_cafe/',
  defaultOpenHours: 'Daily · 10:00 AM – 11:30 PM',
};

export const DEFAULT_CAFE_CONFIG: CafeConfig = {
  instagramHandle: SHOP_DETAILS.defaultInstagramHandle,
  instagramUrl: SHOP_DETAILS.defaultInstagramUrl,
  openHoursText: SHOP_DETAILS.defaultOpenHours,
  announcement: 'Walk-in and online slot bookings now go straight to our cafe counter desk.',
};

export const CAFE_PHOTOS = {
  rateCardPoster: '/assets/aistudio/Screenshot_20261214_211734_WhatsApp_ed0da506.jpg',
  menuPoster: '/assets/aistudio/Screenshot_20261214_225040_WhatsApp_fa9f0bd2.jpg',
};

export const STATIONS: StationInfo[] = [
  {
    id: 'ps5-43',
    name: 'PS5 – 43 Inch Arena',
    shortName: 'PS5 · 43"',
    displayLabel: 'PS5 - 43 Inch',
    subtitle: '4K HDR display with DualSense wireless controllers for solo or duo matches.',
    maxPlayers: 2,
    highlights: ['43" 4K HDR Screen', '1–2 Players', 'DualSense Haptics'],
    rates: [
      { players: 1, label: 'Single Player', weekdayRate: 120, weekendRate: 150 },
      { players: 2, label: '2 Players', weekdayRate: 200, weekendRate: 250 },
    ],
  },
  {
    id: 'ps5-55',
    name: 'PS5 – 55 Inch Lounge',
    shortName: 'PS5 · 55"',
    displayLabel: 'PS5 - 55 Inch',
    subtitle: 'Widescreen 55-inch lounge setup built for 1v1 rivalries and 4-player squads.',
    maxPlayers: 4,
    highlights: ['55" Big Screen', 'Up to 4 Players', 'Couch Co-op Ready'],
    rates: [
      { players: 1, label: 'Single Player', weekdayRate: 140, weekendRate: 180 },
      { players: 2, label: '2 Players', weekdayRate: 250, weekendRate: 280 },
      { players: 3, label: '3 Players', weekdayRate: 330, weekendRate: 370 },
      { players: 4, label: '4 Players', weekdayRate: 400, weekendRate: 450 },
    ],
  },
  {
    id: 'steering-wheel',
    name: 'Steering Wheel Rig',
    shortName: 'Racing Wheel',
    displayLabel: 'Steering Wheel',
    subtitle: 'Force-feedback PlayStation racing wheel with pedals for Gran Turismo & F1.',
    maxPlayers: 1,
    highlights: ['Force Feedback Wheel', 'Pedal Set', 'Cockpit Seat'],
    rates: [
      { players: 1, label: 'Single Driver', weekdayRate: 150, weekendRate: 180 },
    ],
  },
  {
    id: 'carrom',
    name: 'Carrom Lounge Table',
    shortName: 'Carrom',
    displayLabel: 'Carrom',
    subtitle: 'Tournament-grade smooth wooden carrom board for casual group hangouts.',
    maxPlayers: 4,
    highlights: ['Smooth Finish Board', 'Up to 4 Players', 'Flat ₹50/hr Rate'],
    rates: [
      { players: 2, label: 'Per Board (2–4 Players)', weekdayRate: 50, weekendRate: 50 },
    ],
  },
];

export const MENU_CATEGORIES: MenuCategory[] = [
  'Puffs',
  'Maggie',
  'Snacks',
  'Street Food',
  'Sandwich',
  'Combos',
];

export const MENU_ITEMS: MenuItem[] = [
  // Puffs
  { id: 'puff-regular', name: 'Regular Puff', category: 'Puffs', price: 35 },
  { id: 'puff-sev', name: 'Sev Puff', category: 'Puffs', price: 40 },
  { id: 'puff-sing', name: 'Sing Puff', category: 'Puffs', price: 40 },
  { id: 'puff-mayo', name: 'Mayonnaise Puff', category: 'Puffs', price: 50 },
  { id: 'puff-tandoori', name: 'Tandoori Puff', category: 'Puffs', price: 50 },
  { id: 'puff-sev-sing', name: 'Sev Sing Puff', category: 'Puffs', price: 50 },
  { id: 'puff-normal-paneer', name: 'Normal Paneer Puff', category: 'Puffs', price: 55 },
  { id: 'puff-paneer-tandoori', name: 'Paneer Tandoori Puff', category: 'Puffs', price: 70 },

  // Maggie
  { id: 'maggie-plain', name: 'Maggie', category: 'Maggie', price: 50 },
  { id: 'maggie-cheese-reg', name: 'Cheese Regular Maggie', category: 'Maggie', price: 75 },
  { id: 'maggie-veg', name: 'Vegetable Maggie', category: 'Maggie', price: 75 },
  { id: 'maggie-cheese-veg', name: 'Cheese Vegetable Maggie', category: 'Maggie', price: 100 },

  // Snacks
  { id: 'snack-bhel', name: 'Regular Bhel', category: 'Snacks', price: 50 },
  { id: 'snack-fries', name: 'French Fries', category: 'Snacks', price: 80 },
  { id: 'snack-peri-fries', name: 'Peri Peri Fries', category: 'Snacks', price: 100 },

  // Street Food
  { id: 'street-dabeli', name: 'Dabeli', category: 'Street Food', price: 25 },
  { id: 'street-vadapav', name: 'Vadapav', category: 'Street Food', price: 30 },
  { id: 'street-kadak', name: 'Kadak', category: 'Street Food', price: 40 },
  { id: 'street-bread-pakoda', name: 'Bread Pakoda', category: 'Street Food', price: 50 },

  // Sandwich
  { id: 'sand-butter', name: 'Butter Sandwich', category: 'Sandwich', price: 60 },
  { id: 'sand-veg', name: 'Vegetable Sandwich', category: 'Sandwich', price: 80 },
  { id: 'sand-aloo-mutter', name: 'Aloo Mutter Sandwich', category: 'Sandwich', price: 80 },
  { id: 'sand-club', name: 'Club Sandwich', category: 'Sandwich', price: 200 },

  // Combos
  {
    id: 'combo-puff',
    name: 'Puff + Fries + Coke',
    category: 'Combos',
    price: 130,
    description: 'Crispy baked puff paired with salted fries and chilled Coke',
  },
  {
    id: 'combo-maggie',
    name: 'Maggie + Fries + Coke',
    category: 'Combos',
    price: 140,
    description: 'Hot cafe-style Maggie served with crispy fries and chilled Coke',
  },
  {
    id: 'combo-maha',
    name: 'Maha Combo',
    category: 'Combos',
    price: 300,
    description: 'Triple-layer Club Sandwich + Peri Peri Fries + chilled Coke',
  },
];

export const DURATION_OPTIONS = [
  { hours: 1, label: '1 Hour' },
  { hours: 1.5, label: '1.5 Hours' },
  { hours: 2, label: '2 Hours' },
  { hours: 3, label: '3 Hours' },
  { hours: 4, label: '4 Hours' },
];

// Cafe opens 10:00 AM (600 min) and last slot starts at 10:30 PM (1350 min), closes 11:30 PM (1410 min)
export const OPENING_MINUTES = 10 * 60;
export const CLOSING_MINUTES = 23 * 60 + 30;

export const START_TIME_MINUTES: number[] = Array.from(
  { length: 26 },
  (_, idx) => OPENING_MINUTES + idx * 30,
);

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayRateType(dateStr: string): DayRateType {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 'weekday';
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  return day === 0 || day === 6 ? 'weekend' : 'weekday';
}

export function getHourlyRate(
  stationId: StationId,
  players: number,
  dayRateType: DayRateType,
): number {
  const station = STATIONS.find((s) => s.id === stationId);
  if (!station) return 0;
  if (stationId === 'carrom') {
    return station.rates[0].weekdayRate;
  }
  const tier =
    station.rates.find((r) => r.players === players) ||
    station.rates[station.rates.length - 1];
  return dayRateType === 'weekend' ? tier.weekendRate : tier.weekdayRate;
}

export function minutesTo24h(minutes: number): string {
  const normalized = minutes % (24 * 60);
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function minutesTo12h(minutes: number): string {
  const normalized = minutes % (24 * 60);
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function hasSlotConflict(
  slots: PublicSlot[],
  stationId: StationId,
  startMinutes: number,
  endMinutes: number,
): boolean {
  return slots.some((slot) => {
    if (slot.stationId !== stationId) return false;
    if (slot.status === 'cancelled' || slot.status === 'completed') return false;
    return startMinutes < slot.endMinutes && endMinutes > slot.startMinutes;
  });
}

export function generateBookingId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `slot_${Date.now()}_${rand}`;
}

export function generateBookingRef(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `HVL-${num}`;
}
