import { useState } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { GarmentSize, Product } from '../types';
import { formatInr } from '../data/catalog';
import { getVariantStockCount } from '../utils/recommendations';
import { EditorialImage } from './EditorialImage';

interface WishlistPageProps {
  products: Product[];
  wishlistIds: string[];
  colorPreferences: Record<string, string | undefined>;
  onRemoveWishlist: (productId: string) => void;
  onOpenProduct: (product: Product, colorId?: string) => void;
  onAddToBag: (product: Product, colorId: string, size: GarmentSize) => void;
  onContinueShopping: () => void;
}

export function WishlistPage({
  products,
  wishlistIds,
  colorPreferences,
  onRemoveWishlist,
  onOpenProduct,
  onAddToBag,
  onContinueShopping,
}: WishlistPageProps) {
  const [selectedSizes, setSelectedSizes] = useState<Record<string, GarmentSize>>({});
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#111111]/14 pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#4B4742]">
            Curated Edit
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none text-[#111111]">
            Wishlist
          </h2>
        </div>
        <span className="font-mono-tabular text-xs uppercase tracking-[0.16em] text-[#4B4742]">
          {savedProducts.length} {savedProducts.length === 1 ? 'Piece' : 'Pieces'}
        </span>
      </div>

      {savedProducts.length === 0 ? (
        <div className="border-t border-b border-[#111111]/14 py-16">
          <p className="font-display text-3xl font-bold uppercase text-[#111111]">
            Your wishlist is empty.
          </p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#4B4742]">
            Save garments across the Collection, Product, or Lookbook pages to keep track of silhouettes you plan to wear.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="mt-7 inline-flex h-11 items-center gap-2.5 bg-[#111111] px-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
          >
            <span>Explore Collection</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 xl:grid-cols-3">
          {savedProducts.map((product) => {
            const preferredColorId = colorPreferences[product.id];
            const color =
              product.colors.find((c) => c.id === preferredColorId) ?? product.colors[0];
            const fallbackSize =
              product.sizes.find((sz) => {
                const count = getVariantStockCount(product, color.id, sz);
                return count === null || count > 0;
              }) ?? (product.sizes.includes('M') ? 'M' : product.sizes[0]);
            const activeSize = selectedSizes[product.id] ?? fallbackSize;
            const activeStock = getVariantStockCount(product, color.id, activeSize);
            const activeOutOfStock = activeStock !== null && activeStock <= 0;

            return (
              <article key={product.id} className="flex flex-col border-b border-[#111111]/14 pb-6">
                <button
                  type="button"
                  onClick={() => onOpenProduct(product, color.id)}
                  className="group aspect-[4/5] w-full overflow-hidden bg-[#DDD9D0]"
                >
                  <EditorialImage
                    src={product.primaryImage}
                    alt={product.name}
                    objectPosition={product.primaryObjectPosition}
                    filterClass={color.filterClass}
                    className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                  />
                </button>

                <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product, color.id)}
                        className="text-left font-display text-2xl font-bold uppercase leading-[0.95] text-[#111111] hover:opacity-65"
                      >
                        {product.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveWishlist(product.id)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        className="p-1.5 text-[#4B4742] hover:text-[#111111]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1.5 flex items-center gap-2 text-xs text-[#4B4742]">
                      <span
                        className="inline-block h-3 w-3 border border-[#111111]/30"
                        style={{ backgroundColor: color.hex }}
                        aria-hidden="true"
                      />
                      <span>{color.name}</span>
                    </p>
                    <p className="font-mono-tabular mt-2 text-sm font-medium text-[#111111]">
                      {formatInr(product.priceInr)}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {product.sizes.map((size) => {
                        const stockCount = getVariantStockCount(product, color.id, size);
                        const outOfStock = stockCount !== null && stockCount <= 0;
                        return (
                          <button
                            key={size}
                            type="button"
                            disabled={outOfStock}
                            onClick={() =>
                              !outOfStock &&
                              setSelectedSizes((prev) => ({ ...prev, [product.id]: size }))
                            }
                            aria-label={outOfStock ? `Size ${size} — Out of stock` : `Size ${size}`}
                            className={`h-9 min-w-[38px] border px-2.5 text-[11px] font-medium uppercase tracking-[0.1em] transition-colors ${
                              outOfStock
                                ? 'cursor-not-allowed border-[#111111]/15 bg-[#EAE6DE]/75 text-[#6B665F] line-through'
                                : activeSize === size
                                  ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                                  : 'border-[#111111]/25 text-[#111111] hover:border-[#111111]'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={activeOutOfStock}
                        onClick={() => !activeOutOfStock && onAddToBag(product, color.id, activeSize)}
                        className="h-11 bg-[#111111] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {activeOutOfStock ? 'Out of Stock' : 'Add to Bag'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product, color.id)}
                        className="h-11 border border-[#111111]/28 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                      >
                        View Piece
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
