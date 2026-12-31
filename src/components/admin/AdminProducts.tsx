import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Archive, Edit3, Plus, Trash2, X } from 'lucide-react';
import { CAMPAIGN_ASSETS, formatInr } from '../../data/catalog';
import {
  GarmentSize,
  Product,
  ProductCategory,
  ProductColor,
} from '../../types';
import {
  buildDefaultVariantStock,
  buildVariantKey,
  deleteProductAdmin,
  deriveTotalStock,
  sanitizeSlug,
  saveProductAdmin,
} from '../../lib/adminStore';
import { AdminConfirmModal } from './AdminConfirmModal';

interface AdminProductsProps {
  products: Product[];
  isLiveCatalog: boolean;
  seeding?: boolean;
  onSeedBaseline?: () => void;
  onChanged: (msg: string) => Promise<void>;
}

const ALL_SIZES: GarmentSize[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'UK 6',
  'UK 7',
  'UK 8',
  'UK 9',
  'UK 10',
  'UK 11',
  'OS',
];
const ALL_SEGMENTS: ('men' | 'women' | 'unisex')[] = ['men', 'women', 'unisex'];
const ASSET_LIST = Object.entries(CAMPAIGN_ASSETS);

function createEmptyProduct(): Product {
  const defaultImg = CAMPAIGN_ASSETS.outerwear;
  return {
    id: '',
    sku: 'VN-04-',
    index: '08',
    name: '',
    subtitle: '',
    category: 'outerwear',
    segment: ['unisex'],
    collection: 'Archive 04',
    priceInr: 9900,
    gsm: '400 GSM',
    fabric: '',
    fit: 'Oversized, dropped shoulder',
    origin: 'Engineered in Jaipur',
    description: '',
    details: ['Heavyweight custom-milled textile'],
    care: ['Dry clean or cold gentle wash'],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [{ id: 'obsidian', name: 'Obsidian', hex: '#141414' }],
    primaryImage: defaultImg,
    hoverImage: defaultImg,
    primaryObjectPosition: '50% 18%',
    hoverObjectPosition: '50% 18%',
    isFeatured: false,
    isNewArrival: true,
    views: [{ label: 'Front', src: defaultImg, objectPosition: '50% 18%' }],
    status: 'draft',
    lowStockThreshold: 5,
    variantStock: {
      obsidian__S: 10,
      obsidian__M: 10,
      obsidian__L: 10,
      obsidian__XL: 10,
    },
  };
}

