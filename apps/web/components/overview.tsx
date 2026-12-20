import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export function Overview({
  items,
}: {
  items: { title: string; value: ReactNode; note: string; icon: IconName }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map(({ title, value, note, icon }, i) => (
        <div
          key={title}
          className={`relative isolate overflow-hidden rounded-2xl border p-3 sm:p-5 ${i === 0 ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}
        >
          {i === 0 && (
            <svg
              aria-hidden
              viewBox="0 0 220 120"
              preserveAspectRatio="none"
              className="absolute inset-0 -z-10 size-full"
            >
              {Array.from({ length: 18 }, (_, k) => (
                <path
                  key={k}
                  d={`M60 ${150 + k * 4} Q170 ${128 - k * 6} 234 ${10 + k * 6}`}
                  fill="none"
                  stroke="#587cff"
                  opacity=".35"
                />
              ))}
            </svg>
          )}
          <div className="flex items-center justify-between gap-1 text-xs font-semibold sm:text-sm">
            {title}
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-xl ${['bg-white/15 text-white', 'bg-blue-50 text-primary', 'bg-orange-50 text-orange-700', 'bg-teal-50 text-teal-700'][i]}`}
            >
              <Icon name={icon} size={17} />
            </span>
          </div>
          <div className="my-1 text-xl font-extrabold tracking-tight tabular-nums sm:text-3xl">
            {value}
          </div>
          <p className={`text-xs ${i ? 'text-muted' : 'text-blue-100'}`}>
            {note}
          </p>
        </div>
      ))}
    </div>
  );
}
