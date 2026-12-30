import { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCw } from 'lucide-react';

interface TurntableViewerProps {
  frames: string[];
  productName: string;
  filterClass?: string;
}

/**
 * Authentic multi-angle 360° turntable viewer.
 * Only renders when a product provides >= 8 real photographed angle frames.
 * Never simulates 360° rotation from a single static image.
 */
export function TurntableViewer({ frames, productName, filterClass = '' }: TurntableViewerProps) {
  const [frameIdx, setFrameIdx] = useState(0);
  const [loadedCount, setLoadedCount] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const dragStartXRef = useRef<number | null>(null);
  const startFrameRef = useRef(0);

  useEffect(() => {
    setFrameIdx(0);
    setLoadedCount(0);
    setLoadFailed(false);
    let cancelled = false;
    frames.forEach((src) => {
      const img = new Image();
      img.onload = () => {
        if (!cancelled) setLoadedCount((c) => c + 1);
      };
      img.onerror = () => {
        if (!cancelled) setLoadFailed(true);
      };
      img.src = src;
    });
    return () => {
      cancelled = true;
    };
  }, [frames]);

  if (frames.length < 8 || loadFailed) return null;

  const ready = loadedCount >= Math.min(frames.length, 4);

  const handlePointerDown = (clientX: number) => {
    dragStartXRef.current = clientX;
    startFrameRef.current = frameIdx;
  };

  const handlePointerMove = (clientX: number) => {
    if (dragStartXRef.current === null) return;
    const dx = clientX - dragStartXRef.current;
    const deltaFrames = Math.round(dx / 14);
    const next = (startFrameRef.current + deltaFrames) % frames.length;
    setFrameIdx(next < 0 ? next + frames.length : next);
  };

  const handlePointerEnd = () => {
    dragStartXRef.current = null;
  };

  return (
    <div className="mb-10 border border-[#111111]/15 bg-[#DDD9D0]">
      <div className="flex items-center justify-between border-b border-[#111111]/14 bg-[#EAE6DE] px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#4B4742]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111]">
          <RotateCw className="h-3.5 w-3.5" />
          <span>360° Studio Turntable</span>
        </span>
        <span className="font-mono-tabular">
          {Math.round((frameIdx / frames.length) * 360)}° · {String(frameIdx + 1).padStart(2, '0')} / {String(frames.length).padStart(2, '0')}
        </span>
      </div>

      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePointerDown(e.clientX);
        }}
        onPointerMove={(e) => handlePointerMove(e.clientX)}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="relative aspect-[3/4] w-full cursor-grab select-none overflow-hidden active:cursor-grabbing touch-none"
      >
        {!ready ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[#595651]">
            <Loader2 className="h-5 w-5 animate-spin text-[#111111]" />
            <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em]">
              Loading studio angles ({loadedCount}/{frames.length})…
            </span>
          </div>
        ) : (
          <img
            src={frames[frameIdx]}
            alt={`${productName} — angle ${frameIdx + 1}`}
            draggable={false}
            className={`h-full w-full object-cover object-top ${filterClass}`}
          />
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-[#111111]/14 bg-[#EAE6DE] px-4 py-3">
        <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#4B4742]">
          Drag or slide
        </span>
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={frameIdx}
          onChange={(e) => setFrameIdx(Number(e.target.value))}
          aria-label={`Rotate ${productName} 360 degree view`}
          className="h-2 flex-1 cursor-pointer accent-[#111111]"
        />
      </div>
    </div>
  );
}