export function AdminProducts({
  products,
  isLiveCatalog,
  seeding = false,
  onSeedBaseline,
  onChanged,
}: AdminProductsProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [detailsText, setDetailsText] = useState('');
  const [careText, setCareText] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#141414');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setEditing(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing, saving]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const status = p.status ?? 'published';
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.collection.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  const openEditor = (product: Product | null) => {
    setFormError(null);
    if (!product) {
      const blank = createEmptyProduct();
      blank.index = String(products.length + 1).padStart(2, '0');
      setEditing(blank);
      setIsNew(true);
      setDetailsText(blank.details.join('\n'));
      setCareText(blank.care.join('\n'));
    } else {
      const copy: Product = {
        ...product,
        status: product.status ?? 'published',
        variantStock: product.variantStock
          ? { ...product.variantStock }
          : buildDefaultVariantStock(product, 10),
        lowStockThreshold: product.lowStockThreshold ?? 5,
      };
      setEditing(copy);
      setIsNew(false);
      setDetailsText(product.details.join('\n'));
      setCareText(product.care.join('\n'));
    }
  };

  const togglePublishQuick = async (product: Product) => {
    const nextStatus = (product.status ?? 'published') === 'published' ? 'draft' : 'published';
    try {
      await saveProductAdmin({ ...product, status: nextStatus });
      await onChanged(`${product.name} marked ${nextStatus}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update product status.');
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError(null);

    const id = sanitizeSlug(editing.id || editing.name);
    if (!id || !editing.name.trim() || !editing.sku.trim()) {
      setFormError('Product name, ID slug, and SKU are required.');
      return;
    }
    if (editing.sizes.length === 0 || editing.colors.length === 0) {
      setFormError('Select at least one size and one color.');
      return;
    }
    if (editing.segment.length === 0) {
      setFormError('Select at least one audience segment.');
      return;
    }

    const details = detailsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const care = careText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const normalizedStock: Record<string, number> = {};
    for (const c of editing.colors) {
      for (const s of editing.sizes) {
        const key = buildVariantKey(c.id, s);
        normalizedStock[key] = Math.max(
          0,
          Math.floor(Number(editing.variantStock?.[key] ?? 0))
        );
      }
    }

    setSaving(true);
    try {
      await saveProductAdmin({
        ...editing,
        id,
        details: details.length > 0 ? details : ['Architectural studio garment'],
        care: care.length > 0 ? care : ['Dry clean recommended'],
        variantStock: normalizedStock,
        inventoryTotal: deriveTotalStock(normalizedStock),
        views:
          editing.views.length > 0
            ? [
                {
                  ...editing.views[0],
                  label: editing.views[0]?.label || 'Front',
                  src: editing.primaryImage,
                  objectPosition: editing.primaryObjectPosition ?? '50% 18%',
                },
                {
                  ...(editing.views[1] ?? {}),
                  label: editing.views[1]?.label || 'Back / Detail',
                  src: editing.hoverImage,
                  objectPosition: editing.hoverObjectPosition ?? '50% 18%',
                },
                ...editing.views.slice(2),
              ]
            : [{ label: 'Front', src: editing.primaryImage, objectPosition: '50% 18%' }],
      });
      setEditing(null);
      await onChanged(`Saved product "${editing.name}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProductAdmin(deleteTarget.id, deleteTarget.name);
      setDeleteTarget(null);
      await onChanged(`Deleted "${deleteTarget.name}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddColor = () => {
    if (!editing || !newColorName.trim()) return;
    const id = sanitizeSlug(newColorName);
    if (editing.colors.some((c) => c.id === id)) return;
    const nextColor: ProductColor = {
      id,
      name: newColorName.trim(),
      hex: newColorHex,
    };
    const nextStock = { ...(editing.variantStock ?? {}) };
    for (const s of editing.sizes) {
      nextStock[buildVariantKey(id, s)] = 10;
    }
    setEditing({
      ...editing,
      colors: [...editing.colors, nextColor],
      variantStock: nextStock,
    });
    setNewColorName('');
  };

  return (
    <div className="space-y-6">
      {!isLiveCatalog && (
        <div className="flex flex-col justify-between gap-3 border border-[#111111]/25 bg-[#080808] px-5 py-4 text-xs text-[#E4DFD6] sm:flex-row sm:items-center">
          <span>
            Seed the Archive 04 baseline catalog to Firestore first so product edits and stock updates replace the bundled fallback cleanly on the storefront.
          </span>
          {onSeedBaseline && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedBaseline}
              className="h-9 shrink-0 bg-[#F2F0EB] px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#DDD8CE] disabled:opacity-50"
            >
              {seeding ? 'Seeding…' : 'Seed Baseline Catalog'}
            </button>
          )}
        </div>
      )}

      {formError && !editing && (
        <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-xs text-[#7A2E2A]">
          {formError}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#111111]/14 pb-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, SKU, or collection…"
            className="h-10 min-w-[220px] flex-1 border border-[#111111]/25 bg-transparent px-3.5 text-sm text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-xs uppercase tracking-[0.12em] text-[#111111] outline-none"
          >
            <option value="all">All Categories</option>
            <option value="outerwear">Outerwear</option>
            <option value="hoodies">Hoodies</option>
            <option value="tees">Essential Tees</option>
            <option value="trousers">Trousers</option>
            <option value="footwear">Footwear</option>
            <option value="accessories">Accessories</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-xs uppercase tracking-[0.12em] text-[#111111] outline-none"
          >
            <option value="all">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
          {(search || categoryFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setStatusFilter('all');
              }}
              className="h-10 border border-[#111111]/25 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#4B4742] hover:border-[#111111] hover:text-[#111111]"
            >
              Reset
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 bg-[#111111] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#2A2A2A]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Product Table */}
      <div className="overflow-x-auto border border-[#111111]/12">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            <tr>
              <th className="px-4 py-3">Garment</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/8">
            {filtered.map((product) => {
              const status = product.status ?? 'published';
              const totalStock =
                typeof product.inventoryTotal === 'number'
                  ? product.inventoryTotal
                  : deriveTotalStock(product.variantStock);
              return (
                <tr key={product.id} className="hover:bg-[#111111]/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={product.primaryImage}
                        alt={product.name}
                        className="h-12 w-10 shrink-0 border border-[#111111]/10 object-cover object-top"
                      />
                      <div>
                        <p className="font-medium text-[#111111]">{product.name}</p>
                        <p className="text-[11px] text-[#595651]">
                          {product.collection} · {product.colors.length} colors · {product.sizes.length} sizes
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[#3B3935]">{product.sku}</td>
                  <td className="px-4 py-3 uppercase tracking-[0.1em] text-[#595651]">
                    {product.category}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#111111]">
                    {formatInr(product.priceInr)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[#3B3935]">
                    {product.variantStock ? totalStock : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void togglePublishQuick(product)}
                      className={`border px-2 py-0.5 font-mono-tabular text-[10px] uppercase ${
                        status === 'published'
                          ? 'border-[#1F5A34]/40 text-[#1F5A34]'
                          : status === 'archived'
                            ? 'border-[#7A2E2A]/40 text-[#7A2E2A]'
                            : 'border-[#111111]/25 text-[#595651]'
                      }`}
                    >
                      {status}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditor(product)}
                        className="border border-[#111111]/20 p-1.5 text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]"
                        title="Edit product"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveProductAdmin({ ...product, status: 'archived' })
                            .then(() => onChanged(`Archived ${product.name}.`))
                            .catch((err) =>
                              setFormError(
                                err instanceof Error ? err.message : 'Unable to archive product.'
                              )
                            )
                        }
                        className="border border-[#111111]/20 p-1.5 text-[#595651] hover:bg-[#111111] hover:text-[#F2F0EB]"
                        title="Archive product"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(product)}
                        className="border border-[#7A2E2A]/30 p-1.5 text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
                        title="Delete product"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-[#595651]">
                  No products match the current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Slide-Over Drawer */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isNew ? 'Create product' : `Edit ${editing.name}`}
          className="fixed inset-0 z-50 flex justify-end bg-[#080808]/65 backdrop-blur-sm"
          onClick={() => !saving && setEditing(null)}
        >
          <form
            onSubmit={(e) => void handleSave(e)}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col bg-[#F2F0EB] text-[#111111]"
          >
            <div className="flex items-center justify-between border-b border-[#111111]/12 px-6 py-4">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                  {isNew ? 'New Garment' : 'Edit Garment'}
                </p>
                <h2 className="font-display text-3xl font-bold uppercase leading-none">
                  {editing.name || 'Untitled Product'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 text-[#595651] hover:text-[#111111]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 text-xs">
              {formError && (
                <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-[#7A2E2A]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Product Name *
                  </label>
                  <input
                    required
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        name: e.target.value,
                        ...(isNew ? { id: sanitizeSlug(e.target.value) } : {}),
                      })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    URL ID Slug *
                  </label>
                  <input
                    required
                    disabled={!isNew}
                    value={editing.id}
                    onChange={(e) => setEditing({ ...editing, id: sanitizeSlug(e.target.value) })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    SKU *
                  </label>
                  <input
                    required
                    value={editing.sku}
                    onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Price (INR) *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={editing.priceInr}
                    onChange={(e) =>
                      setEditing({ ...editing, priceInr: Number(e.target.value) })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Category
                  </label>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as ProductCategory })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-3 uppercase outline-none"
                  >
                    <option value="outerwear">Outerwear</option>
                    <option value="hoodies">Hoodies</option>
                    <option value="tees">Essential Tees</option>
                    <option value="trousers">Trousers</option>
                    <option value="footwear">Footwear</option>
                    <option value="accessories">Accessories</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Status
                  </label>
                  <select
                    value={editing.status ?? 'published'}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        status: e.target.value as Product['status'],
                      })
                    }
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-3 uppercase outline-none"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Collection Label
                  </label>
                  <input
                    value={editing.collection}
                    onChange={(e) => setEditing({ ...editing, collection: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Sort Index / Low-Stock Threshold
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      value={editing.index}
                      onChange={(e) => setEditing({ ...editing, index: e.target.value })}
                      className="h-9 w-1/2 border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                      placeholder="01"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editing.lowStockThreshold ?? 5}
                      onChange={(e) =>
                        setEditing({ ...editing, lowStockThreshold: Number(e.target.value) })
                      }
                      className="h-9 w-1/2 border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                      placeholder="5"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Subtitle
                </label>
                <input
                  value={editing.subtitle}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                />
              </div>

              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="mt-1 w-full border border-[#111111]/20 bg-transparent p-3 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    GSM
                  </label>
                  <input
                    value={editing.gsm}
                    onChange={(e) => setEditing({ ...editing, gsm: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Fabric
                  </label>
                  <input
                    value={editing.fabric}
                    onChange={(e) => setEditing({ ...editing, fabric: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Origin
                  </label>
                  <input
                    value={editing.origin}
                    onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
                </div>
              </div>

              {/* Segments & Flags */}
              <div className="flex flex-wrap items-center gap-6 border-y border-[#111111]/10 py-4">
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Segment:
                  </span>
                  {ALL_SEGMENTS.map((seg) => (
                    <label key={seg} className="inline-flex items-center gap-1.5 uppercase">
                      <input
                        type="checkbox"
                        checked={editing.segment.includes(seg)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...editing.segment, seg]
                            : editing.segment.filter((s) => s !== seg);
                          setEditing({ ...editing, segment: next });
                        }}
                      />
                      <span>{seg}</span>
                    </label>
                  ))}
                </div>
                <label className="inline-flex items-center gap-1.5 uppercase">
                  <input
                    type="checkbox"
                    checked={editing.isFeatured}
                    onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                  />
                  <span>Featured</span>
                </label>
                <label className="inline-flex items-center gap-1.5 uppercase">
                  <input
                    type="checkbox"
                    checked={editing.isNewArrival}
                    onChange={(e) => setEditing({ ...editing, isNewArrival: e.target.checked })}
                  />
                  <span>New Arrival</span>
                </label>
              </div>

              {/* Images */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Primary Image
                  </label>
                  <select
                    value={ASSET_LIST.some(([, u]) => u === editing.primaryImage) ? editing.primaryImage : ''}
                    onChange={(e) => e.target.value && setEditing({ ...editing, primaryImage: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2 outline-none"
                  >
                    <option value="">Select Studio Asset or paste URL</option>
                    {ASSET_LIST.map(([k, u]) => (
                      <option key={k} value={u}>{k}</option>
                    ))}
                  </select>
                  <input
                    value={editing.primaryImage}
                    onChange={(e) => setEditing({ ...editing, primaryImage: e.target.value })}
                    className="mt-2 h-8 w-full border border-[#111111]/20 bg-transparent px-2 font-mono-tabular text-[10px]"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Hover / Secondary Image
                  </label>
                  <select
                    value={ASSET_LIST.some(([, u]) => u === editing.hoverImage) ? editing.hoverImage : ''}
                    onChange={(e) => e.target.value && setEditing({ ...editing, hoverImage: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2 outline-none"
                  >
                    <option value="">Select Studio Asset or paste URL</option>
                    {ASSET_LIST.map(([k, u]) => (
                      <option key={k} value={u}>{k}</option>
                    ))}
                  </select>
                  <input
                    value={editing.hoverImage}
                    onChange={(e) => setEditing({ ...editing, hoverImage: e.target.value })}
                    className="mt-2 h-8 w-full border border-[#111111]/20 bg-transparent px-2 font-mono-tabular text-[10px]"
                  />
                </div>
              </div>

              {/* Sizes */}
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Sizes
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ALL_SIZES.map((s) => {
                    const active = editing.sizes.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? editing.sizes.filter((x) => x !== s)
                            : [...editing.sizes, s];
                          setEditing({ ...editing, sizes: next });
                        }}
                        className={`h-8 min-w-12 border px-2 font-mono-tabular text-[11px] ${
                          active
                            ? 'border-[#111111] bg-[#111111] text-[#F2F0EB]'
                            : 'border-[#111111]/20 text-[#595651]'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Colors */}
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Colors
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {editing.colors.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-2 border border-[#111111]/20 px-2.5 py-1"
                    >
                      <span
                        className="h-3 w-3 border border-[#111111]/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                      {editing.colors.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              colors: editing.colors.filter((x) => x.id !== c.id),
                            })
                          }
                          className="text-[#595651] hover:text-[#7A2E2A]"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="Color name (e.g. Ash Grey)"
                    className="h-8 flex-1 border border-[#111111]/20 bg-transparent px-2.5 outline-none"
                  />
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="h-8 w-10 border border-[#111111]/20 bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={handleAddColor}
                    className="h-8 border border-[#111111]/25 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#111111] hover:text-[#F2F0EB]"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Variant Stock Matrix */}
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Initial / Current Variant Stock
                </p>
                <div className="mt-2 space-y-2 border border-[#111111]/12 p-3">
                  {editing.colors.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center gap-2">
                      <span className="w-24 truncate font-medium">{c.name}</span>
                      {editing.sizes.map((s) => {
                        const key = buildVariantKey(c.id, s);
                        return (
                          <label key={key} className="flex items-center gap-1 font-mono-tabular text-[10px]">
                            <span className="text-[#595651]">{s}</span>
                            <input
                              type="number"
                              min={0}
                              value={editing.variantStock?.[key] ?? 0}
                              onChange={(e) =>
                                setEditing({
                                  ...editing,
                                  variantStock: {
                                    ...(editing.variantStock ?? {}),
                                    [key]: Math.max(0, Number(e.target.value)),
                                  },
                                })
                              }
                              className="h-7 w-14 border border-[#111111]/20 bg-transparent px-1.5 text-center"
                            />
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Measurement Note & Per-SKU Size Chart */}
              <div className="space-y-3 border-t border-[#111111]/10 pt-5">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Measurement Note (optional)
                  </label>
                  <input
                    value={editing.measurementNote ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        measurementNote: e.target.value || undefined,
                      })
                    }
                    placeholder="e.g. Flat-garment measurements in cm (tolerance ±1.5 cm)."
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
                </div>
                {editing.sizeChart && editing.sizeChart.length > 0 && (
                  <p className="font-mono-tabular text-[10px] text-[#595651]">
                    Preserving {editing.sizeChart.length} per-SKU cm measurement{' '}
                    {editing.sizeChart.length === 1 ? 'row' : 'rows'} on save.
                  </p>
                )}
              </div>

              {/* Details & Care */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Construction Details (1 per line)
                  </label>
                  <textarea
                    rows={4}
                    value={detailsText}
                    onChange={(e) => setDetailsText(e.target.value)}
                    className="mt-1 w-full border border-[#111111]/20 bg-transparent p-2.5 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Care Instructions (1 per line)
                  </label>
                  <textarea
                    rows={4}
                    value={careText}
                    onChange={(e) => setCareText(e.target.value)}
                    className="mt-1 w-full border border-[#111111]/20 bg-transparent p-2.5 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-3 border-t border-[#111111]/12 px-6 py-4">
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] hover:bg-[#2A2A2A] disabled:opacity-50"
              >
                {saving ? 'Saving…' : isNew ? 'Create Product' : 'Save Changes'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="h-11 border border-[#111111]/25 px-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111]"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Product"
        description={`Permanently delete "${deleteTarget?.name}" (${deleteTarget?.sku}) from Firestore? This cannot be undone. Consider archiving instead to preserve order history context.`}
        confirmLabel="Delete Permanently"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
