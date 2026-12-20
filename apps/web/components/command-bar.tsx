'use client';
import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Icon } from './icons';

interface Recognition { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
type Ctor = new () => Recognition;
const ctor = () => { const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
const never = () => () => {};

/** Ses yalnız kullanıcı mikrofona bastığında açılır; metin kutuya yazılır ve gönderim onayı kullanıcıdadır. */
export function CommandBar({ busy, onSubmit, onAbort }: { busy: boolean; onSubmit: (text: string) => void; onAbort: () => void }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState('');
  const recognition = useRef<Recognition | null>(null);
  const voice = useSyncExternalStore(never, () => !!ctor(), () => false);
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim() && !busy) { setNote(''); onSubmit(text.trim()); } };
  const listen = () => {
    if (listening) { recognition.current?.stop(); return; }
    const C = ctor(); if (!C) return;
    const r = new C(); recognition.current = r; r.lang = 'tr-TR'; r.interimResults = true;
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0]!.transcript).join(' '));
    r.onerror = (e) => setNote(e.error === 'not-allowed' ? 'Mikrofon izni verilmedi. Sorunuzu yazabilirsiniz.' : 'Ses algılanamadı. Yeniden deneyin veya yazın.');
    r.onend = () => { setListening(false); setNote((n) => n || 'Metni kontrol edip gönderin.'); };
    setNote('Dinleniyor. Ses tanıma tarayıcınızın servisiyle yapılır.'); setListening(true); r.start();
  };
  return (
    <div className="min-w-0 flex-1">
      <form onSubmit={submit} role="search" className="flex items-center gap-1 rounded-2xl border-2 border-transparent bg-white p-1.5 pl-4 shadow-lg focus-within:border-primary">
        <span className="text-primary"><Icon name="spark" /></span>
        <input aria-label="SİMBİYOZ'a sor" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="SİMBİYOZ'a sor" className="min-h-10 min-w-0 flex-1 bg-transparent px-2 outline-none placeholder:text-slate-500" />
        {voice && <button type="button" onClick={listen} aria-pressed={listening} aria-label={listening ? 'Dinlemeyi durdur' : 'Sesle yaz'} className={`grid size-10 place-items-center rounded-lg ${listening ? 'bg-red-50 text-red-700' : 'hover:bg-canvas'}`}><Icon name="mic" /></button>}
        {busy ? <button type="button" onClick={onAbort} aria-label="İptal et" className="grid h-10 w-12 place-items-center rounded-lg bg-slate-700 text-white"><Icon name="stop" /></button>
          : <button type="submit" disabled={!text.trim()} aria-label="Gönder" className="grid h-10 w-12 place-items-center rounded-lg bg-primary text-white disabled:opacity-50"><Icon name="send" /></button>}
      </form>
      {note && <p role="status" className="mt-1 w-fit rounded-lg bg-white px-3 py-1 text-sm text-muted shadow-md">{note}</p>}
    </div>
  );
}
