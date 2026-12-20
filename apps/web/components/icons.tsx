const P = {
  sidebar: 'M3 4h18v16H3zM9 4v16M5.5 8h1M5.5 12h1',
  home: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5', network: 'M12 8a3 3 0 100-6 3 3 0 000 6zM5 22a3 3 0 100-6 3 3 0 000 6zM19 22a3 3 0 100-6 3 3 0 000 6zM10.5 7.6L6.5 16.4M13.5 7.6l4 8.8M8 19h8',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5', truck: 'M2 6h12v11H2zM14 10h4l4 4v3h-8M6.5 20a2 2 0 100-4 2 2 0 000 4zM17.5 20a2 2 0 100-4 2 2 0 000 4z',
  chart: 'M4 21v-7M10 21V9M16 21v-9M22 21V4', chat: 'M4 4h16v12H9l-5 4V4z', gear: 'M12 15.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1',
  shield: 'M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5l8-3z', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7z', mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM5 11a7 7 0 0014 0M12 18v4',
  send: 'M3 11l18-8-8 18-2.5-7.5L3 11z', pin: 'M12 22s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', compass: 'M12 22a10 10 0 100-20 10 10 0 000 20zM15.5 8.5l-2 5-5 2 2-5 5-2z', back: 'M19 12H5M11 6l-6 6 6 6', right: 'M9 5l7 7-7 7', bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z', stop: 'M7 7h10v10H7z', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
} as const;
export type IconName = keyof typeof P;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={P[name]} /></svg>;
}
