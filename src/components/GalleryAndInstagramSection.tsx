import { useState } from 'react';
import { Check, Copy, ExternalLink, Maximize2, X } from 'lucide-react';
import { CAFE_PHOTOS } from '../data/cafeData';
import type { CafeConfig } from '../types';

interface GalleryAndInstagramSectionProps {
  config: CafeConfig;
}

const POSTERS = [
  {
    id: 'rate-poster',
    title: 'Official Gaming Rate Card',
    subtitle: 'PS5 43", PS5 55", Steering Wheel & Carrom hourly tariffs',
    src: CAFE_PHOTOS.rateCardPoster,
    alt: 'Haveli The Gaming Cafe official rate card poster showing PS5 43 inch, PS5 55 inch, steering wheel, and carrom pricing',
  },
  {
    id: 'menu-poster',
    title: 'Cafe Snacks & Combo Menu',
    subtitle: 'Fresh Puffs, Cheese Maggie, Sandwiches, Street Food & Combos',
    src: CAFE_PHOTOS.menuPoster,
    alt: 'Haveli The Gaming Cafe food menu poster with puffs, maggie, snacks, street food, sandwiches, and combos',
  },
];

export function GalleryAndInstagramSection({ config }: GalleryAndInstagramSectionProps) {
  const [lightboxPoster, setLightboxPoster] = useState<(typeof POSTERS)[number] | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);

  function handleCopyHandle() {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(config.instagramHandle);
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 2000);
    }
  }

  return (
    <section id="gallery" className="py-16 lg:py-24 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider text-violet-400 uppercase mb-2">
            04. Shop Photos & Instagram
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            Inside Haveli & our Instagram community
          </h2>
          <p className="mt-3 text-base text-zinc-400 leading-relaxed">
            Explore our official cafe posters and follow our Instagram page for weekend tournament highlights and late-night snack drops in Modasa.
          </p>
        </div>

        {/* Two Official Posters + Instagram Feature Card */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {POSTERS.map((poster) => (
            <div
              key={poster.id}
              className="lg:col-span-4 bg-[#111118] border border-white/10 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[3/4] bg-[#0B0B11] overflow-hidden group">
                <img
                  src={poster.src}
                  alt={poster.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center scale-[1.14] transition-transform duration-300 group-hover:scale-[1.18]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setLightboxPoster(poster)}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/75 hover:bg-violet-600 border border-white/15 text-xs font-medium text-white transition-colors"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  Expand
                </button>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {poster.title}
                  </h3>
                  <p className="text-sm text-zinc-400 mt-1">{poster.subtitle}</p>
                </div>
              </div>
            </div>
          ))}

          {/* Instagram Page Showcase */}
          <div className="lg:col-span-4 bg-[#111118] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-amber-500 via-fuchsia-600 to-violet-600 p-0.5 shrink-0">
                    <div className="h-full w-full rounded-[10px] bg-[#111118] flex items-center justify-center">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-6 w-6 text-white"
                        aria-hidden="true"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-400">Instagram Page</div>
                    <div className="font-display text-base font-bold text-white truncate">
                      {config.instagramHandle}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyHandle}
                  className="px-2.5 py-1.5 rounded-lg bg-[#161621] border border-white/10 hover:border-white/25 text-xs text-zinc-300 inline-flex items-center gap-1.5 shrink-0"
                >
                  {copiedHandle ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <p className="text-sm text-zinc-400 leading-relaxed">
                Tag your FIFA goals, Gran Turismo lap times, and late-night snack platters in Modasa with{' '}
                <span className="text-zinc-200 font-medium">#HaveliTheGamingCafe</span>.
              </p>

              {/* Curated Cafe Reel Highlights */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                <div className="bg-[#161621] border border-white/5 rounded-xl p-3">
                  <div className="text-xs font-semibold text-white">PS5 55" 4K</div>
                  <div className="text-xs text-zinc-400 mt-0.5">Couch Co-op Nights</div>
                </div>
                <div className="bg-[#161621] border border-white/5 rounded-xl p-3">
                  <div className="text-xs font-semibold text-white">Racing Wheel</div>
                  <div className="text-xs text-zinc-400 mt-0.5">F1 & GT7 Time Trials</div>
                </div>
                <div className="bg-[#161621] border border-white/5 rounded-xl p-3">
                  <div className="text-xs font-semibold text-white">Cheese Maggie</div>
                  <div className="text-xs text-zinc-400 mt-0.5">Fresh Cafe Kitchen</div>
                </div>
                <div className="bg-[#161621] border border-white/5 rounded-xl p-3">
                  <div className="text-xs font-semibold text-white">Carrom Table</div>
                  <div className="text-xs text-zinc-400 mt-0.5">Squad Hangouts</div>
                </div>
              </div>
            </div>

            <a
              href={config.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Visit Instagram Page
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      {/* Poster Lightbox Modal */}
      {lightboxPoster ? (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxPoster(null)}
        >
          <div
            className="relative max-w-xl w-full bg-[#111118] border border-white/15 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="font-display text-sm font-semibold text-white">
                {lightboxPoster.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxPoster(null)}
                aria-label="Close poster preview"
                className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[80vh] overflow-auto bg-[#09090D] flex justify-center p-3">
              <img
                src={lightboxPoster.src}
                alt={lightboxPoster.alt}
                referrerPolicy="no-referrer"
                className="max-h-[74vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
