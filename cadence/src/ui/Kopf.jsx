/* Kopfzeile jeder Ansicht: Titel links, dein Profil hinter dem Bild rechts */

import { Avatar, Press, useApp } from './kit.jsx';

export function Kopf({ titel, klein = null, children = null }) {
  const { profile, openProfil } = useApp();
  return (
    <div className="flex min-h-[48px] items-center gap-2 px-5">
      {titel ? <h1 className="serif min-w-0 flex-1 truncate pb-1 text-f34 leading-[1.1]">{titel}</h1> : <h1 className="serif min-w-0 flex-1 pb-1 text-f24 leading-[1.15]">{klein}</h1>}
      {children}
      <Press scale={0.92} onClick={() => openProfil()} aria-label="Dein Profil" className="chrome flex rounded-full p-[2px]"><Avatar src={profile.photos[0]} name={profile.name} size={38} /></Press>
    </div>
  );
}
