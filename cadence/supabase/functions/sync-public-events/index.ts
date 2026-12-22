/* Vorbereitet, noch nicht aktiv: holt öffentliche Event-Kalender und trägt sie in sport_events ein. Für einen Cron-Aufruf, z. B. einmal pro Woche.
   Secrets: CRON_SECRET (muss als Header x-cron-secret mitkommen) und EVENT_SOURCES, eine JSON-Liste:
   [{"type":"ical","url":"https://…/calendar.ics","sport":"run","country":"DE"}, {"type":"json","url":"https://…","sport":"bike","country":"FR"}, {"type":"hyrox"}]
   Luma: Kalender-Seite → „Add to calendar“ → iCal-Link, Typ ical. Neue Einträge kommen ohne Haken auf die Karte, geprüfte bleiben geprüft. */
declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };
interface Quelle { type: 'ical' | 'json' | 'hyrox'; url?: string; sport?: string; country?: string; tz?: string }
interface Ev { slug: string; title: string; start: string; end?: string; ort: string; url?: string; sport: string; country: string; tz: string; lat?: number; lng?: number; ganz: boolean; ohneNeu?: boolean }
const UA = { 'user-agent': 'cadence-event-sync/1.0 (github.com/aeeek111111-cloud/operation-stage)' };
const s = (v: unknown, n = 200) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const hole = async (u: string) => { if (!/^https:\/\//.test(u)) throw new Error('nur https'); const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`${r.status}`); return r; };

function ical(t: string, q: Quelle): Ev[] {
  return t.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).map((b) => {
    const f = (n: string) => { const m = new RegExp(`^${n}(;[^:\\n]*)?:(.*)$`, 'm').exec(b); return m ? { p: m[1] ?? '', v: m[2].trim().replace(/\\([,;])/g, '$1').replace(/\\n/gi, ' ') } : null; };
    const zeit = (x: { p: string; v: string } | null) => { const m = x && /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z?))?/.exec(x.v); return m ? { iso: `${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '12'}:${m[5] ?? '00'}:00${m[6] ? 'Z' : ''}`, ganz: !m[4], tz: /TZID=([^;:]+)/.exec(x!.p)?.[1] ?? '' } : null; };
    const a = zeit(f('DTSTART')); const e = zeit(f('DTEND')); const geo = f('GEO')?.v.split(';').map(Number); if (!a) return null;
    return { slug: `ics-${s(f('UID')?.v, 180)}`, title: s(f('SUMMARY')?.v, 90), start: a.iso, end: e?.iso, ort: s(f('LOCATION')?.v, 160), url: s(f('URL')?.v, 300), sport: q.sport ?? 'run', country: q.country ?? 'DE', tz: a.tz || q.tz || 'Europe/Berlin', lat: geo?.[0], lng: geo?.[1], ganz: a.ganz } as Ev;
  }).filter((x): x is Ev => !!x && x.title.length > 2);
}
function json(j: unknown, q: Quelle): Ev[] {
  const l = Array.isArray(j) ? j : ((j as { events?: unknown[]; entries?: unknown[] }).events ?? (j as { entries?: unknown[] }).entries ?? []);
  return (l as Record<string, unknown>[]).map((r) => { const e = (r.event ?? r) as Record<string, unknown>; const start = s(e.start_at ?? e.start ?? e.date, 40); return { slug: `json-${s(String(e.id ?? e.api_id ?? e.url ?? ''), 180)}`, title: s(e.title ?? e.name, 90), start, end: s(e.end_at ?? e.end, 40) || undefined, ort: s(e.address ?? e.location ?? e.city, 160), url: s(e.url, 300), sport: s(e.sport, 24) || q.sport || 'run', country: s(e.country, 2).toUpperCase() || q.country || 'DE', tz: s(e.timezone ?? e.tz, 40) || q.tz || 'Europe/Berlin', lat: Number(e.lat) || undefined, lng: Number(e.lng) || undefined, ganz: start.length <= 10 }; }).filter((x) => x.title.length > 2 && x.start);
}
/** Offizieller HYROX-Kalender: aktualisiert nur die Daten der Events, die schon auf der Karte sind */
function hyrox(h: string): Ev[] {
  const M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']; const tag = (x: string) => { const m = /(\d{1,2})\. ?([A-Za-z]{3})\w*\.? (\d{4})/.exec(x); return m ? `${m[3]}-${String(M.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
  const out: Ev[] = [];
  for (const b of h.split('<article').slice(1)) {
    const k = /https:\/\/hyrox\.com\/event\/([a-z0-9-]+)\//.exec(b)?.[1]; const d = b.replace(/<[^>]+>/g, ' ').replace(/&#8211;|&ndash;/g, '–').match(/\d{1,2}\. ?[A-Z][a-z]{2}\w*\.? \d{4}/g); if (!k || !d) continue;
    out.push({ slug: k.includes(tag(d[0]).slice(0, 4)) ? k : `${k}-${tag(d[0]).slice(0, 4)}`, title: 'HYROX', start: `${tag(d[0])}T12:00:00`, end: d[1] ? `${tag(d[1])}T20:00:00` : undefined, ort: '', sport: 'hybrid', country: '', tz: '', ganz: true, ohneNeu: true });
  }
  return out;
}

