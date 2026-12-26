/* Text sicher kürzen und säubern */
/** Text kürzen, ohne ein Emoji in der Mitte durchzuschneiden. Ein halbes Emoji würde als „�“ erscheinen und der Server lehnt es ab. */
export const kurz = (s, n) => { const x = String(s == null ? '' : s); if (x.length <= n) return x; let k = x.slice(0, n); if (/[\ud800-\udbff]$/.test(k)) k = k.slice(0, -1); return k.replace(/[\u200d\ufe0f]+$/, ''); };
/** Letztes Netz vor dem Server: halbe Emojis und das Nullzeichen aus dem JSON nehmen. Beides nimmt die Datenbank nicht an. */
export const heil = (json) => json.replace(/\\(u(?:d[89a-f][0-9a-f]{2}|0000)|.)/g, (m, x) => (x.length > 1 ? '' : m));
