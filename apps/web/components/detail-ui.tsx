import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export function BackLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="mb-2 inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-muted hover:text-primary"
    >
      <Icon name="back" size={16} />
      {children}
    </Link>
  );
}

export function SectionTitle({
  icon,
  children,
}: {
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-2.5 font-bold">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary">
        <Icon name={icon} size={18} />
      </span>
      {children}
    </span>
  );
}

export function SummaryBand({
  items,
}: {
  items: { icon: IconName; title: string; value: ReactNode }[];
}) {
  return (
    <dl className="mb-5 grid overflow-hidden rounded-2xl bg-ink text-white sm:grid-cols-3 sm:divide-x sm:divide-white/15">
      {items.map(({ icon, title, value }, i) => (
        <div
          key={title}
          className="flex min-w-0 items-center gap-3 px-4 py-3 sm:py-5"
        >
          <dt className="flex shrink-0 items-center gap-2 text-xs text-blue-100 sm:contents">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-xl ${['bg-blue-400/20 text-blue-200', 'bg-teal-400/15 text-teal-200', 'bg-orange-400/15 text-orange-200'][i]}`}
            >
              <Icon name={icon} size={18} />
            </span>
            <span className="sm:sr-only">{title}</span>
          </dt>
          <dd className="ml-auto min-w-0 text-right text-sm font-bold [overflow-wrap:anywhere] sm:ml-0 sm:text-left sm:text-base">
            <span
              aria-hidden
              className="hidden text-xs font-medium text-blue-100 sm:block"
            >
              {title}
            </span>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export const facts =
  'grid grid-cols-1 gap-x-5 gap-y-4 text-sm [overflow-wrap:anywhere] sm:grid-cols-2 [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:text-muted [&_dd]:font-semibold';
