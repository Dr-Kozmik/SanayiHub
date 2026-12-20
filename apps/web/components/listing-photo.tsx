import Image from 'next/image';
import type { Listing } from '@/lib/types';
import { Icon } from './icons';

const catalog: Record<string, { file: string; alt: string }> = {
  Metal: { file: 'metal', alt: 'Alüminyum levhalar ve profiller' },
  Ambalaj: { file: 'palet', alt: 'İstiflenmiş ahşap paletler' },
  Plastik: {
    file: 'plastik',
    alt: 'Ayrıştırılmış plastik kırpık ve granüller',
  },
  Kompozit: { file: 'elyaf', alt: 'Dokuma cam elyaf ruloları' },
};

export function ListingPhoto({
  listing,
  detail = false,
}: {
  listing: Listing;
  detail?: boolean;
}) {
  const image = listing.origin === 'DEMO' && catalog[listing.material.category];
  if (!image && detail) return null;
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#edf3fc] to-[#e3e9f1] ${detail ? 'mb-4 rounded-lg' : ''} aspect-[2/1]`}
    >
      {image ? (
        <>
          <Image
            src={`/catalog/${image.file}.webp`}
            alt={image.alt}
            fill
            sizes={
              detail
                ? '(min-width: 1024px) 50vw, 100vw'
                : '(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw'
            }
            className="object-cover"
          />
          <span className="absolute bottom-2 right-2 rounded-md bg-[#0a1324]/85 px-2 py-1 text-[11px] font-medium text-white">
            Örnek görsel
          </span>
        </>
      ) : (
        <span
          aria-hidden
          className="absolute inset-0 grid place-items-center text-slate-400"
        >
          <Icon name="layers" size={40} />
        </span>
      )}
    </div>
  );
}
