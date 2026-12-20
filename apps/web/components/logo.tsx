import Image from 'next/image';

export function Logo({ light = false, width = 126 }: { light?: boolean; width?: number }) {
  return (
    <Image
      src={light ? '/brand/simbio2-light.svg' : '/brand/simbio2.svg'}
      alt="SİMBİO₂"
      width={width}
      height={Math.round(width * 380 / 1282)}
      unoptimized
      loading="eager"
    />
  );
}
