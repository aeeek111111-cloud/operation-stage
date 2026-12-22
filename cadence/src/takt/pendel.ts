/* Der Lauf der Rivalen-Nadel in Ruhe: ein gedämpftes Pendel, das kleine eigene Impulse bekommt.
   Einmal vorgerechnet, dann dreht der Browser allein (kein 3D, kein JavaScript pro Bild). */
const TAU = Math.PI * 2;
export interface Lauf { winkel: number[]; dauer: number; bei: (t: number) => { a: number; p: number } }

/** a = Ausschlag, T = Dauer eines Hin und Her, p = Phase am Anfang. Der Lauf endet genau da, wo er anfängt. */
export function rivalenLauf(a: number, T: number, p: number, schlaege = 6): Lauf {
  const dauer = T * schlaege; const n = Math.round(dauer * 20); const w = TAU / T;
  // Stöße: Zeitpunkt (Anteil), Stärke. Jeder klingt ab, bevor der Lauf von vorn beginnt.
  const stoesse: [number, number][] = [[0.13, 0.2], [0.41, -0.15], [0.62, 0.24]];
  const huelle = (t: number) => stoesse.reduce((s, [z, k]) => { const d = t - z * dauer; return d > 0 ? s + k * (1 - Math.exp(-d * 9)) * Math.exp(-d * 1.15) : s; }, 1);
  const zitter = (t: number) => stoesse.reduce((s, [z, k]) => { const d = t - z * dauer; return d > 0 ? s + a * k * 0.32 * Math.exp(-d * 3.4) * Math.sin(d * 17) : s; }, 0);
  const rest = huelle(dauer) - 1; // winziger Rest, gleichmäßig verteilt, damit der Übergang nicht ruckt
  const wink = (t: number) => a * (huelle(t) - (rest * t) / dauer) * Math.cos(w * t + p) + zitter(t) * (1 - t / dauer);
  return { winkel: Array.from({ length: n + 1 }, (_, i) => wink((i / n) * dauer)), dauer, bei: (s) => { const t = ((s % dauer) + dauer) % dauer; return { a: a * huelle(t), p: p + w * t }; } };
}
