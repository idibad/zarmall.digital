import React, { useState } from 'react';
import { Check, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { ColorVariant, Product } from '../types';
import { formatPKR } from '../lib/format';

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  onQuickOrder: (product: Product, color?: ColorVariant) => void;
  onAddToBag: (product: Product, color?: ColorVariant) => void;
  onInspect: (product: Product, color?: ColorVariant) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  priority = false,
  onQuickOrder,
  onAddToBag,
  onInspect,
}) => {
  const availableColors = product.colors.filter((c) => c.inStock);
  const [selectedColor, setSelectedColor] = useState<ColorVariant | undefined>(
    availableColors[0] ?? product.colors[0]
  );
  const [justAdded, setJustAdded] = useState(false);

  const activeImage = selectedColor?.image || product.image;
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const handleAdd = () => {
    if (!product.inStock) return;
    onAddToBag(product, selectedColor);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-[22px] border border-[#dedcd6] bg-[#efede7]/70 transition-all duration-300 hover:border-[#cac6bc] hover:bg-[#efede7] hover:shadow-[0_24px_48px_-28px_rgba(46,46,46,0.22)] sm:rounded-[28px]">
      {/* Large Editorial Square Image Frame — Natural Proportions, Zero Stretch */}
      <div
        onClick={() => onInspect(product, selectedColor)}
        className="relative aspect-square w-full cursor-pointer overflow-hidden bg-[#efede7]"
      >
        <img
          src={activeImage}
          alt={`${product.name}${selectedColor ? ` in ${selectedColor.name}` : ''}`}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className="h-full w-full object-contain transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />

        {/* Subtle Top Badges */}
        <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {product.badge && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f4f0]/92 px-3 py-1 text-[10px] font-semibold tracking-[0.12em] text-[#2e2e2e] uppercase backdrop-blur-sm sm:px-3.5 sm:py-1.5 sm:text-[11px]">
                <span className="h-1.5 w-1.5 rotate-45 bg-[#40ad4b]" />
                {product.badge}
              </span>
            )}
            {discountPct > 0 && (
              <span className="rounded-full bg-[#345837] px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] text-[#f6f4f0] uppercase sm:px-3 sm:py-1.5 sm:text-[11px]">
                Save {discountPct}%
              </span>
            )}
          </div>

          <span className="rounded-full bg-[#2e2e2e]/72 px-2.5 py-1 text-[10px] font-medium tracking-[0.14em] text-[#f6f4f0] uppercase backdrop-blur-sm sm:px-3 sm:py-1.5">
            {product.category}
          </span>
        </div>

        {/* Out of stock veil */}
        {!product.inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#f6f4f0]/70 backdrop-blur-[2px]">
            <span className="rounded-full border border-[#2e2e2e]/20 bg-[#f6f4f0] px-5 py-2 text-xs font-semibold tracking-[0.16em] text-[#2e2e2e] uppercase">
              Currently Sold Out
            </span>
          </div>
        )}

        {/* Quiet view details prompt on desktop hover */}
        <div className="pointer-events-none absolute inset-x-5 bottom-4 hidden justify-end opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:flex">
          <span className="rounded-full bg-[#f6f4f0]/92 px-3.5 py-1.5 text-[11px] font-medium text-[#2e2e2e] shadow-sm backdrop-blur-sm">
            View details
          </span>
        </div>
      </div>

      {/* Generous Card Content (Mobile-First Ergonomics) */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-7">
        <div>
          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-medium tracking-[0.13em] text-[#62605b] uppercase sm:text-[11px]">
                {product.subtitle}
              </p>
              <h3
                onClick={() => onInspect(product, selectedColor)}
                className="mt-1 cursor-pointer font-editorial text-[23px] leading-[1.15] font-medium text-[#2e2e2e] transition-colors group-hover:text-[#345837] sm:mt-1.5 sm:text-[28px]"
              >
                {product.name}
              </h3>
            </div>

            <div className="shrink-0 text-right">
              <div className="text-[17px] font-semibold tracking-tight text-[#2e2e2e] sm:text-xl">
                {formatPKR(product.price)}
              </div>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <div className="text-[11px] text-[#62605b] line-through sm:text-xs">
                  {formatPKR(product.compareAtPrice)}
                </div>
              )}
            </div>
          </div>

          <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[#62605b] sm:mt-3 sm:text-sm">
            {product.description}
          </p>

          {/* Color Variants Selector (Color Variants Only — Large Touch Targets on Mobile) */}
          {product.colors.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#dedcd6] pt-3.5 sm:mt-5 sm:pt-4">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium tracking-[0.12em] text-[#62605b] uppercase">
                  Glaze:
                </span>
                <span className="text-xs font-medium text-[#2e2e2e]">
                  {selectedColor?.name ?? 'Standard'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-2" role="radiogroup" aria-label="Color variants">
                {product.colors.map((color) => {
                  const isSelected = selectedColor?.id === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      disabled={!color.inStock}
                      onClick={() => setSelectedColor(color)}
                      title={`${color.name}${!color.inStock ? ' (Out of stock)' : ''}`}
                      aria-label={`Select color ${color.name}`}
                      aria-checked={isSelected}
                      role="radio"
                      className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-all sm:h-7 sm:w-7 ${
                        isSelected
                          ? 'ring-2 ring-[#345837] ring-offset-2 ring-offset-[#efede7]'
                          : 'ring-1 ring-[#2e2e2e]/20 hover:scale-110'
                      } ${!color.inStock ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'}`}
                      style={{ backgroundColor: color.hex }}
                    >
                      {!color.inStock && (
                        <span className="h-[1.5px] w-5 -rotate-45 bg-[#f6f4f0]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Frictionless Single-Row Mobile & Desktop COD Actions */}
        <div className="mt-5 flex items-center gap-2 sm:mt-6 sm:gap-2.5">
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => onQuickOrder(product, selectedColor)}
            className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#345837] px-4 py-3 text-[13px] font-medium text-[#f6f4f0] transition-all hover:bg-[#2a472c] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:px-5 sm:py-3.5 sm:text-sm"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-[#9fe0a6]" />
            <span>Order Now · COD</span>
          </button>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={handleAdd}
            aria-label="Add to bag"
            className={`flex min-h-[46px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 py-3 text-[13px] font-medium transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:px-5 sm:py-3.5 sm:text-sm ${
              justAdded
                ? 'border-[#3a8241] bg-[#3a8241]/10 text-[#345837]'
                : 'border-[#2e2e2e]/20 bg-transparent text-[#2e2e2e] hover:border-[#2e2e2e] hover:bg-[#2e2e2e] hover:text-[#f6f4f0]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" />
                <span>Added</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <ShoppingBag className="h-4 w-4 sm:hidden" />
                <span className="hidden sm:inline">Add to Bag</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
