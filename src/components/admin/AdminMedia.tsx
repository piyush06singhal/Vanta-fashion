import { useState } from 'react';
import { Check, Copy, HardDriveUpload } from 'lucide-react';
import { CAMPAIGN_ASSETS } from '../../data/catalog';
import { isValidImageUrl } from '../../lib/adminStore';

export function AdminMedia() {
  const [customUrl, setCustomUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const assetEntries = Object.entries(CAMPAIGN_ASSETS);

  const handleCopy = (key: string, url: string) => {
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopiedKey(key);
        window.setTimeout(() => setCopiedKey(null), 1800);
      })
      .catch(() => undefined);
  };

  const handleValidatePreview = () => {
    const trimmed = customUrl.trim();
    if (!isValidImageUrl(trimmed)) {
      setError('Enter a valid HTTPS image URL or bundled /src/assets/images/ path.');
      setPreviewUrl(null);
      return;
    }
    setError(null);
    setPreviewUrl(trimmed);
  };

  return (
    <div className="space-y-8">
      {/* Honest Storage Integration Boundary */}
      <div className="border border-[#111111]/20 bg-[#080808] p-6 text-[#F2F0EB]">
        <div className="flex items-start gap-3">
          <HardDriveUpload className="mt-0.5 h-4 w-4 shrink-0 text-[#B6B0A7]" />
          <div>
            <h2 className="font-display text-2xl font-bold uppercase leading-none">
              Direct File Uploads Require Firebase Storage Rules
            </h2>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#CFC9BF]">
              This project currently provisions Firebase Auth and Firestore without deployed Firebase Storage upload rules. Until Storage rules and SDK upload handlers are enabled, manage product and campaign imagery using the verified studio assets below or validated external HTTPS URLs.
            </p>
          </div>
        </div>
      </div>

      {/* HTTPS Image URL Validator */}
      <section className="border border-[#111111]/12 p-6">
        <h3 className="font-display text-2xl font-bold uppercase leading-none">
          Validate External Image URL
        </h3>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://cdn.example.com/vanta/coat-front.jpg"
            className="h-10 flex-1 border border-[#111111]/20 bg-transparent px-3 text-sm text-[#111111] outline-none focus:border-[#111111]"
          />
          <button
            type="button"
            onClick={handleValidatePreview}
            className="h-10 bg-[#111111] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] hover:bg-[#2A2A2A]"
          >
            Preview URL
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-[#7A2E2A]">{error}</p>}
        {previewUrl && (
          <div className="mt-5 flex flex-col gap-4 border-t border-[#111111]/10 pt-5 sm:flex-row sm:items-start">
            <img
              src={previewUrl}
              alt="Validated preview"
              className="h-44 w-36 border border-[#111111]/12 object-cover"
              onError={() => setError('Image failed to load from that URL.')}
            />
            <div className="space-y-2 text-xs">
              <p className="font-mono-tabular uppercase tracking-[0.14em] text-[#1F5A34]">
                URL Format Validated
              </p>
              <p className="break-all text-[#3B3935]">{previewUrl}</p>
              <button
                type="button"
                onClick={() => handleCopy('custom', previewUrl)}
                className="inline-flex h-8 items-center gap-1.5 border border-[#111111]/25 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] hover:bg-[#111111] hover:text-[#F2F0EB]"
              >
                {copiedKey === 'custom' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedKey === 'custom' ? 'Copied' : 'Copy Path'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Studio Asset Library */}
      <section>
        <div className="mb-4 flex items-end justify-between border-b border-[#111111]/12 pb-3">
          <h3 className="font-display text-2xl font-bold uppercase leading-none">
            Bundled Studio Assets ({assetEntries.length})
          </h3>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#595651]">
            /src/assets/images/
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {assetEntries.map(([key, url]) => (
            <div key={key} className="border border-[#111111]/12 bg-[#F2F0EB]">
              <div className="aspect-[3/4] overflow-hidden bg-[#141414]">
                <img
                  src={url}
                  alt={key}
                  className="h-full w-full object-cover object-top"
                  loading="lazy"
                />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#111111]/10 p-3">
                <span className="truncate font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#111111]">
                  {key}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(key, url)}
                  className="shrink-0 border border-[#111111]/20 p-1.5 text-[#111111] hover:bg-[#111111] hover:text-[#F2F0EB]"
                  title="Copy asset path"
                >
                  {copiedKey === key ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
