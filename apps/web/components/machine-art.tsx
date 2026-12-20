import { Fragment } from 'react';

const tones: Record<string, string> = {
  CNC: '#158479',
  LASER: '#d96036',
  PAINT: '#8b67b7',
  TEST: '#3575ac',
  CRANE: '#d79520',
  STORAGE: '#bc7242',
  OTHER: '#397d95',
};

export function MachineArt({ kind }: { kind: string }) {
  const accent = tones[kind] ?? tones.OTHER;
  const ink = '#284452',
    shell = '#e1ebec',
    steel = '#98b2ba';
  const pt = (x: number, y: number, z: number) =>
    [91 + x - y * 0.8, 46 + x * 0.23 + y * 0.42 - z].join(',');
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color = steel,
  ) {
    const a = pt(x, y, z + h),
      b = pt(x + w, y, z + h),
      c = pt(x + w, y + d, z + h),
      e = pt(x, y + d, z + h);
    return (
      <g fill={color}>
        <polygon points={[a, b, c, e].join(' ')} />
        <polygon fill="#fff" opacity=".34" points={[a, b, c, e].join(' ')} />
        <polygon
          points={[e, c, pt(x + w, y + d, z), pt(x, y + d, z)].join(' ')}
        />
        <polygon points={[a, e, pt(x, y + d, z), pt(x, y, z)].join(' ')} />
        <polygon
          fill="#0c2331"
          opacity=".26"
          points={[a, e, pt(x, y + d, z), pt(x, y, z)].join(' ')}
        />
      </g>
    );
  }
  return (
    <svg viewBox="0 0 275 114" aria-hidden className="h-full w-full">
      <g stroke={accent} strokeWidth=".5" opacity=".18">
        {Array.from({ length: 24 }, (_, i) => (
          <Fragment key={i}>
            <path d={`M${i * 24 - 280} 0l495 114`} />
            <path d={`M${i * 24} 0l-217 114`} />
          </Fragment>
        ))}
      </g>
      <g transform="translate(24 20) scale(.82)">
        <g opacity=".14">{box(-9, -2, 0, 147, 67, 1, ink)}</g>
        {kind === 'CRANE' ? (
          <>
            {[0, 120].map((x) => (
              <Fragment key={x}>
                {box(x, 0, 0, 9, 54, 5, ink)}
                {box(x, 20, 5, 8, 9, 54, accent)}
              </Fragment>
            ))}
            {box(0, 18, 55, 132, 15, 10, accent)}
            {box(57, 14, 49, 22, 23, 14, ink)}
            {box(66, 26, 29, 2, 2, 20, ink)}
            {box(60, 22, 23, 13, 9, 8, accent)}
            <path
              d="M137 50v4c0 7 10 7 10 0"
              fill="none"
              stroke={ink}
              strokeWidth={3}
            />
          </>
        ) : kind === 'STORAGE' ? (
          <>
            {[0, 1, 2].map((i) => (
              <Fragment key={i}>
                {box(i * 44, 5, 0, 42, 45, 4, ink)}
                {Array.from({ length: i === 2 ? 1 : 2 }, (_, j) => (
                  <Fragment key={j}>
                    {box(
                      i * 44 + 2,
                      7,
                      4 + j * 23,
                      38,
                      41,
                      22,
                      j ? accent : '#cb9762',
                    )}
                    {box(i * 44 + 17, 7, 4 + j * 23, 6, 42, 22, '#ffe0ae')}
                  </Fragment>
                ))}
              </Fragment>
            ))}
          </>
        ) : kind === 'TEST' || kind === 'LASER' ? (
          <>
            {box(0, 0, 0, 130, 55, 13, ink)}
            {box(0, 0, 13, 130, 55, 4, shell)}
            {[0, 51].map((y) => (
              <Fragment key={y}>
                {box(0, y, 17, 130, 4, 3, steel)}
                {box(45, y, 20, 12, 5, 24, accent)}
              </Fragment>
            ))}
            {box(44, 0, 44, 14, 57, 7, shell)}
            {box(42, 21, 31, 19, 13, 18, ink)}
            {box(49, 26, 18, 3, 3, 13, accent)}
            {box(114, 38, 17, 16, 17, 20, steel)}
            {box(116, 55, 28, 12, 1, 7, ink)}
          </>
        ) : (
          <>
            {box(0, 0, 0, 127, 53, 7, ink)}
            {box(0, 0, 7, 127, 51, 42, shell)}
            {box(0, 0, 49, 127, 51, 4, accent)}
            {box(13, 51, 8, 74, 3, 40, accent)}
            {[16, 52].map((x) => (
              <Fragment key={x}>
                {box(x, 54, 20, 32, 1, 24, ink)}
                {box(x + 3, 55, 23, 26, 1, 18, '#476977')}
                {box(x + 12, 55, 13, 13, 2, 2, shell)}
              </Fragment>
            ))}
            {box(95, 51, 15, 24, 5, 31, ink)}
            {box(98, 56, 30, 18, 1, 13, '#9fe2db')}
            {[99, 105, 111].map((x) => (
              <Fragment key={x}>
                {box(x, 56, 23, 3, 1, 3, x === 111 ? '#f58048' : shell)}
              </Fragment>
            ))}
            {box(112, 22, 53, 4, 4, 7, ink)}
            {box(112, 22, 60, 4, 4, 6, '#ffae32')}
          </>
        )}
      </g>
    </svg>
  );
}
