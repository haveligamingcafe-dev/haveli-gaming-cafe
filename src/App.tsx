import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { ArrowRight, ExternalLink, MapPin, Phone } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  CAFE_PHOTOS,
  DEFAULT_CAFE_CONFIG,
  SHOP_DETAILS,
  STATIONS,
} from './data/cafeData';
import type { CafeConfig, StationId } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HaveliLogo } from './components/HaveliLogo';
import { RateCardSection } from './components/RateCardSection';
import { SlotMaker } from './components/SlotMaker';
import { FoodMenuSection } from './components/FoodMenuSection';
import { GalleryAndInstagramSection } from './components/GalleryAndInstagramSection';
import { VisitUsSection } from './components/VisitUsSection';
import { OwnerDashboard } from './components/OwnerDashboard';

type AppView = 'public' | 'owner';

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'public';
  const params = new URLSearchParams(window.location.search);
  if (params.get('view') === 'owner' || window.location.hash === '#owner') {
    return 'owner';
  }
  return 'public';
}

function HaveliApp() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cafeConfig, setCafeConfig] = useState<CafeConfig>(DEFAULT_CAFE_CONFIG);

  const [selectedStationId, setSelectedStationId] =
    useState<StationId>('ps5-55');
  const [selectedPlayers, setSelectedPlayers] = useState<number>(2);
  const [cart, setCart] = useState<Record<string, number>>({});

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const configRef = doc(db, 'cafeConfig', 'main');
    const unsubscribe = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<CafeConfig>;
          setCafeConfig({
            instagramHandle:
              data.instagramHandle || DEFAULT_CAFE_CONFIG.instagramHandle,
            instagramUrl: data.instagramUrl || DEFAULT_CAFE_CONFIG.instagramUrl,
            openHoursText:
              data.openHoursText || DEFAULT_CAFE_CONFIG.openHoursText,
            announcement: data.announcement ?? '',
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'cafeConfig/main');
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    function handleHashChange() {
      if (window.location.hash === '#owner') {
        setView('owner');
      }
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const switchView = useCallback((nextView: AppView) => {
    setView(nextView);
    if (nextView === 'owner') {
      window.history.replaceState(null, '', '#owner');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.history.replaceState(null, '', window.location.pathname);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleSelectStation = useCallback((stationId: StationId) => {
    setSelectedStationId(stationId);
    const station = STATIONS.find((s) => s.id === stationId);
    if (station) {
      setSelectedPlayers((prev) => {
        const valid = station.rates.some((r) => r.players === prev);
        return valid ? prev : station.rates[0].players;
      });
    }
  }, []);

  const handleChooseFromRateCard = useCallback(
    (stationId: StationId, players: number) => {
      setSelectedStationId(stationId);
      setSelectedPlayers(players);
      const slotEl = document.getElementById('slot-maker');
      if (slotEl) {
        slotEl.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [],
  );

  const handleUpdateCart = useCallback((itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = (prev[itemId] || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: Math.min(nextQty, 10) };
    });
  }, []);

  const handleClearCart = useCallback(() => {
    setCart({});
  }, []);

  return (
    <div id="top" className="min-h-screen bg-[#09090D] text-[#F4F4F7] flex flex-col">
      {/* Top Navigation Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#09090D]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              if (view === 'owner') {
                e.preventDefault();
                switchView('public');
              }
            }}
            className="whitespace-nowrap shrink-0"
          >
            <HaveliLogo size="sm" />
          </a>

          {view === 'public' ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
              <a
                href="#rates"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Rate Card
              </a>
              <a
                href="#slot-maker"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Slot Maker
              </a>
              <a
                href="#menu"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Cafe Menu
              </a>
              <a
                href="#gallery"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Instagram
              </a>
              <a
                href="#visit"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Location
              </a>
            </nav>
          ) : (
            <div className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
              <span className="whitespace-nowrap shrink-0 text-zinc-300">
                Owner Laptop Desk
              </span>
            </div>
          )}

          <div className="shrink-0">
            {view === 'public' ? (
              <button
                type="button"
                onClick={() => switchView('owner')}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Owner Desk
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchView('public')}
                className="px-4 py-2 rounded-lg bg-[#161621] hover:bg-[#1E1E2C] border border-white/10 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Back to Website
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {view === 'owner' ? (
          <OwnerDashboard
            user={user}
            authReady={authReady}
            config={cafeConfig}
            onBackToSite={() => switchView('public')}
          />
        ) : (
          <>
            {/* Hero Section */}
            <section className="py-12 sm:py-16 lg:py-20">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                  {/* Left: Proposition & Primary CTA */}
                  <div className="lg:col-span-7 flex flex-col justify-between gap-8">
                    <div className="space-y-5">
                      <p className="text-xs font-medium text-zinc-400 flex flex-wrap items-center gap-2">
                        <span>Modasa, Gujarat</span>
                        <span aria-hidden="true">·</span>
                        <span>Near Sahyog Chokdi</span>
                        <span aria-hidden="true">·</span>
                        <span>{cafeConfig.openHoursText}</span>
                      </p>

                      <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                        Play, Relax &amp; Repeat at Haveli Gaming Cafe
                      </h1>

                      <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-2xl">
                        Book PS5 43-inch and 55-inch stations, Force-Feedback Steering Wheel rigs, or Carrom boards by date, time, and hours. Every reservation goes straight to our shop counter laptop — no WhatsApp messaging required.
                      </p>

                      {cafeConfig.announcement ? (
                        <div className="bg-[#111118] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-zinc-300 max-w-xl">
                          {cafeConfig.announcement}
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center gap-3.5">
                        <a
                          href="#slot-maker"
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                        >
                          Book Your Gaming Slot
                          <ArrowRight className="h-4 w-4" />
                        </a>
                        <a
                          href="#rates"
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#111118] hover:bg-[#181823] border border-white/10 text-zinc-200 text-sm font-semibold transition-colors whitespace-nowrap"
                        >
                          View Rate Card &amp; Menu
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400 pt-1">
                        <a
                          href={SHOP_DETAILS.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                        >
                          <MapPin className="h-3.5 w-3.5 text-violet-400" />
                          Shop No. 3, Business Center, Modasa
                        </a>
                        <a
                          href={SHOP_DETAILS.phoneHref}
                          className="inline-flex items-center gap-1.5 font-mono-num hover:text-white transition-colors"
                        >
                          <Phone className="h-3.5 w-3.5 text-violet-400" />
                          {SHOP_DETAILS.phoneDisplay}
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Right: Haveli Brand Crest & Official Poster Showcase */}
                  <div className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-5">
                    <div className="flex items-center justify-between gap-3">
                      <HaveliLogo size="md" showSubtext />
                      <a
                        href={cafeConfig.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-violet-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        {cafeConfig.instagramHandle}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    <div className="relative flex-1 min-h-[260px] rounded-xl overflow-hidden bg-[#09090D] border border-white/10">
                      <img
                        src={CAFE_PHOTOS.rateCardPoster}
                        alt="Haveli The Gaming Cafe PS5 and Steering Wheel rate poster"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center scale-[1.15]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/20 to-transparent pointer-events-none" />
                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-white">
                            4 Gaming Zones · Fresh Cafe Kitchen
                          </div>
                          <div className="text-[11px] text-zinc-300">
                            Open {cafeConfig.openHoursText}
                          </div>
                        </div>
                        <a
                          href="#gallery"
                          className="px-3 py-1.5 rounded-lg bg-black/80 hover:bg-violet-600 border border-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                        >
                          Photos
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Full-width 4-Column Quick Rate Summary Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
                    <div className="text-xs text-zinc-400">PS5 – 43 Inch Arena</div>
                    <div className="font-display text-2xl font-bold text-white font-mono-num mt-1">
                      ₹120 <span className="text-xs font-normal text-zinc-400">/ hr</span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">
                      Mon–Fri Solo · Sat–Sun ₹150
                    </div>
                  </div>
                  <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
                    <div className="text-xs text-zinc-400">PS5 – 55 Inch Lounge</div>
                    <div className="font-display text-2xl font-bold text-white font-mono-num mt-1">
                      ₹140 <span className="text-xs font-normal text-zinc-400">/ hr</span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">
                      Up to 4 Players · Squad Co-op
                    </div>
                  </div>
                  <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
                    <div className="text-xs text-zinc-400">Steering Wheel Rig</div>
                    <div className="font-display text-2xl font-bold text-white font-mono-num mt-1">
                      ₹150 <span className="text-xs font-normal text-zinc-400">/ hr</span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">
                      Force Feedback + Pedals
                    </div>
                  </div>
                  <div className="bg-[#111118] border border-white/10 rounded-2xl p-5">
                    <div className="text-xs text-zinc-400">Carrom &amp; Cafe Snacks</div>
                    <div className="font-display text-2xl font-bold text-white font-mono-num mt-1">
                      ₹50 <span className="text-xs font-normal text-zinc-400">/ hr</span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">
                      Puffs, Maggie &amp; Combos from ₹25
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 01. Station Rate Card */}
            <RateCardSection onChooseStation={handleChooseFromRateCard} />

            {/* 02. Interactive Slot Maker & Booking */}
            <SlotMaker
              selectedStationId={selectedStationId}
              selectedPlayers={selectedPlayers}
              onSelectStation={handleSelectStation}
              onSelectPlayers={setSelectedPlayers}
              cart={cart}
              onUpdateCart={handleUpdateCart}
              onClearCart={handleClearCart}
            />

            {/* 03. Cafe Menu & Combos */}
            <FoodMenuSection cart={cart} onUpdateCart={handleUpdateCart} />

            {/* 04. Official Shop Posters & Instagram Page */}
            <GalleryAndInstagramSection config={cafeConfig} />

            {/* 05. Location & Contact Details */}
            <VisitUsSection config={cafeConfig} />
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#07070B] py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <HaveliLogo size="sm" showSubtext />
            <p className="text-xs text-zinc-500 max-w-md">
              {SHOP_DETAILS.address} · {SHOP_DETAILS.phoneDisplay}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
            <a
              href={cafeConfig.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Instagram ({cafeConfig.instagramHandle})
            </a>
            <a
              href={SHOP_DETAILS.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Google Maps
            </a>
            <button
              type="button"
              onClick={() => switchView(view === 'owner' ? 'public' : 'owner')}
              className="text-zinc-300 hover:text-violet-300 transition-colors"
            >
              {view === 'owner' ? 'Public Website' : 'Owner Laptop Console'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HaveliApp />
    </ErrorBoundary>
  );
}