Deno.serve(async (req) => {
  const geheim = Deno.env.get('CRON_SECRET'); if (!geheim || req.headers.get('x-cron-secret') !== geheim) return new Response('nein', { status: 401 });
  const basis = `${Deno.env.get('SUPABASE_URL')}/rest/v1/sport_events`; const dienst = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''; const kopf = { apikey: dienst, authorization: `Bearer ${dienst}`, 'content-type': 'application/json' };
  let quellen: Quelle[] = []; try { quellen = JSON.parse(Deno.env.get('EVENT_SOURCES') ?? '[]') as Quelle[]; } catch { return new Response('EVENT_SOURCES ist kein JSON', { status: 500 }); }
  const bericht: Record<string, unknown>[] = [];
  /** Ortszeit → Zeitpunkt, mit der Zone des Events */
  const zeit = (iso: string, tz: string) => { if (/Z$|[+-]\d{2}:?\d{2}$/.test(iso)) return new Date(iso).toISOString(); const u = new Date(`${iso.length <= 10 ? `${iso}T12:00:00` : iso}Z`); const dort = new Date(u.toLocaleString('en-US', { timeZone: tz })); const hier = new Date(u.toLocaleString('en-US', { timeZone: 'UTC' })); return new Date(u.getTime() + hier.getTime() - dort.getTime()).toISOString(); };
  for (const q of quellen.slice(0, 20)) {
    let neu = 0; let alt = 0; let fehler = '';
    try {
      const evs = q.type === 'hyrox' ? hyrox(await (await hole('https://hyrox.com/find-my-race/')).text()) : q.type === 'ical' ? ical(await (await hole(q.url ?? '')).text(), q) : json(await (await hole(q.url ?? '')).json(), q);
      for (const e of evs.slice(0, 200)) {
        const da = ((await (await fetch(`${basis}?slug=eq.${encodeURIComponent(e.slug)}&select=id,tz,address`, { headers: kopf })).json()) as { id: string; tz: string; address: string }[])[0];
        const w = zeit(e.start, da?.tz || e.tz || 'UTC'); if (new Date(w).getTime() < Date.now()) continue; const ende = e.end ? zeit(e.end, da?.tz || e.tz || 'UTC') : null;
        if (da) { await fetch(`${basis}?id=eq.${da.id}`, { method: 'PATCH', headers: kopf, body: JSON.stringify({ date_time: w, ends_at: ende }) }); alt += 1; continue; }
        if (e.ohneNeu || !e.ort || /^(ics|json)-$/.test(e.slug)) continue; /* ohne eigene Kennung käme es jede Woche doppelt */ let { lat, lng } = e; let stadt = '';
        if (lat == null || lng == null) { await new Promise((f) => setTimeout(f, 1100)); const g = ((await (await hole(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(e.ort)}`)).json()) as { lat: string; lon: string; address?: Record<string, string> }[])[0]; if (!g) continue; lat = Number(g.lat); lng = Number(g.lon); stadt = g.address?.city ?? g.address?.town ?? g.address?.village ?? ''; }
        const r = await fetch(basis, { method: 'POST', headers: kopf, body: JSON.stringify({ slug: e.slug, title: e.title, sport_type: e.sport, date_time: w, ends_at: ende, all_day: e.ganz, tz: e.tz, city: (stadt || e.ort.split(',').pop() || e.ort).trim().slice(0, 80), country: e.country, address: e.ort, lat, lng, source_url: /^https:/.test(e.url ?? '') ? e.url : null }) }); if (r.ok) neu += 1;
      }
    } catch (x) { fehler = x instanceof Error ? x.message.slice(0, 120) : 'fehler'; }
    bericht.push({ quelle: q.type, url: q.url, neu, aktualisiert: alt, fehler });
  }
  return new Response(JSON.stringify(bericht), { headers: { 'content-type': 'application/json' } });
});
