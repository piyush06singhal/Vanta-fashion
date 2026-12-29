import { FormEvent, useState } from 'react';
import { Edit3, X } from 'lucide-react';
import { CampaignRecord } from '../../data/campaigns';
import { CAMPAIGN_ASSETS } from '../../data/catalog';
import { Product } from '../../types';
import { saveCampaignAdmin } from '../../lib/adminStore';

interface AdminCampaignsProps {
  campaigns: CampaignRecord[];
  products: Product[];
  onChanged: (msg: string) => Promise<void>;
}

const ASSET_LIST = Object.entries(CAMPAIGN_ASSETS);

export function AdminCampaigns({
  campaigns,
  products,
  onChanged,
}: AdminCampaignsProps) {
  const [editing, setEditing] = useState<CampaignRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await saveCampaignAdmin(editing);
      setEditing(null);
      await onChanged(`Saved campaign "${editing.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save campaign.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="border-b border-[#111111]/12 pb-4 text-xs text-[#595651]">
        Update editorial campaign copy, hero imagery, publication state, and featured garments reflected on the Lookbook &amp; Campaign pages.
      </p>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {campaigns.map((camp) => (
          <div key={camp.slug} className="border border-[#111111]/12 bg-[#F2F0EB]">
            <div className="aspect-[16/9] overflow-hidden bg-[#111111]">
              <img
                src={camp.heroImage}
                alt={camp.title}
                className="h-full w-full object-cover"
                style={{ objectPosition: camp.heroObjectPosition }}
              />
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
                    {camp.season} · #{camp.number}
                  </p>
                  <h3 className="mt-1 font-display text-3xl font-bold uppercase leading-none">
                    {camp.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setEditing({ ...camp, published: camp.published !== false });
                  }}
                  className="border border-[#111111]/20 p-2 hover:bg-[#111111] hover:text-[#F2F0EB]"
                  title="Edit campaign"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-2 text-xs text-[#3B3935]">{camp.subtitle}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#111111]/10 pt-3 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#595651]">
                <span>{camp.productIds.length} linked products</span>
                <span>{camp.published !== false ? 'Published' : 'Hidden'}</span>
              </div>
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
                Edit Campaign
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
                  Campaign Title
                </label>
                <input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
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
                <div>
                  <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                    Location
                  </label>
                  <input
                    value={editing.location}
                    onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                    className="mt-1 h-9 w-full border border-[#111111]/20 bg-transparent px-3 outline-none"
                  />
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
                  Editorial Summary
                </label>
                <textarea
                  rows={4}
                  value={editing.summary}
                  onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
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
                  checked={editing.published !== false}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                />
                <span>Published in Lookbook Archive</span>
              </label>

              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
                  Associated Products ({editing.productIds.length})
                </p>
                <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto border border-[#111111]/12 p-3">
                  {products.map((p) => (
                    <label key={p.id} className="flex items-center gap-2.5 py-1">
                      <input
                        type="checkbox"
                        checked={editing.productIds.includes(p.id)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...editing.productIds, p.id]
                            : editing.productIds.filter((id) => id !== p.id);
                          setEditing({ ...editing, productIds: next });
                        }}
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3 border-t border-[#111111]/12 px-6 py-4">
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB]"
              >
                {saving ? 'Saving…' : 'Save Campaign'}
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
    </div>
  );
}
