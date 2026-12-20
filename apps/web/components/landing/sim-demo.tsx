'use client';
import { useEffect, useRef, useState } from 'react';
import { DEMO, DEMO_ORDER } from '@/lib/landing/content';
import { stage } from '@/lib/landing/controller';
import type { CastKey, DemoKey } from '@/lib/landing/scene';
import { Icon } from '../icons';
import { DemoView } from './stage';

const SHOW: Record<DemoKey, CastKey[]> = { supply: ['alu'], buyers: ['alu', 'foundry', 'cnc', 'pack'], energy: [], network: ['juice', 'feed', 'alu', 'foundry', 'wood', 'board', 'pack', 'cnc'], route: ['alu', 'cnc', 'foundry'] };
const NONE: CastKey[] = [];
export function SimDemo() {
  const [key, setKey] = useState<DemoKey | null>(null); const [typed, setTyped] = useState(0); const timer = useRef(0); const a = key && DEMO[key]; const done = !!a && typed >= a.say.length;
  useEffect(() => () => clearInterval(timer.current), []);
  const ask = (k: DemoKey) => {
    clearInterval(timer.current); setKey(k); stage.setDemo(k); const full = DEMO[k].say.length; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setTyped(full); return; }
    setTyped(0); let n = 0; timer.current = window.setInterval(() => { n += 3; setTyped(n); if (n >= full) clearInterval(timer.current); }, 24);
  };
  return (
    <div className="lp-sim">
      <div className="lp-sim-view"><DemoView labels={key ? SHOW[key] : NONE} /></div>
      <div className="lp-sim-panel">
        <div className="lp-asks" role="group" aria-label="Hazır sorular">{DEMO_ORDER.map((k) => <button key={k} type="button" aria-pressed={key === k} onClick={() => ask(k)}>{DEMO[k].question}<Icon name="right" size={16} /></button>)}</div>
        {a && <div className="lp-answer" key={key}>
          <p className="sr-only" role="status">{a.say}</p>
          <p aria-hidden className="lp-say">{a.say.slice(0, typed)}{!done && <i />}</p>
          {done && <div className="lp-result">
            <ul>{a.rows.map((r) => <li key={r.name}><div><strong>{r.name}</strong><span>{r.note}</span></div><b data-ok={r.ok}>{r.tag}</b></li>)}</ul>
            {a.facts && <dl>{a.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
            {a.missing && <p className="lp-small">{a.missing}</p>}<p className="lp-small">{a.next}</p>
          </div>}
        </div>}
      </div>
    </div>
  );
}
