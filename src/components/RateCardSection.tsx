import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { getDayRateType, getTodayDateString, STATIONS } from '../data/cafeData';
import type { DayRateType, StationId } from '../types';

interface RateCardSectionProps {
  onChooseStation: (stationId: StationId, players: number) => void;
}

export function RateCardSection({ onChooseStation }: RateCardSectionProps) {
  const [rateView, setRateView] = useState<DayRateType>(() =>
    getDayRateType(getTodayDateString()),
  );

  return (
    <section id="rates" className="py-16 lg:py-24 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-violet-400 uppercase mb-2">
              01. Station Rate Card
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              Transparent hourly rates for every setup
            </h2>
            <p className="mt-3 text-base text-zinc-400 leading-relaxed">
              Pick a station below to jump straight into the Slot Maker with your setup pre-selected.
            </p>
          </div>

          <div
            role="group"
            aria-label="Rate schedule toggle"
            className="inline-flex items-center p-1 bg-[#111118] border border-white/10 rounded-xl self-start md:self-auto"
          >
            <button
              type="button"
              onClick={() => setRateView('weekday')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                rateView === 'weekday'
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Mon – Fri
            </button>
            <button
              type="button"
              onClick={() => setRateView('weekend')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                rateView === 'weekend'
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sat – Sun
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {STATIONS.map((station) => (
            <div
              key={station.id}
              className="bg-[#111118] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white">
                      {station.name}
                    </h3>
                    <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
                      {station.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  {station.highlights.map((item, index) => (
                    <span key={item} className="inline-flex items-center gap-2">
                      {index > 0 ? <span aria-hidden="true">·</span> : null}
                      <span>{item}</span>
                    </span>
                  ))}
                </div>

                <div className="border-t border-white/10 pt-4 space-y-2.5">
                  {station.rates.map((tier) => {
                    const price =
                      rateView === 'weekend' ? tier.weekendRate : tier.weekdayRate;
                    return (
                      <div
                        key={tier.label}
                        className="flex items-center justify-between text-sm py-1.5 border-b border-white/5 last:border-b-0"
                      >
                        <span className="text-zinc-300">{tier.label}</span>
                        <div className="flex items-baseline gap-3">
                          <span className="font-mono-num text-base font-semibold text-white">
                            ₹{price}
                            <span className="text-xs font-normal text-zinc-400"> / hr</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-500">
                  {station.id === 'carrom'
                    ? 'Flat rate all week'
                    : rateView === 'weekend'
                      ? 'Weekend tariff (Sat–Sun)'
                      : 'Weekday tariff (Mon–Fri)'}
                </span>
                <button
                  type="button"
                  onClick={() => onChooseStation(station.id, station.rates[0].players)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1A26] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Select Slot
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
