/* KI-Coach: bewertet ein Workout nur aus Messwerten. Kein Name, kein Ort, kein Gewicht.
   Einrichten: Secret ANTHROPIC_API_KEY setzen, freiwillig COACH_MODEL. Fehlt der Schlüssel oder geht etwas schief, rechnet die App selbst. */
declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const antwort = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

const SPORT: Record<string, string> = {
  run: 'Laufen', trail: 'Trailrunning', walk: 'Gehen', hike: 'Wandern', bike: 'Radfahren', swim: 'Schwimmen', row: 'Rudern', hybrid: 'Hybrid/Hyrox', strength: 'Krafttraining',
  climb: 'Klettern', yoga: 'Yoga', martial: 'Kampfsport', football: 'Fußball', basketball: 'Basketball', volleyball: 'Volleyball', tennis: 'Tennis',
};
type Lang = 'de' | 'en' | 'fr';
const SPRACHE: Record<Lang, string> = { de: 'Einfaches Deutsch, Du-Form. Komma als Dezimalzeichen.', en: 'Write in natural, simple English (you). Decimal point.', fr: 'Écris dans un français naturel et simple, tutoie. Virgule décimale.' };
/** Dieselben sieben Urteile wie in der App. Das Urteil folgt immer aus der Note, nie aus einem Gefühl. */
const URTEIL: Record<Lang, string[]> = {
  de: ['Nichts gemacht', 'Zu wenig', 'Ausbaufähig', 'Solide', 'Stark', 'Sehr stark', 'Ausnahmeleistung'],
  en: ['Nothing done', 'Not enough', 'Room to improve', 'Solid', 'Strong', 'Very strong', 'Outstanding'],
  fr: ['Rien fait', 'Pas assez', 'Perfectible', 'Solide', 'Costaud', 'Très fort', 'Exceptionnel'],
};
const urteil = (n: number, lang: Lang) => URTEIL[lang][n < 2 ? 0 : n < 4 ? 1 : n < 6 ? 2 : n < 7.5 ? 3 : n < 8.5 ? 4 : n < 9.5 ? 5 : 6];
const SYSTEM = (lang: Lang) => `Du bist ein messerscharfer, ehrlicher Profi-Coach. Keine Motivations-Floskeln, kein Lob für Minimalleistung. Bewerte exakt anhand der Daten von 1,0 bis 10,0.

Skala: unter 2,0 nichts oder fast nichts gemacht. 2,0-3,9 zu wenig, abgebrochen, sehr viel Pause oder Anstrengung 1-3. 4,0-5,9 ausbaufähig. 6,0-7,4 solide Standard-Einheit ab 30 Minuten. 7,5-8,4 stark: über dem eigenen Schnitt, Anstrengung 8+ oder stabiles Tempo bis zum Schluss. 8,5-9,4 sehr stark. 9,5-10,0 nur bei persönlichem Bestwert. Durchschnitt landet nie über 7,0.

Felder:
- score: die Note, eine Nachkommastelle, immer im Feld rahmen [von, bis].
- summary: 1-2 messerscharfe Sätze Diagnose, die wichtigste Zahl zuerst.
- breakdown: 4-5 Zeilen, warum diese Note. factor ist dauer, intensitaet, pausen, dichte (Tempo oder Dichte) oder vergleich (eigene letzte 14 Tage). points sagt, wie viele Punkte es gebracht (+) oder gekostet (-) hat. reason erklärt es in einem Satz.
- pros: 2-3 Stärken, jede mit einer echten Zahl. Unter 3,0: leer oder höchstens ein trockener Fakt ohne Lob.
- cons: 2-3 klare Kritikpunkte, jede mit einer echten Zahl der Einheit, zum Beispiel "38 % Pausenanteil zerstören den Reiz".
- next_focus: 1-2 direkt messbare Vorgaben fürs nächste Training.

Regeln:
- Nenne nur Zahlen, die in den Daten stehen oder sich direkt daraus rechnen lassen. Fehlt ein Wert (null), behaupte nichts darüber.
- Streng zur Leistung, nie abwertend zum Menschen. Nichts über Körper, Gewicht oder Abnehmen. Rate nie zu Training trotz Schmerzen. Nach mehreren harten Tagen (hart3 >= 2) ist Erholung der richtige Fokus.
- Die Note vergleicht nur mit den eigenen früheren Workouts, nie mit anderen. leistungs_niveau steht getrennt daneben und ist kein Kritikpunkt.
- trainingsart entscheidet, was gut ist: base (Zone 2), recovery (Erholung nach harten Tagen) und comeback (nach mindestens 7 Tagen Pause) sind absichtlich locker. Nenne sie nie zu leicht oder zu locker. belastung ueberlast heißt: Erholung empfehlen.
- satzpause_median in Sekunden: 60 bis 240 sind bei Kraft normal und kein Kritikpunkt.
- Sprache aller Texte: ${SPRACHE[lang]} Jeder Satz höchstens 18 Wörter, keine Gedankenstriche, keine Emojis.
- Zeiten in Sekunden, pace und splits in Sekunden pro Kilometer. Schreib sie als m:ss.`;

