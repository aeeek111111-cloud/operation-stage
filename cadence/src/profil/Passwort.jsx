/* Der Weg zurück, wenn man sein Passwort vergessen hat. */
import { useState } from 'react';
import { ChevronLeft, Eye, EyeOff, Loader2, Mail } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { ds } from '../core/backend.js';
import { passwortFehler } from '../lib/passwort.js';
import { Field, IconBtn, Press } from '../ui/kit.jsx';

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
