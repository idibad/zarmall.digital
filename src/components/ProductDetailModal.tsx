import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, Sparkles, Truck, X } from 'lucide-react';
import { ColorVariant, Product } from '../types';
import { formatPKR } from '../lib/format';

interface ProductDetailModalProps {
  product: Product | null;
  initialColor?: ColorVariant;
  onClose: () => void;
  onQuickOrder: (product: Product, color: ColorVariant | undefined, quantity: number) => void;
  onAddToBag: (product: Product, color: ColorVariant | undefined, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  initialColor,
  onClose,
  onQuickOrder,
  onAddToBag,
}) => {
  const [selectedColor, setSelectedColor] = useState<ColorVariant | undefined>(initialColor);
  const [activePhoto, setActivePhoto] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (product) {
      const defColor = initialColor ?? product.colors.find((c) => c.inStock) ?? product.colors[0];
      setSelectedColor(defColor);
      setActivePhoto(defColor?.image || product.image);
      setQuantity(1);
      setAdded(false);
    }
  }, [product, initialColor]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const gallery = Array.from(
    new Set([
      ...(product.images ?? [product.image]),
      ...product.colors.map((c) => c.image).filter((x): x is string => Boolean(x)),
    ])
  );
  const activeImage = activePhoto || selectedColor?.image || product.image;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#2e2e2e]/55 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up relative grid max-h-[92dvh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-t-[28px] border border-[#dedcd6] bg-[#f6f4f0] shadow-2xl sm:rounded-[32px] md:grid-cols-2 md:overflow-hidden"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#f6f4f0]/90 text-[#2e2e2e] shadow-sm backdrop-blur-sm transition hover:bg-[#2e2e2e] hover:text-[#f6f4f0]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Image & Multi-Photo Gallery side */}
        <div className="flex flex-col bg-[#dedcd6]">
          <div className="relative aspect-[4/4] flex-1 overflow-hidden md:aspect-auto">
            <img
              src={activeImage}
              alt={product.name}
              className="h-full w-full object-cover"
            />
            {product.badge && (
              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#f6f4f0]/92 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#2e2e2e] uppercase">
                <span className="h-1.5 w-1.5 rotate-45 bg-[#40ad4b]" />
                {product.badge}
              </span>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-[#dedcd6] bg-[#efede7] p-3">
              {gallery.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActivePhoto(src)}
                  aria-label={`View photo ${i + 1}`}
                  className={`h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                    activeImage === src
                      ? 'border-[#345837] opacity-100'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details side */}
        <div className="flex flex-col justify-between p-6 sm:p-8 md:max-h-[92vh] md:overflow-y-auto">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.15em] text-[#62605b] uppercase">
              <span>{product.category}</span>
              <span>·</span>
              <span>SKU {product.sku}</span>
            </div>

            <h2 className="mt-2 font-editorial text-3xl leading-tight font-medium text-[#2e2e2e] sm:text-4xl">
              {product.name}
            </h2>
            <p className="mt-1 text-sm text-[#62605b]">{product.subtitle}</p>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="text-2xl font-semibold text-[#2e2e2e]">
                {formatPKR(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-sm text-[#62605b] line-through">
                  {formatPKR(product.compareAtPrice)}
                </span>
              )}
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#e8f2ea] px-3 py-1 text-[11px] font-semibold text-[#345837]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#40ad4b]" />
                Cash on Delivery
              </span>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#4f4d48]">
              {product.description}
            </p>

            {/* Color Variants */}
            {product.colors.length > 0 && (
              <div className="mt-6">
                <div className="text-xs font-medium tracking-[0.1em] text-[#62605b] uppercase">
                  Glaze Color:{' '}
                  <span className="font-semibold text-[#2e2e2e]">{selectedColor?.name}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {product.colors.map((color) => {
                    const active = selectedColor?.id === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        disabled={!color.inStock}
                        onClick={() => {
                          setSelectedColor(color);
                          if (color.image) setActivePhoto(color.image);
                        }}
                        className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? 'border-[#345837] bg-[#345837]/8 text-[#2e2e2e]'
                            : 'border-[#dedcd6] bg-[#efede7]/60 text-[#62605b] hover:border-[#2e2e2e]/40'
                        } ${!color.inStock ? 'cursor-not-allowed opacity-40 line-through' : ''}`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: color.hex }}
                        />
                        {color.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity */}
            <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#dedcd6] bg-[#efede7]/60 px-4 py-3">
              <span className="text-xs font-medium tracking-[0.1em] text-[#62605b] uppercase">
                Quantity
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-[#f6f4f0] text-[#2e2e2e] hover:border-[#2e2e2e]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-[#f6f4f0] text-[#2e2e2e] hover:border-[#2e2e2e]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Specifications */}
            <div className="mt-6 space-y-2.5 border-t border-[#dedcd6] pt-5 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-[#62605b]">Material</span>
                <span className="text-right font-medium text-[#2e2e2e]">{product.material}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#62605b]">Dimensions</span>
                <span className="text-right font-medium text-[#2e2e2e]">{product.dimensions}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#62605b]">Care</span>
                <span className="text-right font-medium text-[#2e2e2e]">{product.care}</span>
              </div>
            </div>
          </div>

          {/* CTA Footer */}
          <div className="mt-7 space-y-3 border-t border-[#dedcd6] pt-5">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => {
                  onQuickOrder(product, selectedColor, quantity);
                  onClose();
                }}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#345837] px-6 py-3.5 text-sm font-medium text-[#f6f4f0] transition hover:bg-[#2a472c] disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4 text-[#9fe0a6]" />
                Order Now (COD) · {formatPKR(product.price * quantity)}
              </button>
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => {
                  onAddToBag(product, selectedColor, quantity);
                  setAdded(true);
                  setTimeout(() => setAdded(false), 1200);
                }}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#2e2e2e]/25 px-5 py-3.5 text-sm font-medium text-[#2e2e2e] transition hover:bg-[#2e2e2e] hover:text-[#f6f4f0] disabled:opacity-40"
              >
                {added ? <Check className="h-4 w-4 text-[#40ad4b]" /> : <Plus className="h-4 w-4" />}
                {added ? 'Added' : 'Add to Bag'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#62605b]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-[#3a8241]" />
                2–4 days delivery nationwide
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#3a8241]" />
                Double bubble-wrap breakage protection
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
