import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/cafeData';
import type { MenuCategory } from '../types';

interface FoodMenuSectionProps {
  cart: Record<string, number>;
  onUpdateCart: (itemId: string, delta: number) => void;
}

export function FoodMenuSection({ cart, onUpdateCart }: FoodMenuSectionProps) {
  const [activeCategory, setActiveCategory] = useState<'All' | MenuCategory>('All');

  const filteredItems = useMemo(() => {
    if (activeCategory === 'All') return MENU_ITEMS;
    return MENU_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const totalItemsSelected = useMemo(
    () => Object.values(cart).reduce((acc, qty) => acc + qty, 0),
    [cart],
  );

  return (
    <section id="menu" className="py-16 lg:py-24 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-violet-400 uppercase mb-2">
              03. Cafe Menu & Combos
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              Good food, hot Maggie, puffs & combos while you play
            </h2>
            <p className="mt-3 text-base text-zinc-400 leading-relaxed">
              Add snacks to your slot booking above so our kitchen has them ready during your session.
            </p>
          </div>

          {totalItemsSelected > 0 ? (
            <a
              href="#slot-maker"
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              {totalItemsSelected} Item{totalItemsSelected > 1 ? 's' : ''} in Slot Order
            </a>
          ) : null}
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#111118] border border-white/10 rounded-xl mb-8 w-fit max-w-full">
          {(['All', ...MENU_CATEGORIES] as const).map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Menu Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const qty = cart[item.id] || 0;
            return (
              <div
                key={item.id}
                className="bg-[#111118] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500">{item.category}</div>
                  <h3 className="text-sm font-semibold text-white truncate mt-0.5">
                    {item.name}
                  </h3>
                  {item.description ? (
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {item.description}
                    </p>
                  ) : null}
                  <div className="font-mono-num text-sm font-semibold text-violet-300 mt-1.5">
                    ₹{item.price}
                  </div>
                </div>

                <div className="shrink-0">
                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => onUpdateCart(item.id, 1)}
                      className="px-3.5 py-2 rounded-lg bg-[#1A1A26] hover:bg-violet-600 border border-white/10 hover:border-violet-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      + Add
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 bg-[#1A1A26] border border-violet-500/40 rounded-lg px-2 py-1">
                      <button
                        type="button"
                        onClick={() => onUpdateCart(item.id, -1)}
                        aria-label={`Remove one ${item.name}`}
                        className="p-1 text-zinc-300 hover:text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-num text-xs font-semibold text-white w-4 text-center">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateCart(item.id, 1)}
                        aria-label={`Add one ${item.name}`}
                        className="p-1 text-zinc-300 hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
