import { useRef, useState } from 'react';
import { Columns2, Download, SlidersHorizontal, Trash2 } from 'lucide-react';

interface TryOnComparisonProps {
  originalPhotoUrl: string;
  generatedImageUrl: string;
  garmentImageUrl: string;
  garmentName: string;
  colorName: string;
  onRemoveResult: () => void;
}

type CompareMode = 'slider' | 'side-by-side' | 'original' | 'preview' | 'garment';

export function TryOnComparison({
  originalPhotoUrl,
  generatedImageUrl,
  garmentImageUrl,
  garmentName,
  colorName,
  onRemoveResult,
}: TryOnComparisonProps) {
  const [mode, setMode] = useState<CompareMode>('slider');
  const [splitPct, setSplitPct] = useState(50);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateSplitFromClientX = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(0, Math.min(100, pct)));
  };

  const handleDownload = () => {
    const slug = `${garmentName}-${colorName}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = generatedImageUrl;
    a.download = `vanta-virtual-preview-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2F0EB]/14 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'slider' as const, label: 'Slider', icon: SlidersHorizontal },
            { id: 'side-by-side' as const, label: 'Side by Side', icon: Columns2 },
            { id: 'original' as const, label: 'Original' },
            { id: 'preview' as const, label: 'Virtual Preview' },
            { id: 'garment' as const, label: 'Garment' },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex h-9 items-center gap-1.5 border px-3 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                  active
                    ? 'border-[#F2F0EB] bg-[#F2F0EB] text-[#080808]'
                    : 'border-[#F2F0EB]/20 text-[#CFC9BF] hover:border-[#F2F0EB]/60 hover:text-[#F2F0EB]'
                }`}
              >
                {Icon && <Icon className="h-3 w-3" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-8 items-center gap-1.5 border border-[#F2F0EB]/30 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
          >
            <Download className="h-3 w-3" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={onRemoveResult}
            className="inline-flex h-8 items-center gap-1.5 border border-[#F2F0EB]/20 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B6B0A7] transition-colors hover:border-[#F2F0EB]/60 hover:text-[#F2F0EB]"
          >
            <Trash2 className="h-3 w-3" />
            <span>Remove</span>
          </button>
        </div>
      </div>

      {mode === 'slider' && (
        <div className="space-y-2.5">
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSplitFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              updateSplitFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            className="relative mx-auto aspect-[3/4] max-h-[58vh] w-full max-w-md cursor-ew-resize select-none overflow-hidden border border-[#F2F0EB]/16 bg-[#111111] touch-none"
          >
            <img
              src={generatedImageUrl}
              alt={`${garmentName} virtual preview`}
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            />
            <div
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              className="pointer-events-none absolute inset-0"
            >
              <img
                src={originalPhotoUrl}
                alt="Original uploaded photo"
                draggable={false}
                className="h-full w-full object-contain"
              />
            </div>

            <div
              style={{ left: `${splitPct}%` }}
              className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-[#F2F0EB]"
            >
              <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-[#F2F0EB] bg-[#080808]/90 text-[10px] font-mono-tabular text-[#F2F0EB]">
                ⇄
              </div>
            </div>

            <span className="pointer-events-none absolute left-3 top-3 border border-[#F2F0EB]/22 bg-[#080808]/88 px-2.5 py-1 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#F2F0EB]">
              Original
            </span>
            <span className="pointer-events-none absolute right-3 top-3 border border-[#F2F0EB]/22 bg-[#080808]/88 px-2.5 py-1 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#F2F0EB]">
              Virtual Preview
            </span>
          </div>

          <div className="mx-auto flex max-w-md items-center gap-3">
            <span className="font-mono-tabular text-[10px] uppercase text-[#C4BEB4]">Before</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(splitPct)}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Compare original photo and virtual try-on preview"
              className="h-2 flex-1 cursor-pointer accent-[#F2F0EB]"
            />
            <span className="font-mono-tabular text-[10px] uppercase text-[#C4BEB4]">After</span>
          </div>
        </div>
      )}

      {mode === 'side-by-side' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <figure className="space-y-2">
            <div className="aspect-[3/4] w-full overflow-hidden border border-[#F2F0EB]/14 bg-[#111111]">
              <img src={originalPhotoUrl} alt="Original uploaded photo" className="h-full w-full object-contain" />
            </div>
            <figcaption className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#B6B0A7]">
              Original Photograph
            </figcaption>
          </figure>
          <figure className="space-y-2">
            <div className="aspect-[3/4] w-full overflow-hidden border border-[#F2F0EB]/14 bg-[#111111]">
              <img src={generatedImageUrl} alt={`${garmentName} virtual preview`} className="h-full w-full object-contain" />
            </div>
            <figcaption className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#F2F0EB]">
              AI Virtual Preview · {colorName}
            </figcaption>
          </figure>
        </div>
      )}

      {mode === 'original' && (
        <div className="mx-auto aspect-[3/4] max-h-[58vh] w-full max-w-md overflow-hidden border border-[#F2F0EB]/14 bg-[#111111]">
          <img src={originalPhotoUrl} alt="Original uploaded photo" className="h-full w-full object-contain" />
        </div>
      )}

      {mode === 'preview' && (
        <div className="mx-auto aspect-[3/4] max-h-[58vh] w-full max-w-md overflow-hidden border border-[#F2F0EB]/14 bg-[#111111]">
          <img src={generatedImageUrl} alt={`${garmentName} virtual preview`} className="h-full w-full object-contain" />
        </div>
      )}

      {mode === 'garment' && (
        <div className="mx-auto aspect-[3/4] max-h-[58vh] w-full max-w-md overflow-hidden border border-[#F2F0EB]/14 bg-[#111111]">
          <img src={garmentImageUrl} alt={`${garmentName} studio reference`} className="h-full w-full object-contain" />
        </div>
      )}

      <p className="border-t border-[#F2F0EB]/12 pt-3 text-[11px] leading-relaxed text-[#B6B0A7]">
        <strong className="text-[#F2F0EB]">Virtual Preview Notice:</strong> AI-generated imagery is an approximate visual guide and does not guarantee exact real-world garment fit, fabric drape, shade, or sizing. Consult the Size Guide measurements in cm before ordering.
      </p>
    </div>
  );
}
