/* Adresse und öffentlicher Schlüssel des Servers. Dieser Schlüssel darf jeder sehen, er steht in jeder App:
   Er sagt nur „ich bin Orcaloo“. Was jemand lesen und schreiben darf, entscheidet allein die Datenbank (Row Level Security).
   Beide Werte gesetzt → Cloud. Beide leer ("") → Demo nur auf diesem Gerät. Der geheime Schlüssel (service_role) gehört nie in diesen Code. */
export const SUPABASE_URL = process.env.CAD_URL || 'https://tjyhqmadpuxvghuepexp.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable__ZD5kavcIoh89te6NKpr9A_WMpPp36c';
export const CLOUD = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
/** Kennung dieses Baus, damit ein Absturzbericht zur richtigen Fassung passt. build.mjs setzt sie ein. */
export const BAU = '__BAU__';
