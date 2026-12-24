/* Kopfzeile jeder Ansicht: Titel links, dein Profil als Glaskreis rechts */
import { initials } from '../core/basis.jsx';
import { Avatar, Press, useApp } from './kit.jsx';

export function ProfilKnopf() {
  const { profile, openProfil } = useApp(); const bild = profile.photos && profile.photos[0];
  return <Press scale={0.92} onClick={() => openProfil()} aria-label="Dein Profil" className="soft klar grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full">{bild ? <Avatar src={bild} name={profile.name} size={43} hell /> : <span className="text-f18 text-grau" translate="no">{initials(profile.name).charAt(0)}</span>}</Press>;
}
/** Oben etwas Luft im Titel, sonst fehlt großen Buchstaben ihr Akzent (É, Ü) */
export function Kopf({ titel, children = null }) {
  return (
    <div className="flex min-h-[52px] items-center gap-2 px-5">
      <h1 className="serif min-w-0 -mt-1.5 flex-1 truncate pb-1 pt-1.5 text-f34 leading-[1.1]">{titel}</h1>
      {children}
      <ProfilKnopf />
    </div>
  );
}
