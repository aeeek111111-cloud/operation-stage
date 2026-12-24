/* Verlauf und Herzfrequenz-Zonen */
import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { EASE, WD, clamp, de, useWidth, tagNr } from '../core/basis.jsx';
import { Segmented } from '../ui/kit.jsx';
export function PerformanceChart({ tr }) {
  const [range, setRange] = useState('week');
  const [sel, setSel] = useState(null);
  const ref = useRef(null); const w = useWidth(ref);
  const data = range === 'week' ? tr.week : tr.month;
  const n = data.length, h = 172, padT = 26, padB = 22;
  const total = data.reduce((a, b) => a + b, 0), active = data.filter((v) => v > 0).length, avg = total / n;
  const max = Math.max(1, ...data) * 1.12;
  const gap = range === 'week' ? 12 : 3, bw = w ? (w - gap * (n - 1)) / n : 0;
  const yOf = (v) => padT + (1 - v / max) * (h - padT - padB);
  const base = h - padB;
  useEffect(() => setSel(null), [range]);
  const pick = (e) => { const r = e.currentTarget.getBoundingClientRect(); const s = r.width / w; setSel(clamp(Math.floor(((e.clientX - r.left) / s) / (bw + gap)), 0, n - 1)); };
  const label = (i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return range === 'week' ? WD[d.getDay()] : tagNr(d); };
  return (
    <section className="card rim mt-3 rounded-[28px] p-4">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-f16 font-semibold">Leistung</p><p className="text-f12 text-grau">Distanz pro Tag · {range === 'week' ? 'letzte 7 Tage' : 'letzte 30 Tage'}</p></div>
        <Segmented small value={range} onChange={setRange} label="Zeitraum" options={[{ value: 'week', label: 'Woche' }, { value: 'month', label: 'Monat' }]} className="w-[138px] shrink-0" />
      </div>
      {!total ? <p className="mt-3 text-f16 leading-[30px] text-grau">Noch keine Strecke.</p> : <div className="mt-3 flex items-baseline gap-2"><span className="tnum text-f24 font-semibold tracking-[-0.02em]">{de(total)}</span><span className="text-f14 text-grau">km an {active} {active === 1 ? 'Tag' : 'Tagen'} · <svg width="14" height="2" aria-hidden="true" className="mb-[4px] mr-1 inline-block align-baseline"><line x1="0" x2="14" y1="1" y2="1" stroke="#111113" strokeOpacity=".45" strokeDasharray="3 2" /></svg>Ø {de(avg)} km pro Tag</span></div>}
      <div ref={ref} className="relative mt-1 w-full" style={{ height: h }}>
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 touch-none" onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)} role="img" aria-label={`Distanz pro Tag, insgesamt ${de(total)} Kilometer`}>
            <line x1="0" x2={w} y1={base + 0.5} y2={base + 0.5} stroke="#111113" strokeOpacity=".12" />
            {total > 0 && <line x1="0" x2={w} y1={yOf(avg)} y2={yOf(avg)} stroke="#111113" strokeOpacity=".35" strokeDasharray="3 4" />}
            {data.map((v, i) => {
              const x = i * (bw + gap); const y = v > 0 ? yOf(v) : base - 2; const bh = base - y; const on = sel === i; const today = i === n - 1;
              const fill = on || (sel == null && today) ? '#111113' : v > 0 ? '#E4E4E9' : '#E4E4E9';
              return (
                <g key={`${range}-${i}`}>
                  <motion.rect x={x} width={bw} rx={Math.min(4, bw / 2)} fill={fill} fillOpacity={sel != null && !on ? 0.5 : 1} initial={{ y: base, height: 0 }} animate={{ y, height: bh }} transition={{ duration: 0.8, ease: EASE, delay: i * (range === 'week' ? 0.05 : 0.012) }} />
                  {v > 0 && <rect x={x} y={base - Math.min(4, bh)} width={bw} height={Math.min(4, bh)} fill={fill} fillOpacity={sel != null && !on ? 0.5 : 1} />}
                  {(range === 'week' || (n - 1 - i) % 7 === 0) && <text x={x + bw / 2} y={h - 5} textAnchor="middle" fontSize="12" fill={today ? '#111113' : '#58585E'} fontWeight={today ? 600 : 400}>{label(i)}</text>}
                </g>
              );
            })}
          </svg>
        )}
        {sel != null && w > 0 && (
          <div className="chrome pointer-events-none absolute rounded-[12px] px-2.5 py-1 text-center text-f12 font-semibold" style={{ left: clamp(sel * (bw + gap) + bw / 2 - 46, 0, w - 92), top: Math.max(0, yOf(data[sel]) - 34), width: 92 }}>
            <span className="tnum">{data[sel] > 0 ? `${de(data[sel])} km` : 'Ruhetag'}</span>
          </div>
        )}
      </div>
    </section>
  );
}
