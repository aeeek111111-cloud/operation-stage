/* Was vor dir liegt, aus einer einzigen Quelle. Die Zahl am Kalender und die Liste „Geplant“ können darum nie auseinanderlaufen. */
const MIN = 60000;
/** Eigener Eintrag, Verabredung zu zweit, Runde oder zugesagtes Event, nach Zeit sortiert */
export function geplantes({ data = null, sessions = [], haelften = [], runden = [] } = {}, jetzt = Date.now()) {
  const kommt = (start, min) => Number.isFinite(start) && start + min * MIN > jetzt; const l = [];
  const v = data && data.versprechen; const zwei = v && v.zwei ? haelften.find((h) => h.id === v.zwei) : null;
  if (v && kommt(v.start, 45) && !zwei) l.push({ id: String(v.id || 'eigen'), art: 'eigen', start: v.start, sport: v.sport || 'run', v });
  haelften.forEach((h) => { if ((h.meine || h.dabei) && h.status !== 'off' && kommt(h.start, 45)) l.push({ id: h.id, art: 'zuzweit', start: h.start, sport: h.sport, h }); });
  runden.forEach((r) => { if (r.dabei && r.stand !== 'aus' && r.stand !== 'vorbei' && kommt(r.start, r.ganz ? 1440 : r.dauer || 60)) l.push({ id: r.id, art: 'runde', start: r.start, ganz: !!r.ganz, sport: r.sport, r }); });
  sessions.forEach((s) => { if (kommt(s.start, s.dur || 60)) l.push({ id: s.id, art: 'session', start: s.start, sport: s.sport, s }); });
  return l.sort((a, b) => a.start - b.start);
}
/** Freund:innen, die noch jemanden suchen */
export const offeneBeiFreunden = (haelften = [], jetzt = Date.now()) => haelften.filter((h) => !h.meine && !h.dabei && h.status !== 'off' && h.status !== 'taken' && h.start > jetzt).sort((a, b) => a.start - b.start);
