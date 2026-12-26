/* Was als sicheres Passwort gilt */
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
