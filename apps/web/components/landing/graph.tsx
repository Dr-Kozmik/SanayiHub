'use client';
import { useEffect, useRef, useState } from 'react';

const STEPS: [string, string][] = [['Firma platforma katılır', 'Kayıt formu doldurulur, bölge yönetimi onaylar.'], ['Girdi, çıktı ve ihtiyaçlar tanımlanır', 'Ne aldığınız, ne ürettiğiniz ve ne arttığı yazılır. İlan açmanız gerekmez.'], ['Olası iş birlikleri analiz edilir', 'Motor, malzemenin hangi işlemden sonra neye dönüşebileceğini izler.'], ['Firmalar anlaşır, kaynak paylaşılır', 'Teklif, sevkiyat ve teslim kaydı tutulur. Etki yalnız teslimden sonra hesaplanır.']];
type Node = [string, number, number, string, 'firm' | 'stuff' | 'work', number];
const NODES: Node[] = [['a', 90, 90, 'Meyve suyu tesisi', 'firm', 0], ['b', 630, 90, 'Yem üreticisi', 'firm', 0], ['c', 90, 330, 'Mobilya atölyesi', 'firm', 0], ['d', 630, 330, 'Yonga levha tesisi', 'firm', 0], ['p', 240, 160, 'Meyve posası', 'stuff', 1], ['t', 240, 290, 'Ahşap talaşı', 'stuff', 1], ['k', 500, 160, 'Yem katkısı', 'stuff', 1], ['y', 500, 290, 'Temiz talaş', 'stuff', 1], ['w', 370, 100, 'Kurutma, analiz', 'work', 2], ['e', 370, 350, 'Eleme', 'work', 2]];
const EDGES: [string, string, number][] = [['a', 'p', 1], ['c', 't', 1], ['k', 'b', 1], ['y', 'd', 1], ['p', 'w', 2], ['w', 'k', 2], ['t', 'e', 2], ['e', 'y', 2]];
const at = (id: string) => NODES.find((n) => n[0] === id)!;
/** Dört adım, büyüyen tek bir bilgi grafı. İlan araması görünümü yalnız yayınlanmış ilanları arar ve bu örnekte boş döner. */
export function Graph() {
  const [step, setStep] = useState(0); const [plain, setPlain] = useState(false); const root = useRef<HTMLDivElement>(null); const touched = useRef(false);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const t = setTimeout(() => setStep(3)); return () => clearTimeout(t); }
    let timer = 0; const io = new IntersectionObserver(([e]) => { clearInterval(timer); if (e!.isIntersecting && !touched.current) timer = window.setInterval(() => { if (touched.current) { clearInterval(timer); return; } setStep((s) => { if (s >= 3) { clearInterval(timer); return s; } return s + 1; }); }, 1700); }, { threshold: 0.45 }); io.observe(root.current!);
    return () => { clearInterval(timer); io.disconnect(); };
  }, []);
  const level = plain ? 0 : step;
  return (
    <div className="lp-how" ref={root}>
      <ol>{STEPS.map(([t, d], i) => <li key={t} data-on={i === step && !plain}><button type="button" aria-pressed={i === step && !plain} onClick={() => { touched.current = true; setPlain(false); setStep(i); }}><b>{i + 1}</b><span><strong>{t}</strong>{d}</span></button></li>)}</ol>
      <div className="lp-graph">
        <div className="lp-pair" role="group" aria-label="Görünüm"><button type="button" aria-pressed={plain} onClick={() => { touched.current = true; setPlain(true); }}>Yalnız ilan araması</button><button type="button" aria-pressed={!plain} onClick={() => { touched.current = true; setPlain(false); setStep(3); }}>Bilgi grafı</button></div>
        <svg viewBox="0 0 720 420" role="img" aria-label="Örnek bilgi grafı: meyve posası kurutma ve analizle yem katkısına, ahşap talaşı elemeyle yonga levha girdisine bağlanır.">
          {EDGES.map(([f, t, l]) => { const [a, b] = [at(f), at(t)]; return <line key={f + t} x1={a[1]} y1={a[2]} x2={b[1]} y2={b[2]} pathLength={1} data-on={level >= l} data-new={l === 2} />; })}
          {[['a', 'b', 90, 30], ['c', 'd', 330, 408]].map(([f, t, y, c]) => <path key={String(f) + t} d={`M90 ${y}Q360 ${Number(c) * 1 + (y === 90 ? -60 : 60)} 630 ${y}`} pathLength={1} className="lp-deal" data-on={level >= 3} />)}
          {NODES.map(([id, x, y, label, kind, l]) => { const w = label.length * 7.4 + 26; return <g key={id} data-on={level >= l} data-kind={kind}><rect x={x - w / 2} y={y - 17} width={w} height={34} rx={kind === 'work' ? 0 : 17} /><text x={x} y={y + 4.5} textAnchor="middle">{label}</text></g>; })}
        </svg>
        <p aria-live="polite">{plain ? 'Kimse ilan açmadı, arama boş döner. Dört tesis birbirinden habersiz kalır.' : step < 2 ? 'Her firma yalnız kendi girdisini ve çıktısını bilir.' : step === 2 ? 'Aradaki işlem bulununca iki uzak malzeme birbirine bağlanır.' : 'Kimsenin ilan açmadığı iki ilişki ortaya çıktı. Karar yine firmaların.'}</p>
      </div>
    </div>
  );
}
