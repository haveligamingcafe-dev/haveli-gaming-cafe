import { Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import { SHOP_DETAILS } from '../data/cafeData';
import type { CafeConfig } from '../types';

interface VisitUsSectionProps {
  config: CafeConfig;
}

export function VisitUsSection({ config }: VisitUsSectionProps) {
  return (
    <section id="visit" className="py-16 lg:py-24 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-[#111118] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-wider text-violet-400 uppercase">
                05. Location & Contact Details
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                {SHOP_DETAILS.name}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
                Easy to reach right near Sahyog Chokdi (Modasa–Shamlaji Highway area). Book your slot online above so your screen and controllers are ready on arrival.
              </p>
            </div>

            <div className="space-y-5 pt-4 border-t border-white/10">
              <div className="flex items-start gap-3.5">
                <MapPin className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-zinc-500">Address</div>
                  <div className="text-sm font-medium text-white mt-0.5 leading-relaxed">
                    {SHOP_DETAILS.address}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {SHOP_DETAILS.landmark}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Phone className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-zinc-500">Phone & Inquiry</div>
                  <a
                    href={SHOP_DETAILS.phoneHref}
                    className="text-sm font-medium font-mono-num text-white hover:text-violet-300 transition-colors mt-0.5 inline-block"
                  >
                    {SHOP_DETAILS.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Clock className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-zinc-500">Cafe Timings</div>
                  <div className="text-sm font-medium text-white mt-0.5">
                    {config.openHoursText}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={SHOP_DETAILS.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Open Google Maps Location
                <ExternalLink className="h-4 w-4" />
              </a>
              <a
                href={SHOP_DETAILS.phoneHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#161621] hover:bg-[#1E1E2C] border border-white/10 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Call {SHOP_DETAILS.phoneDisplay}
              </a>
            </div>
          </div>

          {/* Right Location Highlight Panel */}
          <div className="lg:col-span-5 bg-[#111118] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="text-xs font-medium text-zinc-400">
                Why Players Choose Haveli
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                Built for long sessions, clean audio, and zero wait time
              </h3>
              <ul className="space-y-3 text-sm text-zinc-300 pt-2">
                <li className="pb-3 border-b border-white/10">
                  <span className="font-semibold text-white block">Direct Laptop Slot Sync</span>
                  <span className="text-xs text-zinc-400">
                    Your booking appears immediately on our shop counter laptop — no WhatsApp back-and-forth.
                  </span>
                </li>
                <li className="pb-3 border-b border-white/10">
                  <span className="font-semibold text-white block">PS5 43" & 55" + Steering Wheel</span>
                  <span className="text-xs text-zinc-400">
                    Dedicated setups for solo story campaigns, 4-player FIFA, or force-feedback racing.
                  </span>
                </li>
                <li>
                  <span className="font-semibold text-white block">Fresh Snacks & Combos</span>
                  <span className="text-xs text-zinc-400">
                    Hot Cheese Maggie, Tandoori Puffs, Sandwiches, and chilled Coke combos served at your seat.
                  </span>
                </li>
              </ul>
            </div>

            <a
              href="#slot-maker"
              className="w-full text-center py-3 px-4 rounded-xl bg-[#161621] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-sm font-semibold text-white transition-colors"
            >
              Reserve Your Slot Now
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
