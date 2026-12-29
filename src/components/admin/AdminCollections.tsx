import { FormEvent, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2, X } from 'lucide-react';
import { CAMPAIGN_ASSETS } from '../../data/catalog';
import { Product, StoreCollection } from '../../types';
import {
  deleteCollectionAdmin,
  sanitizeSlug,
  saveCollectionAdmin,
} from '../../lib/adminStore';
import { AdminConfirmModal } from './AdminConfirmModal';

interface AdminCollectionsProps {
  collections: StoreCollection[];
  products: Product[];
  onChanged: (msg: string) => Promise<void>;
}

const ASSET_LIST = Object.entries(CAMPAIGN_ASSETS);

export function AdminCollections({
  collections,
  products,
  onChanged,
}: AdminCollectionsProps) {
  const [editing, setEditing] = useState<StoreCollection | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StoreCollection | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openNew = () => {
    setError(null);
    setEditing({
      id: '',
      slug: '',
      name: '',
      season: 'AW26',
      description: '',
      heroImage: CAMPAIGN_ASSETS.lookbookWide,
      productIds: [],
      sortOrder: collections.length,
      published: true,
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) {
      setError('Collection name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const slug = sanitizeSlug(editing.slug || editing.name);
      await saveCollectionAdmin({
        ...editing,
        id: editing.id || slug,
        slug,
      });
      setEditing(null);
      await onChanged(`Saved collection "${editing.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save collection.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const targetIndex = index + dir;
    if (targetIndex < 0 || targetIndex >= collections.length) return;
    const current = collections[index];
    const swap = collections[targetIndex];
    try {
      await Promise.all([
        saveCollectionAdmin({ ...current, sortOrder: targetIndex }),
        saveCollectionAdmin({ ...swap, sortOrder: index }),
      ]);
      await onChanged('Collection order updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reorder collections.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCollectionAdmin(deleteTarget.id, deleteTarget.name);
      setDeleteTarget(null);
      await onChanged(`Deleted collection "${deleteTarget.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete collection.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && !editing && (
        <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-xs text-[#7A2E2A]">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between border-b border-[#111111]/12 pb-4">
        <p className="text-xs text-[#595651]">
          Manage editorial collection groupings, ordering, and linked storefront products.
        </p>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 items-center gap-2 bg-[#111111] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#2A2A2A]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Collection</span>
        </button>
      </div>

      <div className="divide-y divide-[#111111]/12 border border-[#111111]/12">
        {collections.map((col, idx) => (
          <div
            key={col.id}
            className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4">
              <img
                src={col.heroImage}
                alt={col.name}
                className="h-16 w-24 shrink-0 border border-[#111111]/12 object-cover"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl font-bold uppercase leading-none">
                    {col.name}
                  </h3>
                  <span
                    className={`border px-2 py-0.5 font-mono-tabular text-[10px] uppercase ${
                      col.published
                        ? 'border-[#1F5A34]/40 text-[#1F5A34]'
                        : 'border-[#111111]/25 text-[#595651]'
                    }`}
                  >
                    {col.published ? 'Published' : 'Hidden'}
                  </span>
                </div>
                <p className="mt-1 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                  {col.season} · /{col.slug} · {col.productIds.length} products
                </p>
                <p className="mt-1.5 max-w-xl text-xs text-[#3B3935]">{col.description}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => void handleMove(idx, -1)}
                className="border border-[#111111]/20 p-2 disabled:opacity-30"
                title="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === collections.length - 1}
                onClick={() => void handleMove(idx, 1)}
                className="border border-[#111111]/20 p-2 disabled:opacity-30"
                title="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setEditing({ ...col });
                }}
                className="border border-[#111111]/20 p-2 hover:bg-[#111111] hover:text-[#F2F0EB]"
                title="Edit collection"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(col)}
                className="border border-[#7A2E2A]/30 p-2 text-[#7A2E2A] hover:bg-[#7A2E2A] hover:text-[#F2F0EB]"
                title="Delete collection"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#080808]/65 backdrop-blur-sm"
          onClick={() => !saving && setEditing(null)}
        >
          <form
            onSubmit={(e) => void handleSave(e)}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col bg-[#F2F0EB] text-[#111111]"
          >
            <div className="flex items-center justify-between border-b border-[#111111]/12 px-6 py-4">
              <h2 className="font-display text-3xl font-bold uppercase leading-none">
                {editing.id ? 'Edit Collection' : 'New Collection'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6 text-xs">
              {error && (
                <div className="border border-[#7A2E2A]/40 bg-[#7A2E2A]/10 px-4 py-3 text-[#7A2E2A]">
                  {error}
                </div>
              )}
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Name *
                </label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Slug
                  </label>
                  <input
                    value={editing.slug}
                    onChange={(e) => setEditing({ ...editing, slug: sanitizeSlug(e.target.value) })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 font-mono-tabular outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Season
                  </label>
                  <input
                    value={editing.season}
                    onChange={(e) => setEditing({ ...editing, season: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
                </div>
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
              <div>
                <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Hero Image
                </label>
                <select
                  value={ASSET_LIST.some(([, u]) => u === editing.heroImage) ? editing.heroImage : ''}
                  onChange={(e) => e.target.value && setEditing({ ...editing, heroImage: e.target.value })}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-[#F2F0EB] px-2 outline-none"
                >
                  <option value="">Choose Studio Asset</option>
                  {ASSET_LIST.map(([k, u]) => (
                    <option key={k} value={u}>{k}</option>
                  ))}
                </select>
                <input
                  value={editing.heroImage}
                  onChange={(e) => setEditing({ ...editing, heroImage: e.target.value })}
                  className="mt-2 h-8 w-full border border-[#111111]/20 bg-transparent px-2 font-mono-tabular text-[10px]"
                />
              </div>
              <label className="inline-flex items-center gap-2 uppercase tracking-[0.12em]">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                />
                <span>Published on storefront</span>
              </label>

              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Assigned Products ({editing.productIds.length})
                </p>
                <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto border border-[#111111]/12 p-3">
                  {products.map((p) => {
                    const checked = editing.productIds.includes(p.id);
                    return (
                      <label key={p.id} className="flex items-center gap-2.5 py-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...editing.productIds, p.id]
                              : editing.productIds.filter((id) => id !== p.id);
                            setEditing({ ...editing, productIds: next });
                          }}
                        />
                        <span className="font-medium">{p.name}</span>
                        <span className="font-mono-tabular text-[10px] text-[#595651]">
                          {p.sku}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex gap-3 border-t border-[#111111]/12 px-6 py-4">
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB]"
              >
                {saving ? 'Saving…' : 'Save Collection'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-11 border border-[#111111]/25 px-6 text-[11px] font-semibold uppercase tracking-[0.2em]"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Collection"
        description={`Remove collection "${deleteTarget?.name}"? Linked products will remain in the catalog.`}
        confirmLabel="Delete Collection"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
