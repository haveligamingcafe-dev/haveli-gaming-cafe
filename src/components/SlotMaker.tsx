import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Gamepad2,
  Minus,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CLOSING_MINUTES,
  DURATION_OPTIONS,
  formatReadableDate,
  generateBookingId,
  generateBookingRef,
  getDayRateType,
  getHourlyRate,
  getTodayDateString,
  hasSlotConflict,
  MENU_ITEMS,
  minutesTo12h,
  minutesTo24h,
  START_TIME_MINUTES,
  STATIONS,
} from '../data/cafeData';
import type { BookingRecord, PublicSlot, StationId } from '../types';

interface SlotMakerProps {
  selectedStationId: StationId;
  selectedPlayers: number;
  onSelectStation: (stationId: StationId) => void;
  onSelectPlayers: (players: number) => void;
  cart: Record<string, number>;
  onUpdateCart: (itemId: string, delta: number) => void;
  onClearCart: () => void;
}

export function SlotMaker({
  selectedStationId,
  selectedPlayers,
  onSelectStation,
  onSelectPlayers,
  cart,
  onUpdateCart,
  onClearCart,
}: SlotMakerProps) {
  const today = useMemo(() => getTodayDateString(), []);
  const [date, setDate] = useState<string>(today);
  const [startMinutes, setStartMinutes] = useState<number>(17 * 60); // 5:00 PM default
  const [durationHours, setDurationHours] = useState<number>(1);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [occupiedSlots, setOccupiedSlots] = useState<PublicSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  const activeStation = useMemo(
    () => STATIONS.find((s) => s.id === selectedStationId) || STATIONS[0],
    [selectedStationId],
  );

  // Subscribe to publicSlots for the chosen date (no PII)
  useEffect(() => {
    if (!date) return;
    setSlotsLoading(true);
    const slotsRef = collection(db, 'publicSlots');
    const q = query(slotsRef, where('date', '==', date), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: PublicSlot[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PublicSlot, 'id'>),
        }));
        setOccupiedSlots(list);
        setSlotsLoading(false);
      },
      (error) => {
        setSlotsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'publicSlots');
      },
    );

    return unsubscribe;
  }, [date]);

  const dayRateType = useMemo(() => getDayRateType(date), [date]);
  const hourlyRate = useMemo(
    () => getHourlyRate(selectedStationId, selectedPlayers, dayRateType),
    [selectedStationId, selectedPlayers, dayRateType],
  );
  const gamingTotal = Math.round(hourlyRate * durationHours);

  const cartEntries = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const item = MENU_ITEMS.find((m) => m.id === id);
        if (!item) return null;
        return { item, qty, lineTotal: item.price * qty };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart]);

  const foodTotal = useMemo(
    () => cartEntries.reduce((acc, entry) => acc + entry.lineTotal, 0),
    [cartEntries],
  );

  const grandTotal = gamingTotal + foodTotal;
  const endMinutes = startMinutes + Math.round(durationHours * 60);
  const exceedsClosing = endMinutes > CLOSING_MINUTES;
  const isSlotTaken = useMemo(
    () => hasSlotConflict(occupiedSlots, selectedStationId, startMinutes, endMinutes),
    [occupiedSlots, selectedStationId, startMinutes, endMinutes],
  );

  // If the current selected time conflicts, smoothly pick the next open slot when slots load
  useEffect(() => {
    if (slotsLoading) return;
    const neededEnd = startMinutes + Math.round(durationHours * 60);
    const invalidNow =
      neededEnd > CLOSING_MINUTES ||
      hasSlotConflict(occupiedSlots, selectedStationId, startMinutes, neededEnd);

    if (invalidNow) {
      const nextAvailable = START_TIME_MINUTES.find((candidate) => {
        const candidateEnd = candidate + Math.round(durationHours * 60);
        return (
          candidateEnd <= CLOSING_MINUTES &&
          !hasSlotConflict(occupiedSlots, selectedStationId, candidate, candidateEnd)
        );
      });
      if (nextAvailable !== undefined) {
        setStartMinutes(nextAvailable);
      }
    }
  }, [occupiedSlots, selectedStationId, durationHours, slotsLoading, startMinutes]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    const cleanNotes = notes.trim();

    if (cleanName.length < 2 || cleanName.length > 60) {
      setFormError('Please enter your name (2 to 60 characters).');
      return;
    }

    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 13 || !/^[0-9+\-\s]{10,16}$/.test(cleanPhone)) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (exceedsClosing) {
      setFormError('Selected duration goes past 11:30 PM closing time. Please choose an earlier time or shorter hours.');
      return;
    }

    if (isSlotTaken) {
      setFormError('This time block is already booked for the selected station. Please pick an open start time.');
      return;
    }

    if (cartEntries.length > 15) {
      setFormError('You can include up to 15 snack items per slot booking.');
      return;
    }

    setSubmitting(true);
    try {
      const bookingId = generateBookingId();
      const bookingRef = generateBookingRef();
      const foodOrder = cartEntries.map(
        (entry) => `${entry.item.name} x${entry.qty} (₹${entry.lineTotal})`,
      );

      const batch = writeBatch(db);
      const bookingDocRef = doc(db, 'bookings', bookingId);
      const publicSlotDocRef = doc(db, 'publicSlots', bookingId);

      const startTime24 = minutesTo24h(startMinutes);

      batch.set(publicSlotDocRef, {
        date,
        stationId: selectedStationId,
        startMinutes,
        durationHours,
        endMinutes,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(bookingDocRef, {
        bookingRef,
        slotId: bookingId,
        customerName: cleanName,
        customerPhone: cleanPhone,
        stationId: selectedStationId,
        stationLabel: activeStation.displayLabel,
        players: selectedStationId === 'carrom' ? 2 : selectedPlayers,
        date,
        startTime: startTime24,
        startMinutes,
        durationHours,
        endMinutes,
        dayRateType,
        gamingTotal,
        foodOrder,
        foodTotal,
        grandTotal,
        notes: cleanNotes.slice(0, 250),
        status: 'pending',
        source: 'web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      setConfirmedBooking({
        id: bookingId,
        bookingRef,
        slotId: bookingId,
        customerName: cleanName,
        customerPhone: cleanPhone,
        stationId: selectedStationId,
        stationLabel: activeStation.displayLabel,
        players: selectedStationId === 'carrom' ? 2 : selectedPlayers,
        date,
        startTime: startTime24,
        startMinutes,
        durationHours,
        endMinutes,
        dayRateType,
        gamingTotal,
        foodOrder,
        foodTotal,
        grandTotal,
        notes: cleanNotes,
        status: 'pending',
        source: 'web',
      });
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
      onClearCart();
    } catch (error) {
      setFormError('Could not submit booking right now. Please try again.');
      handleFirestoreError(error, OperationType.WRITE, 'bookings');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="slot-maker" className="py-16 lg:py-24 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium tracking-wider text-violet-400 uppercase mb-2">
            02. Slot Maker & Direct Desk Booking
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            Build your gaming slot by date, time, and hours
          </h2>
          <p className="mt-3 text-base text-zinc-400 leading-relaxed">
            Every reservation goes directly to the Haveli counter laptop in real time. No WhatsApp messaging required.
          </p>
        </div>

        {confirmedBooking ? (
          <div className="bg-[#111118] border border-emerald-500/30 rounded-2xl p-6 sm:p-8 max-w-3xl">
            <div className="flex items-start gap-4">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" />
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <p className="text-xs font-medium text-emerald-400">
                    Booking Received on Cafe Counter Laptop
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">
                    Slot Reserved · <span className="font-mono-num text-violet-300">{confirmedBooking.bookingRef}</span>
                  </h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    Show your booking reference at Shop No. 3, Business Center, Modasa when you arrive.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-white/10 text-sm">
                  <div>
                    <span className="text-zinc-500 block text-xs">Customer</span>
                    <span className="text-white font-medium">{confirmedBooking.customerName}</span>
                    <span className="text-zinc-400 block font-mono-num text-xs mt-0.5">
                      {confirmedBooking.customerPhone}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-xs">Station & Players</span>
                    <span className="text-white font-medium">
                      {confirmedBooking.stationLabel} · {confirmedBooking.players}{' '}
                      {confirmedBooking.players === 1 ? 'Player' : 'Players'}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-xs">Date & Time Slot</span>
                    <span className="text-white font-medium font-mono-num">
                      {formatReadableDate(confirmedBooking.date)}
                    </span>
                    <span className="text-zinc-300 block font-mono-num text-xs mt-0.5">
                      {minutesTo12h(confirmedBooking.startMinutes)} – {minutesTo12h(confirmedBooking.endMinutes)} ({confirmedBooking.durationHours} hr{confirmedBooking.durationHours > 1 ? 's' : ''})
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-xs">Payable at Counter</span>
                    <span className="text-xl font-bold text-white font-mono-num">
                      ₹{confirmedBooking.grandTotal}
                    </span>
                  </div>
                </div>

                {confirmedBooking.foodOrder.length > 0 ? (
                  <div className="pt-3 border-t border-white/10">
                    <span className="text-xs text-zinc-500 block mb-1">Pre-ordered Cafe Snacks</span>
                    <p className="text-sm text-zinc-300">{confirmedBooking.foodOrder.join(' · ')}</p>
                  </div>
                ) : null}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmedBooking(null)}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Book Another Slot
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left: Slot Configuration Controls */}
            <div className="lg:col-span-7 space-y-6 bg-[#111118] border border-white/10 rounded-2xl p-5 sm:p-6">
              {/* Step 1: Station */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-zinc-200 flex items-center gap-2">
                  <Gamepad2 className="h-4 w-4 text-violet-400" />
                  1. Choose Station
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {STATIONS.map((station) => {
                    const active = station.id === selectedStationId;
                    return (
                      <button
                        key={station.id}
                        type="button"
                        onClick={() => onSelectStation(station.id)}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-violet-600/20 border-violet-500 text-white'
                            : 'bg-[#161621] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-sm font-semibold whitespace-nowrap truncate">
                          {station.shortName}
                        </div>
                        <div className="text-xs text-zinc-400 font-mono-num mt-0.5">
                          From ₹{station.rates[0].weekdayRate}/hr
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Players & Date */}
              <div className="grid sm:grid-cols-2 gap-5 pt-2 border-t border-white/10">
                <div className="space-y-2.5">
                  <label className="text-sm font-medium text-zinc-200 flex items-center gap-2">
                    <User className="h-4 w-4 text-violet-400" />
                    2. Number of Players
                  </label>
                  {selectedStationId === 'carrom' ? (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#161621] border border-white/10 text-sm text-zinc-300">
                      Up to 4 Players · Flat ₹50/hr per board
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeStation.rates.map((tier) => {
                        const isSelected = selectedPlayers === tier.players;
                        return (
                          <button
                            key={tier.players}
                            type="button"
                            onClick={() => onSelectPlayers(tier.players)}
                            className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                              isSelected
                                ? 'bg-violet-600 border-violet-500 text-white'
                                : 'bg-[#161621] border-white/10 text-zinc-300 hover:border-white/25'
                            }`}
                          >
                            {tier.players} {tier.players === 1 ? 'Player' : 'Players'}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <label
                    htmlFor="slot-date"
                    className="text-sm font-medium text-zinc-200 flex items-center gap-2"
                  >
                    <Calendar className="h-4 w-4 text-violet-400" />
                    3. Select Date
                  </label>
                  <input
                    id="slot-date"
                    type="date"
                    min={today}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#161621] border border-white/10 text-white text-sm font-mono-num focus:outline-none focus:border-violet-500"
                  />
                  <p className="text-xs text-zinc-400">
                    Active tariff: {dayRateType === 'weekend' ? 'Sat – Sun Weekend Rate' : 'Mon – Fri Weekday Rate'} ·{' '}
                    <span className="font-mono-num text-violet-300">₹{hourlyRate}/hr</span>
                  </p>
                </div>
              </div>

              {/* Step 4: Hours Duration */}
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <label className="text-sm font-medium text-zinc-200 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-violet-400" />
                  4. Select Hours Duration
                </label>
                <div className="flex flex-wrap gap-2">
                  {DURATION_OPTIONS.map((opt) => {
                    const active = durationHours === opt.hours;
                    return (
                      <button
                        key={opt.hours}
                        type="button"
                        onClick={() => setDurationHours(opt.hours)}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 font-mono-num ${
                          active
                            ? 'bg-violet-600 border-violet-500 text-white'
                            : 'bg-[#161621] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 5: Start Time Slot Grid */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-zinc-200">
                    5. Choose Start Time ({minutesTo12h(startMinutes)} – {minutesTo12h(endMinutes)})
                  </span>
                  <span className="text-xs text-zinc-400">
                    {slotsLoading ? 'Checking slots...' : 'Live availability'}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {START_TIME_MINUTES.map((mins) => {
                    const slotEnd = mins + Math.round(durationHours * 60);
                    const pastClose = slotEnd > CLOSING_MINUTES;
                    const conflict = hasSlotConflict(
                      occupiedSlots,
                      selectedStationId,
                      mins,
                      slotEnd,
                    );
                    const disabled = pastClose || conflict;
                    const selected = startMinutes === mins;

                    return (
                      <button
                        key={mins}
                        type="button"
                        disabled={disabled}
                        onClick={() => setStartMinutes(mins)}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-mono-num transition-colors flex flex-col items-center justify-center ${
                          disabled
                            ? 'bg-[#0C0C12] border-white/5 text-zinc-600 cursor-not-allowed'
                            : selected
                              ? 'bg-violet-600 border-violet-400 text-white font-semibold'
                              : 'bg-[#161621] border-white/10 text-zinc-200 hover:border-violet-500/60'
                        }`}
                      >
                        <span>{minutesTo12h(mins)}</span>
                        {conflict ? (
                          <span className="text-[10px] text-amber-500/80 mt-0.5">Booked</span>
                        ) : pastClose ? (
                          <span className="text-[10px] text-zinc-600 mt-0.5">Closed</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Live Summary + Customer Form */}
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="border-b border-white/10 pb-4">
                <h3 className="font-display text-xl font-semibold text-white">
                  Your Slot Summary
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Pay directly at the Haveli counter upon check-in
                </p>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Station</span>
                  <span className="text-white font-medium text-right">
                    {activeStation.displayLabel} ({selectedStationId === 'carrom' ? 'Board' : `${selectedPlayers}P`})
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Date</span>
                  <span className="text-white font-mono-num text-right">
                    {formatReadableDate(date)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Time & Hours</span>
                  <span className="text-white font-mono-num text-right">
                    {minutesTo12h(startMinutes)} – {minutesTo12h(endMinutes)} ({durationHours}h)
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">
                    Gaming ({durationHours}h × ₹{hourlyRate})
                  </span>
                  <span className="text-white font-mono-num font-medium">₹{gamingTotal}</span>
                </div>
              </div>

              {/* Optional Snack Pre-order list */}
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    Cafe Snacks Pre-order (Optional)
                  </span>
                  <a
                    href="#menu"
                    className="text-xs text-violet-400 hover:text-violet-300 underline-offset-4 hover:underline"
                  >
                    Browse Menu
                  </a>
                </div>

                {cartEntries.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No snacks added yet. Tap any item in the Menu section below to include it with your slot.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {cartEntries.map(({ item, qty, lineTotal }) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs bg-[#161621] border border-white/10 rounded-lg px-3 py-2"
                      >
                        <span className="text-zinc-200 truncate">{item.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateCart(item.id, -1)}
                            aria-label={`Decrease ${item.name}`}
                            className="p-1 rounded hover:bg-white/10 text-zinc-300"
                          >
                            {qty === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                          </button>
                          <span className="font-mono-num text-white w-4 text-center">{qty}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateCart(item.id, 1)}
                            aria-label={`Increase ${item.name}`}
                            className="p-1 rounded hover:bg-white/10 text-zinc-300"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-mono-num text-zinc-200 w-11 text-right">
                            ₹{lineTotal}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 flex items-baseline justify-between">
                <span className="text-sm font-medium text-zinc-300">Estimated Total</span>
                <span className="font-display text-2xl font-bold text-white font-mono-num">
                  ₹{grandTotal}
                </span>
              </div>

              {/* Customer Inputs */}
              <div className="space-y-3 pt-2">
                <div>
                  <label htmlFor="cust-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    maxLength={60}
                    placeholder="e.g. Meet Patel"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#161621] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label htmlFor="cust-phone" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    required
                    maxLength={16}
                    placeholder="e.g. 98984 58126"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#161621] border border-white/10 text-white text-sm font-mono-num placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label htmlFor="cust-notes" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Game Request / Notes (Optional)
                  </label>
                  <input
                    id="cust-notes"
                    type="text"
                    maxLength={250}
                    placeholder="e.g. FC 25 or GTA V ready before arrival"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#161621] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              {formError ? (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                  {formError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting || isSlotTaken || exceedsClosing}
                className="w-full py-3 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {submitting ? 'Sending to Cafe Desk...' : 'Confirm Slot to Cafe Desk'}
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
