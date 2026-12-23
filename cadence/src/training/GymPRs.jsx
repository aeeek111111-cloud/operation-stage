/* Bester Satz je Übung */
import { useMemo } from 'react';
import { Medal } from 'lucide-react';
import { loc } from '../lib/i18n.js';
import { kgStr, prBoard } from './analyse.js';

export function GymPRCard({ acts }) {
  const list = useMemo(() => prBoard(acts).slice(0, 5), [acts]);
  if (!list.length) return null;
  return (
    <div className="card rim mt-3 rounded-[26px] p-4">
      <p className="flex items-center gap-1.5 text-f16 font-semibold"><Medal size={15} /> Gym-PRs</p>
      <p className="text-f12 text-grau">Bester Satz je Übung · geschätztes 1RM (Epley)</p>
      <div className="mt-2">
        {list.map((p, i) => (
          <div key={p.label} className={`flex items-center gap-3 py-2 ${i ? 'border-t hair' : ''}`}>
            <span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold">{p.label}</span>
              <span className="text-f12 text-grau">{kgStr(p.w)} × {p.reps} · {new Date(p.at).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}</span></span>
            <span className="tnum text-f16 font-semibold tracking-[-0.02em]">{kgStr(p.v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
