/* Wen du zuletzt entfernt hast, nur auf diesem Handy. So findest du jemanden wieder, wenn es ein Versehen war. */
const key = (uid) => `cadence.v2.entfernt.${uid}`; const TAGE = 30 * 86400000;
export const entfernt = {
  lies(uid) { try { const l = JSON.parse(localStorage.getItem(key(uid)) || '[]'); return (Array.isArray(l) ? l : []).filter((x) => x && x.id && Date.now() - x.at < TAGE).slice(0, 5); } catch { return []; } },
  merke(uid, p) { try { localStorage.setItem(key(uid), JSON.stringify([{ id: p.id, at: Date.now() }, ...entfernt.lies(uid).filter((x) => x.id !== p.id)].slice(0, 5))); } catch { /* privater Modus */ } },
};
