/* Kopfzeile jeder Ansicht: Titel links, dein Profil hinter dem Bild rechts */
import React from 'react';
import { Avatar, Press, useApp } from './kit.jsx';

export function Kopf({ titel, klein = null, children = null }) {
  const { profile, openProfil } = useApp();
  return (
    <div className="flex min-h-[48px] items-center gap-2 px-5">
      {titel ? <h1 className="min-w-0 flex-1 truncate text-f28 font-bold tracking-[-0.03em]">{titel}</h1> : <p className="min-w-0 flex-1 truncate text-f14 font-medium text-grau">{klein}</p>}
      {children}
      <Press scale={0.92} onClick={() => openProfil()} aria-label="Dein Profil" className="rounded-full"><Avatar src={profile.photos[0]} name={profile.name} size={40} ring /></Press>
    </div>
  );
}
