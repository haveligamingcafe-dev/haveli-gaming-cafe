import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  BellOff,
  Calendar,
  Check,
  Clock,
  LogOut,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from '../firebase';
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
  minutesTo12h,
  minutesTo24h,
  SHOP_DETAILS,
  START_TIME_MINUTES,
  STATIONS,
} from '../data/cafeData';
import type {
  BookingRecord,
  BookingStatus,
  CafeConfig,
  PublicSlot,
  StationId,
} from '../types';

interface OwnerDashboardProps {
  user: FirebaseUser | null;
  authReady: boolean;
  config: CafeConfig;
  onBackToSite: () => void;
}

interface StaffMember {
  id: string;
  email: string;
  label: string;
}

const STATUS_META: Record<
  BookingStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending Desk',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  confirmed: {
    label: 'Confirmed',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  active: {
    label: 'Playing Now',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  completed: {
    label: 'Completed',
    className: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/25',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

function playNewBookingChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 crisp notification chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.26);
    });
  } catch {
    // Ignore autoplay restriction errors
  }
}

export function OwnerDashboard({
  user,
  authReady,
  config,
  onBackToSite,
}: OwnerDashboardProps) {
  const today = useMemo(() => getTodayDateString(), []);

  // Authorization check (Bootstrapped primary owner OR uid in admins/)
  const [roleResolvedUid, setRoleResolvedUid] = useState<string | null>(null);
  const [isStaffAdmin, setIsStaffAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const checkingRole = Boolean(authReady && user && roleResolvedUid !== user.uid);

  const isBootstrappedOwner = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );
  const isAuthorizedOwner = isBootstrappedOwner || isStaffAdmin;

  useEffect(() => {
    let cancelled = false;
    async function verifyRole() {
      if (!authReady) return;
      if (!user || !user.emailVerified) {
        if (!cancelled) {
          setIsStaffAdmin(false);
          setRoleResolvedUid(user?.uid ?? null);
        }
        return;
      }
      if (user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
        if (!cancelled) {
          setIsStaffAdmin(true);
          setRoleResolvedUid(user.uid);
        }
        return;
      }
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (!cancelled) {
          setIsStaffAdmin(adminSnap.exists());
          setRoleResolvedUid(user.uid);
        }
      } catch {
        if (!cancelled) {
          setIsStaffAdmin(false);
          setRoleResolvedUid(user.uid);
        }
      }
    }
    void verifyRole();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Dashboard navigation & filters
  const [activeTab, setActiveTab] = useState<'desk' | 'settings'>('desk');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [showAllDates, setShowAllDates] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [soundAlerts, setSoundAlerts] = useState<boolean>(true);

  // Live Firestore bookings
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState<boolean>(true);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string>('');
  const knownIdsRef = useRef<Set<string> | null>(null);

  // Walk-in Modal State
  const [walkInOpen, setWalkInOpen] = useState<boolean>(false);
  const [walkInStation, setWalkInStation] = useState<StationId>('ps5-55');
  const [walkInPlayers, setWalkInPlayers] = useState<number>(2);
  const [walkInDate, setWalkInDate] = useState<string>(today);
  const [walkInStartMinutes, setWalkInStartMinutes] = useState<number>(17 * 60);
  const [walkInDuration, setWalkInDuration] = useState<number>(1);
  const [walkInName, setWalkInName] = useState<string>('');
  const [walkInPhone, setWalkInPhone] = useState<string>('');
  const [walkInNotes, setWalkInNotes] = useState<string>('');
  const [walkInError, setWalkInError] = useState<string>('');
  const [walkInSaving, setWalkInSaving] = useState<boolean>(false);

  // Settings & Staff State
  const [instagramHandle, setInstagramHandle] = useState(config.instagramHandle);
  const [instagramUrl, setInstagramUrl] = useState(config.instagramUrl);
  const [openHoursText, setOpenHoursText] = useState(config.openHoursText);
  const [announcement, setAnnouncement] = useState(config.announcement);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configNotice, setConfigNotice] = useState('');

  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [newStaffUid, setNewStaffUid] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffLabel, setNewStaffLabel] = useState('');
  const [staffNotice, setStaffNotice] = useState('');

  useEffect(() => {
    setInstagramHandle(config.instagramHandle);
    setInstagramUrl(config.instagramUrl);
    setOpenHoursText(config.openHoursText);
    setAnnouncement(config.announcement);
  }, [config]);

  // Live subscription to bookings for authorized owner
  useEffect(() => {
    if (!authReady || checkingRole || !isAuthorizedOwner) {
      setBookings([]);
      setBookingsLoading(false);
      return;
    }

    setBookingsLoading(true);
    const q = query(
      collection(db, 'bookings'),
      orderBy('date', 'desc'),
      limit(150),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: BookingRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BookingRecord, 'id'>),
        }));

        // Detect newly arrived pending bookings after initial load
        const nextIds = new Set(list.map((b) => b.id));
        if (knownIdsRef.current !== null && soundAlerts) {
          const hasNewPending = list.some(
            (b) => !knownIdsRef.current?.has(b.id) && b.status === 'pending',
          );
          if (hasNewPending) {
            playNewBookingChime();
          }
        }
        knownIdsRef.current = nextIds;

        setBookings(list);
        setBookingsLoading(false);
      },
      (error) => {
        setBookingsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      },
    );

    return unsubscribe;
  }, [authReady, checkingRole, isAuthorizedOwner, soundAlerts]);

  // Load authorized staff list when primary owner opens settings
  useEffect(() => {
    if (!authReady || !isBootstrappedOwner || activeTab !== 'settings') return;
    const q = query(collection(db, 'admins'), limit(30));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setStaffList(
          snapshot.docs.map((d) => ({
            id: d.id,
            email: String(d.data().email || ''),
            label: String(d.data().label || ''),
          })),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'admins');
      },
    );
    return unsubscribe;
  }, [authReady, isBootstrappedOwner, activeTab]);

  const showToast = useCallback((msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => {
      setActionFeedback((curr) => (curr === msg ? '' : curr));
    }, 3500);
  }, []);

  async function handleGoogleSignIn() {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Could not complete Google Sign-In.',
      );
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    knownIdsRef.current = null;
    await signOut(auth);
  }

  // Update booking & matching publicSlot status atomically
  async function handleStatusChange(
    booking: BookingRecord,
    nextStatus: BookingStatus,
  ) {
    setBusyBookingId(booking.id);
    try {
      const batch = writeBatch(db);
      const bookingRef = doc(db, 'bookings', booking.id);
      const slotRef = doc(db, 'publicSlots', booking.slotId || booking.id);

      batch.update(bookingRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(slotRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(`${booking.bookingRef} marked as ${STATUS_META[nextStatus].label}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
    } finally {
      setBusyBookingId(null);
    }
  }

  async function handleDeleteBooking(booking: BookingRecord) {
    setBusyBookingId(booking.id);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'bookings', booking.id));
      batch.delete(doc(db, 'publicSlots', booking.slotId || booking.id));
      await batch.commit();
      setConfirmDeleteId(null);
      showToast(`Removed booking ${booking.bookingRef}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bookings/${booking.id}`);
    } finally {
      setBusyBookingId(null);
    }
  }

  // Bookings for selected date (for live station status & metrics)
  const dateBookings = useMemo(
    () => bookings.filter((b) => b.date === selectedDate),
    [bookings, selectedDate],
  );

  const metrics = useMemo(() => {
    const scope = showAllDates ? bookings : dateBookings;
    const pendingCount = bookings.filter((b) => b.status === 'pending').length;
    const activeCount = scope.filter((b) => b.status === 'active').length;
    const confirmedOrDone = scope.filter((b) => b.status !== 'cancelled');
    const revenue = confirmedOrDone.reduce((sum, b) => sum + (b.grandTotal || 0), 0);
    return {
      totalCount: confirmedOrDone.length,
      pendingCount,
      activeCount,
      revenue,
    };
  }, [bookings, dateBookings, showAllDates]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings
      .filter((b) => (showAllDates ? true : b.date === selectedDate))
      .filter((b) => (statusFilter === 'all' ? true : b.status === statusFilter))
      .filter((b) => {
        if (!q) return true;
        return (
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.toLowerCase().includes(q) ||
          b.bookingRef.toLowerCase().includes(q) ||
          b.stationLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.startMinutes - b.startMinutes;
      });
  }, [bookings, showAllDates, selectedDate, statusFilter, searchQuery]);

  // Walk-in availability check against bookings for walkInDate
  const walkInDaySlots: PublicSlot[] = useMemo(
    () =>
      bookings
        .filter((b) => b.date === walkInDate)
        .map((b) => ({
          id: b.id,
          date: b.date,
          stationId: b.stationId,
          startMinutes: b.startMinutes,
          durationHours: b.durationHours,
          endMinutes: b.endMinutes,
          status: b.status,
        })),
    [bookings, walkInDate],
  );

  const walkInStationInfo = useMemo(
    () => STATIONS.find((s) => s.id === walkInStation) || STATIONS[0],
    [walkInStation],
  );
  const walkInDayType = useMemo(() => getDayRateType(walkInDate), [walkInDate]);
  const walkInRate = useMemo(
    () => getHourlyRate(walkInStation, walkInPlayers, walkInDayType),
    [walkInStation, walkInPlayers, walkInDayType],
  );
  const walkInEndMinutes = walkInStartMinutes + Math.round(walkInDuration * 60);
  const walkInConflict = useMemo(
    () =>
      walkInEndMinutes > CLOSING_MINUTES ||
      hasSlotConflict(
        walkInDaySlots,
        walkInStation,
        walkInStartMinutes,
        walkInEndMinutes,
      ),
    [walkInDaySlots, walkInStation, walkInStartMinutes, walkInEndMinutes],
  );

  async function handleCreateWalkIn(e: FormEvent) {
    e.preventDefault();
    setWalkInError('');

    const cleanName = walkInName.trim();
    const cleanPhone = walkInPhone.trim();
    if (cleanName.length < 2 || cleanName.length > 60) {
      setWalkInError('Customer name must be 2 to 60 characters.');
      return;
    }
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (
      digitsOnly.length < 10 ||
      digitsOnly.length > 13 ||
      !/^[0-9+\-\s]{10,16}$/.test(cleanPhone)
    ) {
      setWalkInError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (walkInConflict) {
      setWalkInError('Selected time conflicts with an existing booking or closing time.');
      return;
    }

    setWalkInSaving(true);
    try {
      const bookingId = generateBookingId();
      const bookingRef = generateBookingRef();
      const gamingTotal = Math.round(walkInRate * walkInDuration);
      const batch = writeBatch(db);

      batch.set(doc(db, 'publicSlots', bookingId), {
        date: walkInDate,
        stationId: walkInStation,
        startMinutes: walkInStartMinutes,
        durationHours: walkInDuration,
        endMinutes: walkInEndMinutes,
        status: 'confirmed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'bookings', bookingId), {
        bookingRef,
        slotId: bookingId,
        customerName: cleanName,
        customerPhone: cleanPhone,
        stationId: walkInStation,
        stationLabel: walkInStationInfo.displayLabel,
        players: walkInStation === 'carrom' ? 2 : walkInPlayers,
        date: walkInDate,
        startTime: minutesTo24h(walkInStartMinutes),
        startMinutes: walkInStartMinutes,
        durationHours: walkInDuration,
        endMinutes: walkInEndMinutes,
        dayRateType: walkInDayType,
        gamingTotal,
        foodOrder: [],
        foodTotal: 0,
        grandTotal: gamingTotal,
        notes: walkInNotes.trim().slice(0, 250),
        status: 'confirmed',
        source: 'walkin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setWalkInOpen(false);
      setWalkInName('');
      setWalkInPhone('');
      setWalkInNotes('');
      setSelectedDate(walkInDate);
      setShowAllDates(false);
      showToast(`Walk-in ${bookingRef} added to desk`);
    } catch (error) {
      setWalkInError('Could not save walk-in slot.');
      handleFirestoreError(error, OperationType.WRITE, 'bookings');
    } finally {
      setWalkInSaving(false);
    }
  }

  async function handleSaveCafeConfig(e: FormEvent) {
    e.preventDefault();
    setConfigNotice('');
    const handle = instagramHandle.trim();
    const url = instagramUrl.trim();
    const hours = openHoursText.trim();
    const notice = announcement.trim();

    if (handle.length < 2 || handle.length > 60) {
      setConfigNotice('Instagram handle must be 2 to 60 characters.');
      return;
    }
    if (url.length < 10 || url.length > 200) {
      setConfigNotice('Instagram URL must be 10 to 200 characters.');
      return;
    }
    if (hours.length < 4 || hours.length > 80) {
      setConfigNotice('Open hours text must be 4 to 80 characters.');
      return;
    }

    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'cafeConfig', 'main'), {
        instagramHandle: handle,
        instagramUrl: url,
        openHoursText: hours,
        announcement: notice.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      setConfigNotice('Saved cafe details to live website.');
    } catch (error) {
      setConfigNotice('Could not save settings.');
      handleFirestoreError(error, OperationType.WRITE, 'cafeConfig/main');
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleAddStaff(e: FormEvent) {
    e.preventDefault();
    setStaffNotice('');
    const uid = newStaffUid.trim();
    const email = newStaffEmail.trim();
    const label = newStaffLabel.trim();

    if (!/^[a-zA-Z0-9_-]{4,128}$/.test(uid)) {
      setStaffNotice('Enter a valid Firebase User UID.');
      return;
    }
    if (!email || email.length > 120) {
      setStaffNotice('Enter staff Google email.');
      return;
    }
    if (!label || label.length > 60) {
      setStaffNotice('Enter staff display label.');
      return;
    }

    try {
      await setDoc(doc(db, 'admins', uid), {
        email,
        label,
        createdAt: serverTimestamp(),
      });
      setNewStaffUid('');
      setNewStaffEmail('');
      setNewStaffLabel('');
      setStaffNotice('Staff access granted.');
    } catch (error) {
      setStaffNotice('Failed to add staff access.');
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    }
  }

  async function handleRemoveStaff(uid: string) {
    try {
      await deleteDoc(doc(db, 'admins', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
    }
  }

  // Gate 1: Auth initializing
  if (!authReady || checkingRole) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#111118] border border-white/10 rounded-2xl p-8 text-center space-y-3">
          <div className="h-8 w-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-zinc-300">Verifying Owner Desk access...</p>
        </div>
      </div>
    );
  }

  // Gate 2: Not signed in
  if (!user) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full bg-[#111118] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-violet-300" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Owner Laptop Console
              </h1>
              <p className="text-xs text-zinc-400">
                {SHOP_DETAILS.name} · Live Slot & Desk Management
              </p>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">
            Sign in with the authorized Haveli owner Google account to view live incoming customer bookings directly on your laptop, assign walk-ins, and manage PS5, Steering Wheel, and Carrom slots.
          </p>

          {authError ? (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {authError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleSignIn}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="px-4 py-2.5 rounded-xl bg-[#161621] hover:bg-[#1E1E2C] border border-white/10 text-sm font-medium text-zinc-300 transition-colors whitespace-nowrap"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 3: Signed in, but not owner/staff
  if (!isAuthorizedOwner) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full bg-[#111118] border border-rose-500/30 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-rose-400">Access Restricted</p>
            <h1 className="font-display text-2xl font-bold text-white">
              Account not authorized for Owner Desk
            </h1>
          </div>

          <div className="bg-[#161621] border border-white/10 rounded-xl p-4 space-y-1.5 text-xs">
            <div className="text-zinc-400">
              Signed in as: <span className="text-white font-medium">{user.email}</span>
            </div>
            <div className="text-zinc-400 break-all font-mono-num">
              UID: <span className="text-zinc-200">{user.uid}</span>
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Customer bookings contain private contact details and are visible only to the shop owner ({OWNER_EMAIL}) or approved desk staff. Ask the owner to add your UID in Staff Access if you run the counter desk.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Sign Out & Switch Account
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="px-4 py-2 rounded-lg bg-[#161621] border border-white/10 text-zinc-300 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Return to Public Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized Owner Laptop Console
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Console Top Control Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <p className="text-xs font-medium text-violet-400">
            Haveli Counter Laptop · {user.email}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Live Slot & Booking Desk
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Desk / Settings switcher */}
          <div className="inline-flex items-center p-1 bg-[#111118] border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('desk')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'desk'
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Bookings Desk
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              Cafe & Staff
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSoundAlerts((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111118] border border-white/10 hover:border-white/25 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap"
            title="Toggle chime when a new customer booking arrives"
          >
            {soundAlerts ? (
              <Bell className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <BellOff className="h-3.5 w-3.5 text-zinc-500" />
            )}
            {soundAlerts ? 'Chime On' : 'Chime Muted'}
          </button>

          <button
            type="button"
            onClick={() => {
              setWalkInDate(selectedDate);
              setWalkInOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Walk-in Slot
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111118] border border-white/10 hover:border-rose-500/40 text-xs font-medium text-zinc-300 hover:text-rose-300 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {actionFeedback ? (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium px-4 py-2.5 rounded-xl flex items-center justify-between">
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback('')}
            className="text-emerald-300 hover:text-white"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {activeTab === 'desk' ? (
        <div className="space-y-6">
          {/* 4-Column KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-zinc-400">
                {showAllDates ? 'Total Bookings' : `Bookings (${formatReadableDate(selectedDate)})`}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-white font-mono-num mt-1">
                {metrics.totalCount}
              </div>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-zinc-400">Pending Approval</div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-amber-300 font-mono-num mt-1">
                {metrics.pendingCount}
              </div>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-zinc-400">Active Sessions</div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-emerald-300 font-mono-num mt-1">
                {metrics.activeCount}
              </div>
            </div>
            <div className="bg-[#111118] border border-white/10 rounded-2xl p-4 sm:p-5">
              <div className="text-xs text-zinc-400">
                {showAllDates ? 'Loaded Revenue' : 'Day Revenue'}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-white font-mono-num mt-1">
                ₹{metrics.revenue.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Live Station Status Overview for selected date */}
          <div className="bg-[#111118] border border-white/10 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-sm font-semibold text-white">
                Station Queue for {formatReadableDate(selectedDate)}
              </h2>
              <span className="text-xs text-zinc-400">
                Active & upcoming slots per rig
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {STATIONS.map((station) => {
                const stationSlots = dateBookings
                  .filter(
                    (b) =>
                      b.stationId === station.id &&
                      b.status !== 'cancelled' &&
                      b.status !== 'completed',
                  )
                  .sort((a, b) => a.startMinutes - b.startMinutes);
                const activeNow = stationSlots.find((b) => b.status === 'active');

                return (
                  <div
                    key={station.id}
                    className="bg-[#161621] border border-white/10 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {station.shortName}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                          activeNow
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : stationSlots.length > 0
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : 'bg-zinc-500/10 text-zinc-400 border-white/10'
                        }`}
                      >
                        {activeNow
                          ? 'In Session'
                          : `${stationSlots.length} Queued`}
                      </span>
                    </div>
                    {stationSlots.length === 0 ? (
                      <p className="text-xs text-zinc-500">Open all day</p>
                    ) : (
                      <div className="space-y-1 text-xs">
                        {stationSlots.slice(0, 3).map((slot) => (
                          <div
                            key={slot.id}
                            className="flex items-center justify-between gap-2 text-zinc-300"
                          >
                            <span className="truncate">{slot.customerName}</span>
                            <span className="font-mono-num text-zinc-400 shrink-0">
                              {minutesTo12h(slot.startMinutes)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#111118] border border-white/10 rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-violet-400" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setShowAllDates(false);
                  }}
                  aria-label="Filter bookings by date"
                  className="px-3 py-1.5 rounded-lg bg-[#161621] border border-white/10 text-white text-xs font-mono-num focus:outline-none focus:border-violet-500"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDate(today);
                  setShowAllDates(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  !showAllDates && selectedDate === today
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'bg-[#161621] border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => setShowAllDates((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  showAllDates
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'bg-[#161621] border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                All Dates
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, phone, HVL-..."
                  className="w-full sm:w-56 pl-8 pr-3 py-1.5 rounded-lg bg-[#161621] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#161621] border border-white/10 rounded-lg">
                {(
                  [
                    ['all', 'All'],
                    ['pending', 'Pending'],
                    ['confirmed', 'Confirmed'],
                    ['active', 'Active'],
                    ['completed', 'Done'],
                    ['cancelled', 'Cancelled'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      statusFilter === key
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bookings List / Table */}
          <div className="bg-[#111118] border border-white/10 rounded-2xl overflow-hidden">
            {bookingsLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="h-14 rounded-xl bg-[#161621] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="font-display text-lg font-semibold text-white">
                  No bookings match this view
                </p>
                <p className="text-sm text-zinc-400 max-w-md mx-auto">
                  Incoming customer reservations from the Slot Maker appear here in real time, or you can log a walk-in customer now.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setWalkInOpen(true)}
                    className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors"
                  >
                    Add Walk-in Slot
                  </button>
                  {!showAllDates ? (
                    <button
                      type="button"
                      onClick={() => setShowAllDates(true)}
                      className="px-4 py-2 rounded-lg bg-[#161621] border border-white/10 text-zinc-300 text-xs font-medium"
                    >
                      Show All Dates
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-medium text-zinc-400 uppercase tracking-wider bg-[#14141D]">
                      <th className="py-3 px-4">Ref & Source</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Station & Players</th>
                      <th className="py-3 px-4">Date, Time & Hours</th>
                      <th className="py-3 px-4">Snacks & Notes</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Desk Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-sm">
                    {filteredBookings.map((booking) => {
                      const statusMeta = STATUS_META[booking.status];
                      const isBusy = busyBookingId === booking.id;
                      return (
                        <tr
                          key={booking.id}
                          className="hover:bg-white/[0.02] transition-colors align-top"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono-num text-xs font-semibold text-violet-300">
                              {booking.bookingRef}
                            </div>
                            <div className="text-[11px] text-zinc-500 mt-0.5">
                              {booking.source === 'walkin' ? 'Walk-in Desk' : 'Online Web'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-medium text-white">
                              {booking.customerName}
                            </div>
                            <a
                              href={`tel:${booking.customerPhone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1 text-xs font-mono-num text-zinc-400 hover:text-violet-300 mt-0.5"
                            >
                              <Phone className="h-3 w-3" />
                              {booking.customerPhone}
                            </a>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="text-white font-medium">
                              {booking.stationLabel}
                            </div>
                            <div className="text-xs text-zinc-400 mt-0.5">
                              {booking.stationId === 'carrom'
                                ? 'Board (up to 4P)'
                                : `${booking.players} ${booking.players === 1 ? 'Player' : 'Players'}`}{' '}
                              · {booking.dayRateType === 'weekend' ? 'Sat–Sun' : 'Mon–Fri'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono-num text-xs text-white">
                              {formatReadableDate(booking.date)}
                            </div>
                            <div className="font-mono-num text-xs text-zinc-300 mt-0.5">
                              {minutesTo12h(booking.startMinutes)} –{' '}
                              {minutesTo12h(booking.endMinutes)}
                            </div>
                            <div className="font-mono-num text-[11px] text-zinc-500 mt-0.5">
                              {booking.durationHours} hr{booking.durationHours > 1 ? 's' : ''}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 max-w-xs">
                            {booking.foodOrder && booking.foodOrder.length > 0 ? (
                              <div className="text-xs text-zinc-300 leading-relaxed">
                                {booking.foodOrder.join(' · ')}
                              </div>
                            ) : (
                              <div className="text-xs text-zinc-500">No snacks</div>
                            )}
                            {booking.notes ? (
                              <div className="text-xs text-amber-300/90 mt-1">
                                Note: {booking.notes}
                              </div>
                            ) : null}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="font-mono-num font-semibold text-white">
                              ₹{booking.grandTotal}
                            </div>
                            {booking.foodTotal > 0 ? (
                              <div className="font-mono-num text-[11px] text-zinc-500 mt-0.5">
                                ₹{booking.gamingTotal} + ₹{booking.foodTotal}
                              </div>
                            ) : null}
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {booking.status === 'pending' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleStatusChange(booking, 'confirmed')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                                >
                                  Confirm
                                </button>
                              ) : null}

                              {booking.status === 'pending' ||
                              booking.status === 'confirmed' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleStatusChange(booking, 'active')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                                >
                                  Start
                                </button>
                              ) : null}

                              {booking.status === 'active' ||
                              booking.status === 'confirmed' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleStatusChange(booking, 'completed')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#1C1C29] hover:bg-white/15 border border-white/10 disabled:opacity-50 text-zinc-200 text-xs font-medium transition-colors"
                                >
                                  Complete
                                </button>
                              ) : null}

                              {booking.status !== 'cancelled' &&
                              booking.status !== 'completed' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleStatusChange(booking, 'cancelled')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#1C1C29] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 disabled:opacity-50 text-zinc-300 hover:text-rose-300 text-xs font-medium transition-colors"
                                >
                                  Cancel
                                </button>
                              ) : null}

                              {confirmDeleteId === booking.id ? (
                                <div className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteBooking(booking)}
                                    className="px-2 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                                  >
                                    Delete?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="p-1.5 rounded-lg bg-[#1C1C29] text-zinc-400 hover:text-white"
                                    aria-label="Cancel delete"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(booking.id)}
                                  aria-label={`Delete ${booking.bookingRef}`}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/5 transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Cafe Settings & Staff Management Tab */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveCafeConfig}
            className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Cafe Website Details &amp; Instagram Link
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Updates reflect live on the public website for all customers.
              </p>
            </div>

            <div className="bg-[#161621] border border-white/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-300">
                  Customer Booking Link (for Instagram Bio)
                </div>
                <div className="text-xs font-mono-num text-violet-300 truncate mt-0.5">
                  {typeof window !== 'undefined'
                    ? `${window.location.origin}/#slot-maker`
                    : '/#slot-maker'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(
                      `${window.location.origin}/#slot-maker`,
                    );
                    showToast('Copied customer booking link for Instagram bio');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-[#111118] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                Copy Booking Link
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Instagram Handle
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#161621] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Instagram Profile URL
                </label>
                <input
                  type="url"
                  required
                  maxLength={200}
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#161621] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Opening Hours Display
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={openHoursText}
                onChange={(e) => setOpenHoursText(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#161621] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Cafe Notice / Announcement (shown in Hero)
              </label>
              <input
                type="text"
                maxLength={160}
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="Optional announcement, e.g. Weekend FIFA tournament starts Saturday 6 PM"
                className="w-full px-3.5 py-2 rounded-xl bg-[#161621] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </div>

            {configNotice ? (
              <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                {configNotice}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 text-white text-sm font-semibold transition-colors"
            >
              {savingConfig ? 'Saving...' : 'Save Live Details'}
            </button>
          </form>

          {/* Staff Desk Access (Primary Owner only) */}
          <div className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-violet-400" />
                Desk Staff Access
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Primary owner ({OWNER_EMAIL}) can grant counter laptop access to staff UIDs.
              </p>
            </div>

            {isBootstrappedOwner ? (
              <>
                <form onSubmit={handleAddStaff} className="space-y-3">
                  <input
                    type="text"
                    placeholder="Staff Firebase UID"
                    value={newStaffUid}
                    onChange={(e) => setNewStaffUid(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs font-mono-num text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      placeholder="Staff Google email"
                      value={newStaffEmail}
                      onChange={(e) => setNewStaffEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                    />
                    <input
                      type="text"
                      placeholder="Label (e.g. Evening Desk)"
                      value={newStaffLabel}
                      onChange={(e) => setNewStaffLabel(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  {staffNotice ? (
                    <p className="text-xs text-violet-300">{staffNotice}</p>
                  ) : null}
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#161621] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-xs font-semibold text-white transition-colors"
                  >
                    Grant Desk Access
                  </button>
                </form>

                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-xs font-medium text-zinc-400">
                    Authorized Staff ({staffList.length})
                  </div>
                  {staffList.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      Only the primary owner currently has desk access.
                    </p>
                  ) : (
                    staffList.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-2 bg-[#161621] border border-white/10 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-white font-medium truncate">
                            {member.label}
                          </div>
                          <div className="text-zinc-400 truncate">{member.email}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStaff(member.id)}
                          aria-label={`Remove ${member.label}`}
                          className="p-1.5 rounded text-zinc-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-zinc-400">
                Signed in as desk staff. Only the primary shop owner can manage staff permissions.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Walk-in Slot Creation Modal */}
      {walkInOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setWalkInOpen(false)}
        >
          <form
            onSubmit={handleCreateWalkIn}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-[#111118] border border-white/15 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Add Walk-in Desk Slot
                </h2>
                <p className="text-xs text-zinc-400">
                  Reserves the slot immediately on both Owner Desk and Customer Slot Maker
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Station
                </label>
                <select
                  value={walkInStation}
                  onChange={(e) => {
                    const nextId = e.target.value as StationId;
                    setWalkInStation(nextId);
                    const info = STATIONS.find((s) => s.id === nextId);
                    if (info) {
                      setWalkInPlayers((prev) =>
                        Math.min(prev, info.rates[info.rates.length - 1].players),
                      );
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                >
                  {STATIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.displayLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Players
                </label>
                {walkInStation === 'carrom' ? (
                  <div className="px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-zinc-400">
                    Board (₹50/hr)
                  </div>
                ) : (
                  <select
                    value={walkInPlayers}
                    onChange={(e) => setWalkInPlayers(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                  >
                    {walkInStationInfo.rates.map((r) => (
                      <option key={r.players} value={r.players}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={walkInDate}
                  onChange={(e) => setWalkInDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Start Time
                </label>
                <select
                  value={walkInStartMinutes}
                  onChange={(e) => setWalkInStartMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-violet-500"
                >
                  {START_TIME_MINUTES.map((mins) => (
                    <option key={mins} value={mins}>
                      {minutesTo12h(mins)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Hours
                </label>
                <select
                  value={walkInDuration}
                  onChange={(e) => setWalkInDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-violet-500"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.hours} value={opt.hours}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs bg-[#161621] border border-white/10 rounded-lg px-3.5 py-2.5">
              <span className="text-zinc-400 inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-violet-400" />
                {minutesTo12h(walkInStartMinutes)} – {minutesTo12h(walkInEndMinutes)}
              </span>
              <span
                className={`font-mono-num font-semibold ${
                  walkInConflict ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {walkInConflict
                  ? 'Slot Conflict'
                  : `Available · ₹${Math.round(walkInRate * walkInDuration)}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  placeholder="Walk-in player name"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  maxLength={16}
                  placeholder="98984 58126"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                maxLength={250}
                placeholder="Game or controller notes"
                value={walkInNotes}
                onChange={(e) => setWalkInNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            {walkInError ? (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {walkInError}
              </p>
            ) : null}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#161621] border border-white/10 text-xs font-medium text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={walkInSaving || walkInConflict}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-semibold transition-colors"
              >
                {walkInSaving ? 'Saving...' : 'Confirm Walk-in Slot'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