/** Festes Format: Die Antwort kann nur genau diese Felder haben (output_config.format der Claude-API) */
const TEXT = { type: 'string' }; const TEXTE = { type: 'array', items: TEXT };
const FAKTOREN = ['dauer', 'intensitaet', 'pausen', 'dichte', 'vergleich'];
const FORMAT = {
  type: 'object', additionalProperties: false, required: ['score', 'summary', 'breakdown', 'pros', 'cons', 'next_focus'],
  properties: {
    score: { type: 'number' }, summary: TEXT, pros: TEXTE, cons: TEXTE, next_focus: TEXTE,
    breakdown: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['factor', 'points', 'reason'], properties: { factor: { type: 'string', enum: FAKTOREN }, points: { type: 'number' }, reason: TEXT } } },
  },
};

/** Nur Zahlen durchlassen, damit niemand der KI Text unterschieben kann */
const zahl = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 100) / 100)) : null);
type Roh = Record<string, unknown>;
const obj = (v: unknown): Roh => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Roh) : {});
const liste = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : []);
const satz = (v: unknown, max = 160) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const saetze = (v: unknown, n: number) => liste(v, 6).map((x) => satz(x)).filter(Boolean).slice(0, n);
/** Was rausgeht, hat immer dieselbe Form: score, verdict, summary, breakdown, pros, cons, next_focus */
function befund(k: Roh, rahmen: (number | null)[], lang: Lang) {
  const n = zahl(k.score, 0, 10); const summary = satz(k.summary, 280); if (n === null || summary.length < 8) return null;
  const score = Math.round(Math.min(rahmen[1] ?? 10, Math.max(rahmen[0] ?? 1, n)) * 10) / 10;
  if (Math.abs(score - n) > 1.5) return null; // Text und Note würden nicht mehr zusammenpassen
  const breakdown = liste(k.breakdown, 6).map(obj).filter((x) => FAKTOREN.includes(String(x.factor))).map((x) => ({ factor: String(x.factor), points: zahl(x.points, -10, 10) ?? 0, reason: satz(x.reason) })).filter((x) => x.reason).slice(0, 5);
  return { score, verdict: urteil(score, lang), summary, breakdown, pros: saetze(k.pros, score < 3 ? 1 : 3), cons: saetze(k.cons, 3), next_focus: saetze(k.next_focus, 2) };
}
const ART = ['quality', 'base', 'recovery', 'comeback', 'kurz', 'unglaubwuerdig']; const LAST = ['neu', 'niedrig', 'sweetspot', 'aufbau', 'ueberlast'];
function sauber(b: Roh) {
  const v = obj(b.vergleich); const r = obj(b.regel); const rahmen = liste(r.rahmen, 2).map((x) => zahl(x, 1, 10));
  return {
    sportart: SPORT[String(b.sport)] ?? 'Training', aktive_zeit: zahl(b.aktiv, 0, 172800), pause: zahl(b.pause, 0, 172800), pausenanteil: zahl(b.pausenanteil, 0, 1), km: zahl(b.km, 0, 1000), pace: zahl(b.pace, 0, 7200), kmh: zahl(b.kmh, 0, 150),
    splits: liste(b.splits, 60).map((x) => zahl(x, 0, 7200)), hoehenmeter: zahl(b.hoehe, 0, 20000), kalorien: zahl(b.kcal, 0, 20000), anstrengung: zahl(b.rpe, 1, 10), saetze: zahl(b.saetze, 0, 500) || null, anteil_mit_bewegung: zahl(b.bewegung, 0, 1),
    letzte_workouts: liste(v.letzte, 5).map(obj).map((x) => ({ min: zahl(x.min, 0, 2880), km: zahl(x.km, 0, 1000), pace: zahl(x.pace, 0, 7200), anstrengung: zahl(x.rpe, 1, 10), note: zahl(x.note, 1, 10) })),
    schnitt_14_tage: { workouts: zahl(v.n14, 0, 100), min: zahl(v.min14, 0, 2880), pace: zahl(v.pace14, 0, 7200) }, beste_pace: zahl(v.bestePace, 0, 7200), weiteste_km: zahl(v.weiteste, 0, 1000), hart3: zahl(v.hart3, 0, 20),
    trainingsart: ART.includes(String(r.modus)) ? String(r.modus) : 'quality', belastung: LAST.includes(String(r.loadStatus)) ? String(r.loadStatus) : 'neu', leistungs_niveau: satz(obj(r.benchmark).wert, 60) || null, satzpause_median: zahl(r.medPauseSek, 0, 3600), kraft_plus_kg: zahl(obj(r.prDelta).diff, 0, 500),
    regelwerk_note: zahl(r.score, 0, 10), rahmen: rahmen.length === 2 && rahmen[0] !== null && rahmen[1] !== null ? rahmen : [1, 7],
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwort({ fehler: 'methode' }, 405);
  const key = Deno.env.get('ANTHROPIC_API_KEY'); if (!key) return antwort({ fehler: 'kein_schluessel' }, 503);
  const auth = req.headers.get('authorization') ?? ''; const apikey = req.headers.get('apikey') ?? '';
  try {
    const text = await req.text(); if (text.length > 8000) return antwort({ fehler: 'zu_gross' }, 413);
    const roh = obj(JSON.parse(text)); const daten = sauber(roh); const lang: Lang = roh.lang === 'en' || roh.lang === 'fr' ? roh.lang : 'de';
    // Prüft Anmeldung und Tageslimit in einem Schritt
    const darf = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/coach_take`, { method: 'POST', headers: { authorization: auth, apikey, 'content-type': 'application/json' }, body: '{}' });
    if (!darf.ok) return antwort({ fehler: 'anmeldung' }, 401);
    if ((await darf.json()) !== true) return antwort({ fehler: 'tageslimit' }, 429);

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(7500), headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: Deno.env.get('COACH_MODEL') || 'claude-haiku-5-5', max_tokens: 1600, system: SYSTEM(lang), output_config: { format: { type: 'json_schema', schema: FORMAT } }, messages: [{ role: 'user', content: JSON.stringify(daten) }] }),
    });
    if (!r.ok) { console.error('ki', r.status, (await r.text()).slice(0, 300)); return antwort({ fehler: 'ki' }, 502); }
    const m = (await r.json()) as { content?: { type: string; text?: string }[] };
    const t = (m.content ?? []).filter((x) => x.type === 'text').map((x) => x.text ?? '').join('');
    const fertig = befund(obj(JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1))), daten.rahmen, lang);
    return fertig ? antwort(fertig) : antwort({ fehler: 'ki' }, 502);
  } catch (e) {
    console.error('coach', e instanceof Error ? e.name : 'fehler');
    return antwort({ fehler: 'fehler' }, 500);
  }
});
