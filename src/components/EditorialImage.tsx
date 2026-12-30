import { useEffect, useRef, useState } from 'react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  objectPosition?: string;
  scale?: number;
  monochrome?: boolean;
  filterClass?: string;
  fit?: 'cover' | 'contain';
  priority?: boolean;
}

export function EditorialImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  objectPosition = '50% 25%',
  scale = 1,
  monochrome = false,
  filterClass = '',
  fit = 'cover',
  priority = false,
}: EditorialImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-[#161616] ${className}`}>
      {!failed && !loaded && (
        <div
          aria-hidden="true"
          className="vanta-shimmer pointer-events-none absolute inset-0 bg-[#181818]"
        />
      )}
      {!failed ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : undefined}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{
            objectPosition,
            transform: scale !== 1 ? `scale(${scale})` : undefined,
          }}
          className={`h-full w-full ${
            fit === 'contain' ? 'object-contain' : 'object-cover'
          } transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            priority || loaded ? 'opacity-100' : 'opacity-0'
          } ${monochrome ? 'grayscale contrast-[1.08]' : ''} ${filterClass} ${imgClassName}`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1C1C1C] via-[#121212] to-[#080808] p-6 text-center">
          <span className="font-display text-3xl font-bold tracking-[0.14em] text-[#F2F0EB]/60">
            VANTA
          </span>
          <span className="mt-2 text-xs uppercase tracking-[0.2em] text-[#B6B0A7]/70">
            {alt}
          </span>
        </div>
      )}
    </div>
  );
}
