import { FormEvent, useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import {
  GarmentSize,
  InventoryAdjustmentReason,
  InventoryLogEntry,
  Product,
  StoreSettings,
} from '../../types';
import {
  adjustVariantInventory,
  buildVariantKey,
} from '../../lib/adminStore';

interface AdminInventoryProps {
  products: Product[];
  inventoryLogs: InventoryLogEntry[];
  settings: StoreSettings;
  isLiveCatalog: boolean;
  seeding?: boolean;
  onSeedBaseline?: () => void;
  onChanged: (msg: string) => Promise<void>;
}

interface VariantRow {
  productId: string;
  productName: string;
  sku: string;
  colorId: string;
  colorName: string;
  size: GarmentSize;
  stock: number;
  threshold: number;
  key: string;
}

export function AdminInventory({
  products,
  inventoryLogs,
  settings,
  isLiveCatalog,
  seeding = false,
  onSeedBaseline,
  onChanged,
}: AdminInventoryProps) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [selected, setSelected] = useState<VariantRow | null>(null);
  const [delta, setDelta] = useState<string>('5');
  const [reason, setReason] = useState<InventoryAdjustmentReason>('restock');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, saving]);

  const rows = useMemo<VariantRow[]>(() => {
    const out: VariantRow[] = [];
    for (const p of products) {
      if (p.status === 'archived') continue;
      const threshold = p.lowStockThreshold ?? settings.lowStockDefaultThreshold;
      for (const c of p.colors) {
        for (const s of p.sizes) {
          const vKey = buildVariantKey(c.id, s);
          const stock = p.variantStock ? Math.max(0, Number(p.variantStock[vKey] ?? 0)) : 0;
          out.push({
            productId: p.id,
            productName: p.name,
            sku: p.sku,
            colorId: c.id,
            colorName: c.name,
            size: s,
            stock,
            threshold,
            key: `${p.id}__${vKey}`,
          });
        }
      }
    }
    return out;
  }, [products, settings.lowStockDefaultThreshold]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (stockFilter === 'out' && r.stock !== 0) return false;
      if (stockFilter === 'low' && !(r.stock > 0 && r.stock <= r.threshold)) return false;
      if (!q) return true;
      return (
        r.sku.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.colorName.toLowerCase().includes(q) ||
        r.size.toLowerCase().includes(q)
      );
    });
  }, [rows, search, stockFilter]);

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const numericDelta = Math.round(Number(delta));
    if (!Number.isFinite(numericDelta) || numericDelta === 0) {
      setError('Enter a non-zero integer adjustment (e.g. 10 or -3).');
      return;
    }
    if (selected.stock + numericDelta < 0) {
      setError(`Cannot deduct ${Math.abs(numericDelta)} units when only ${selected.stock} are available.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await adjustVariantInventory({
        productId: selected.productId,
        colorId: selected.colorId,
        size: selected.size,
        delta: numericDelta,
        reason,
        note: note.trim() || undefined,
      });
      setSelected(null);
      setNote('');
      await onChanged(
        `${selected.sku} (${selected.colorName}/${selected.size}) updated: ${res.previousStock} → ${res.newStock}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {!isLiveCatalog && (
        <div className="flex flex-col justify-between gap-3 border border-[#111111]/25 bg-[#080808] px-5 py-4 text-xs text-[#E4DFD6] sm:flex-row sm:items-center">
          <span>
            Stock tracking requires seeding the Archive 04 baseline catalog to Firestore. Adjustments use atomic Firestore transactions and write an immutable audit log entry.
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

      <div className="flex flex-wrap items-center gap-2.5 border-b border-[#111111]/14 pb-5">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search SKU, garment, color, or size…"
          className="h-10 min-w-[220px] flex-1 border border-[#111111]/25 bg-transparent px-3.5 text-sm text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
        />
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as 'all' | 'low' | 'out')}
          className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-xs uppercase tracking-[0.14em] text-[#111111] outline-none"
        >
          <option value="all">All Stock ({rows.length})</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
        {(search || stockFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStockFilter('all');
            }}
            className="h-10 border border-[#111111]/25 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#4B4742] hover:border-[#111111] hover:text-[#111111]"
          >
            Reset
          </button>
        )}
      </div>

      <div className="overflow-x-auto border border-[#111111]/12">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Garment</th>
              <th className="px-4 py-3">Variant</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3">State</th>
              <th className="px-4 py-3 text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/8">
            {filtered.slice(0, 120).map((row) => {
              const out = row.stock === 0;
              const low = !out && row.stock <= row.threshold;
              return (
                <tr key={row.key}>
                  <td className="px-4 py-2.5 font-mono-tabular text-[#3B3935]">{row.sku}</td>
                  <td className="px-4 py-2.5 font-medium text-[#111111]">{row.productName}</td>
                  <td className="px-4 py-2.5 text-[#595651]">
                    {row.colorName} / <span className="font-mono-tabular">{row.size}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-[#111111]">
                    {isLiveCatalog ? row.stock : '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    {!isLiveCatalog ? (
                      <span className="font-mono-tabular text-[10px] text-[#595651]">Unseeded</span>
                    ) : out ? (
                      <span className="border border-[#7A2E2A]/40 px-2 py-0.5 font-mono-tabular text-[10px] uppercase text-[#7A2E2A]">
                        Out of stock
                      </span>
                    ) : low ? (
                      <span className="border border-[#8F5A12]/40 px-2 py-0.5 font-mono-tabular text-[10px] uppercase text-[#8F5A12]">
                        Low stock
                      </span>
                    ) : (
                      <span className="border border-[#1F5A34]/35 px-2 py-0.5 font-mono-tabular text-[10px] uppercase text-[#1F5A34]">
                        Healthy
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={!isLiveCatalog}
                      onClick={() => {
                        setError(null);
                        setSelected(row);
                        setDelta('5');
                      }}
                      className="inline-flex h-7 items-center gap-1.5 border border-[#111111]/20 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#111111] hover:text-[#F2F0EB] disabled:opacity-40"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Adjust</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Movement History */}
      <section>
        <h2 className="mb-3 font-display text-2xl font-bold uppercase leading-none">
          Immutable Inventory Movement History
        </h2>
        {inventoryLogs.length === 0 ? (
          <div className="border border-[#111111]/12 py-10 text-center text-xs text-[#595651]">
            No inventory movements recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#111111]/12">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">SKU / Variant</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5 text-right">Change</th>
                  <th className="px-4 py-2.5 text-right">Result</th>
                  <th className="px-4 py-2.5">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {inventoryLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono-tabular text-[11px] text-[#595651]">
                      {log.createdAt || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono-tabular font-medium">{log.sku}</span>{' '}
                      <span className="text-[#595651]">
                        ({log.colorId}/{log.size})
                      </span>
                      {log.note && <p className="text-[11px] text-[#595651]">{log.note}</p>}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[10px] uppercase">
                      {log.reason}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono-tabular font-semibold ${
                        log.delta >= 0 ? 'text-[#1F5A34]' : 'text-[#7A2E2A]'
                      }`}
                    >
                      {log.delta >= 0 ? `+${log.delta}` : log.delta}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular">
                      {log.previousStock} → {log.newStock}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[11px] text-[#595651]">
                      {log.actorEmail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Adjustment Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Adjust stock for ${selected.sku}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/70 p-4 backdrop-blur-sm"
          onClick={() => !saving && setSelected(null)}
        >
          <form
            onSubmit={(e) => void handleAdjust(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md border border-[#111111]/20 bg-[#F2F0EB] p-7 text-xs"
          >
            <div className="flex items-start justify-between border-b border-[#111111]/12 pb-3">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                  {selected.sku} · {selected.colorName}/{selected.size}
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold uppercase leading-none">
                  Adjust Variant Stock
                </h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mt-4 border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-3 py-2 text-[#7A2E2A]">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <p className="font-mono-tabular text-[#3B3935]">
                Current stock: <strong>{selected.stock}</strong> units
              </p>
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Adjustment Delta (+ add / - deduct)
                </label>
                <input
                  type="number"
                  required
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                />
              </div>
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Reason
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as InventoryAdjustmentReason)}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-3 uppercase outline-none"
                >
                  <option value="restock">Restock</option>
                  <option value="order-fulfillment">Order Fulfillment</option>
                  <option value="return">Customer Return</option>
                  <option value="damaged">Damaged / Write-off</option>
                  <option value="audit-correction">Audit Correction</option>
                </select>
              </div>
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Audit Note (Optional)
                </label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="PO number or warehouse batch"
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="h-10 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]"
              >
                {saving ? 'Applying…' : 'Commit Adjustment'}
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-10 border border-[#111111]/25 px-4 text-[11px] font-semibold uppercase tracking-[0.18em]"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
