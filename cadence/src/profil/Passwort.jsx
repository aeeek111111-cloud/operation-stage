/* Passwörter: was als sicher genug gilt, und der Weg zurück, wenn man es vergessen hat. */
import { useState } from 'react';
import { ChevronLeft, Eye, EyeOff, Loader2, Mail } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { ds } from '../core/backend.js';
import { Field, IconBtn, Press } from '../ui/kit.jsx';

// Die häufigsten Passwörter, die unsere Regel sonst durchließe. Damit probiert es jeder Angreifer zuerst.
const LEICHT = new Set('passwort1 passwort12 passwort123 password1 password12 password123 qwertz123 qwertz1234 qwerty123 qwerty1234 qwertzuiop1 hallo123 hallo1234 hallo12345 abc12345 abcd1234 abcdefg1 abc123456 a1234567 a12345678 a123456789 1q2w3e4r 1q2w3e4r5t 1qay2wsx 1qaz2wsx q1w2e3r4 iloveyou1 ichliebedich1 schalke04 borussia09 fussball1 football1 baseball1 basketball1 orcaloo1 orcaloo123 cadence1 welcome1 willkommen1 sommer2024 sommer2025 sommer2026 winter2024 winter2025 winter2026 dragon123 monkey123 superman1 princess1 sunshine1 test1234 test12345 admin123 admin1234 geheim123 schatz123 azerty123 motdepasse1 jetaime123'.split(' '));
/** '' = gut. Sonst ein Satz, was fehlt. Leerzeichen zählen nicht als Zeichen. */
export function passwortFehler(pw, mail = '') {
  const s = String(pw || ''); const k = s.replace(/\s/g, ''); const klein = k.toLowerCase();
  if (k.length < 8 || !/\d/.test(k)) return 'Mindestens 8 Zeichen, davon eine Zahl.';
  if (new TextEncoder().encode(s).length > 72) return 'Höchstens 72 Zeichen.';
  const name = String(mail).split('@')[0].toLowerCase();
  if (LEICHT.has(klein) || /^\d+$/.test(k) || new Set(klein).size < 4 || (name.length >= 3 && klein.replace(/\d+$/, '') === name)) return 'Das errät man zu leicht. Nimm etwas Eigenes.';
  return '';
}

/** „Passwort vergessen?“: Code per Mail, neues Passwort, fertig. Ob es das Konto gibt, verraten wir nicht. */
export function Vergessen({ mail, setMail, onZurueck, onAuthed, fehlerText }) {
  const [akt, setAkt] = useState(0); const [code, setCode] = useState(''); const [pw, setPw] = useState(''); const [zeig, setZeig] = useState(false); const [err, setErr] = useState({}); const [n, setN] = useState(0); const [busy, setBusy] = useState(false);
  const fehl = (x) => { setErr(x); setN((k) => k + 1); };
  const los = async (e) => {
    e.preventDefault(); if (busy) return;
    if (!akt) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.trim())) { fehl({ mail: 'Bitte gib eine gültige E-Mail-Adresse ein.' }); return; }
      setBusy(true); try { await ds.passwortCode(mail.trim()); setAkt(1); setErr({}); } catch (x) { fehl({ mail: fehlerText(x) }); } finally { setBusy(false); } return;
    }
    if (!/^\d{6,10}$/.test(code)) { fehl({ code: 'Der Code besteht nur aus Zahlen.' }); return; } const f = passwortFehler(pw, mail); if (f) { fehl({ pw: f }); return; }
    setBusy(true); try { onAuthed(await ds.passwortNeu(mail.trim(), code, pw)); } catch (x) { setBusy(false); fehl(x && x.code === 'code' ? { code: 'Der Code stimmt nicht oder ist abgelaufen.' } : { pw: fehlerText(x) }); }
  };
  const auge = <button type="button" onClick={() => setZeig((s) => !s)} aria-label={zeig ? 'Passwort verbergen' : 'Passwort anzeigen'} className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full text-grau">{zeig ? <EyeOff size={18} /> : <Eye size={18} />}</button>;
  return (
    <form onSubmit={los} noValidate>
      <div className="mb-4 flex items-center gap-2"><IconBtn label="Zurück" onClick={() => (akt ? setAkt(0) : onZurueck())} size={34} tone="soft"><ChevronLeft size={18} /></IconBtn><h2 className="text-f18 font-semibold tracking-[-0.02em]">{akt ? 'Schau in deine Mails' : 'Passwort vergessen?'}</h2></div>
      {!BRAND.MAIL_DA ? (
        <>
          <p className="text-f16 leading-snug text-graphit">Schreib uns kurz, am besten von der Mail-Adresse deines Kontos. Wir helfen dir wieder rein.</p>
          <a href={`mailto:${BRAND.SUPPORT_EMAIL}?subject=${encodeURIComponent('Passwort vergessen')}`} className="ink rauch tap mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Mail size={18} /> Mail schreiben</a>
          <p className="mt-3 text-center text-f14 text-grau" translate="no">{BRAND.SUPPORT_EMAIL}</p>
        </>
      ) : !akt ? (
        <>
          <Field label="E-Mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@beispiel.de" value={mail} onChange={(e) => { setMail(e.target.value); setErr({}); }} error={err.mail} shake={err.mail ? n : 0} />
          <Press type="submit" disabled={busy} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Code schicken'}</Press>
        </>
      ) : (
        <>
          <p className="-mt-1 mb-4 text-f14 leading-snug text-grau">Gibt es ein Konto mit dieser Adresse, kommt gleich ein Code. Schau auch im Spam nach.</p>
          <Field label="Code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 10)); setErr({}); }} error={err.code} shake={err.code ? n : 0} />
          <Field className="mt-3" label="Neues Passwort" type={zeig ? 'text' : 'password'} autoComplete="new-password" placeholder="Mindestens 8 Zeichen" value={pw} onChange={(e) => { setPw(e.target.value); setErr({}); }} error={err.pw} shake={err.pw ? n : 0} hint="Mindestens 8 Zeichen, davon eine Zahl." right={auge} />
          <Press type="submit" disabled={busy} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Speichern und anmelden'}</Press>
        </>
      )}
    </form>
  );
}
