# AVRAN (vormals CADENCE): APEX-Audit, Marktlücken, Rebranding und Umsetzung

**Stand:** 13.12.2026
**Branch:** `claude/cadence-mobile-app-yj9lp3`. Die Direktive verlangte `rebrand/apex-audit-upgrades`, aber diese Session darf nur auf diesen Branch pushen.
**Commits:** `7ab203a`, `82e7a10` sowie der Commit mit diesem Bericht.

**Regeln dieses Berichts**
- Jede Aussage hat einen Beleg: eine Quelle, eine Messung oder eine Code-/DB-Stelle.
- Was nicht gemessen werden konnte, steht als `[DATENLÜCKE: …]` im Text.

---

## Phase 0: Reconnaissance und Datenlage

| Bereich | Befund | Beleg |
|---|---|---|
| Codebasis | Single-File-React-App (`cadence/App.jsx`, 9 347 Zeilen). Dazu `brand.js` (neu), `analytics.js` (neu) und `build.mjs` (esbuild, inline). Build: `index.html` mit 874 KB. | `wc -l`, Build-Ausgabe |
| Backend | Supabase-Projekt `tjyhqmadpuxvghuepexp`. **19 Tabellen in `public`, alle mit RLS**, Zugriffe über `security definer`-RPCs mit `search_path ''`. | `pg_class.relrowsecurity` (0 Tabellen ohne RLS) |
| Advisors vorher | Sicherheit: 10× gewollte Definer-RPCs, 1× „Leaked Password Protection aus“. Performance: 1× Fremdschlüssel ohne Index (`reports.reporter_id`), 2× ungenutzte Indizes. | `/v1/projects/…/advisors/*` |
| Advisors nachher | Sicherheit: 14× gewollte Definer-RPCs (4 neue), 1× Leaked-Password-Schutz (erst ab Pro-Plan). Performance: nur noch 2 ungenutzte Indizes (INFO). | Advisor-Lauf nach Migration |
| Nutzungsdaten | **3 Accounts** (der erste vom 07.12.2026), 2 Aktivitäten, **0 Reviere**, 1 Pact, 3 Freundschaften, 6 Nachrichten, 57 Clubs. | Aggregat-Abfrage, keine personenbezogenen Daten |
| Analytics | Vorher kein Tracking. | Code-Suche |
| Live-URL | `aeeek111111-cloud.github.io` ist im Sandbox-Proxy gesperrt. Getestet wurde deshalb das identische Build-Artefakt (`cadence/index.html`) im iPhone-15-Pro-Viewport gegen die echte Supabase-Instanz. | `[DATENLÜCKE: kein Live-Crawl der Pages-URL]` |
| „CADENCE“-Vorkommen | Alle sichtbaren Vorkommen sind umgestellt: UI, Rechtstexte, Share-Texte, ICS, Exporte, Meta/OG, Manifest, Capacitor-`appName` und README. Interne IDs sind bewusst unverändert (siehe Checkliste). | `grep` nach dem Rebrand |

**Konsequenz:** Funnel-, Retention- und Kohortenaussagen sind mit 3 Accounts statistisch wertlos. Alle Drop-off-Aussagen in 1.4 sind deshalb **Hypothesen aus der Flow-Analyse** und als solche markiert.

---

## Phase 1: Forensische 360°-Analyse

### 1.1 Brand, UI/UX und Polish

**5-Sekunden-Test, vorher (CADENCE):**
- Der Auth-Claim lautete „Finde Menschen mit deinem Tempo.“
- Der Wizard fragt Foto, Prompts und Dating-Modus ab.
- (a) **Was macht die App?** Unklar: Matching-App, Lauf-Tracker oder Revier-Spiel.
- (b) **Welcher Status oder Nutzen?** Unklar.
- (c) **Was ist der erste Klick?** Registrieren, ohne Versprechen.
- **Ergebnis: durchgefallen.**

**Nachher (AVRAN):**
- Tagline „Lauf vorneweg. Halte dein Revier.“
- Claim „Erobere Reviere. Steig im Rang. Fordere Freund:innen heraus.“
- Damit beantworten Auth-Screen und Intro (a) und (b) in einer Zeile.
- (c) bleibt die Registrierung. Ein Gast-/Demo-Modus vor dem Account fehlt (siehe ICE-Liste).

**Kontrast (gemessen, WCAG 2.2 AA):**

| Token | Nutzung | Kontrast auf #F7F6F2 | Status |
|---|---|---:|---|
| `#A7ABB1` (Tertiärtext) | 48× | 2,13:1 | durchgefallen → ersetzt |
| `#7E838A` (Sekundärtext) | 161× | 3,53:1 | durchgefallen → ersetzt |
| `#686C72` (neu, Text) | 194× | 4,88:1 (4,68:1 auf #F3F1EC) | AA bestanden |
| `#8E9298` (neu, dekorative Icons) | 15× | 2,89:1 auf #F7F6F2 | dekorative Icons sind von der Kontrastregel ausgenommen (SC 1.4.11) |

Prüfung mit **axe-core 4** (Regel `color-contrast`) auf Home, Statistik und Profil/Einstellungen mit echtem Account:
- **0 Verstöße.**
- 15–32 Knoten je Screen sind „unbestimmbar“: Text über Fotos und Verläufen, den axe nicht berechnen kann.
- `[DATENLÜCKE: Liquid-Glass-Karten über Kartenkacheln nicht automatisch prüfbar]`

**Edge-Case-Audit:**

| Zustand | Vorher | Nachher |
|---|---|---|
| 0 Freund:innen → Pacts | Karte **komplett unsichtbar** (`if (!list.length && !friendIds.length) return null`), im PactSheet nur ein Sackgassen-Text | Karte immer sichtbar, Button „Herausfordern“ öffnet den Duell-Link |
| 0 Reviere | Kein Hinweis auf Home | Revier-Wache als Leerzustand: „Noch kein Revier“ + CTA „Erstes Revier sichern“ |
| Lauf < 0,9 km | Kein Revier, **keine Erklärung** | Toast „Reviere zählen ab 1 km Strecke – diesmal X km“ |
| Unplausibles Tempo | Wurde gewertet | Toast mit Grund (Ø-Tempo bzw. Anteil über der Tempo-Grenze) |
| Story-Export Index-Stufe | Dateiname `cadence-cadence-gold.png` (doppeltes Präfix) | `avran-index-gold.png` |
| Offline / Fehler | Vorhanden: Karte offline, Netzwerk-Toasts, ErrorBoundary | Unverändert, neue RPC-Fehler werden auf dieselben Toasts gemappt |

### 1.2 Nutzer-Flows und Time-to-First-Reward

`[DATENLÜCKE: Keine Zeitmessung echter Nutzer:innen.]` Die Angaben unten sind Schritte und Klicks aus dem Code und dem E2E-Durchlauf.

| Flow | Schritte bis zur ersten Belohnung | Reibung (psychologisch) |
|---|---|---|
| **1. Start → Auth → Onboarding → Permissions** | Intro (4 Akte, überspringbar) → E-Mail + Passwort → **E-Mail-Bestätigung außerhalb der App** (`mailer_autoconfirm: false`) → Wizard mit 5 Schritten: (1) Foto, Name, Alter, Stadt (**Foto Pflicht**), (2) Sport, Pace, Wochenziel, (3) **zwei Dating-Prompts**, (4) Apple Health, (5) Modus Sport/Dating | 7+ Bildschirme und ein App-Wechsel **vor dem ersten Wert**. Foto- und Prompt-Pflicht sind Dating-App-Muster und für Läufer:innen eine Vertrauens- und Aufwandshürde. |
| **2. Erste Aktivität → erstes Revier** | Live-GPS starten (Standort- und Motion-Permission) → **mehr als 900 m** laufen (die ersten und letzten 400 m zählen nicht) → speichern → Toast „X Reviere gesichert“ | Bei 6:00 min/km etwa **5,5 Minuten Lauf**, bevor überhaupt etwas passiert. Health- und GPX-Importe beanspruchen **keine** Reviere (nur Live-GPS). |
| **3. Athleten-Index** | Sofort sichtbar, aber ein neuer Account zeigt „00 · Bronze“ | Der Aufstieg ist über „Details“ (Volumen, Konstanz, Leistung, Intensität) erklärt. Die erste Belohnung braucht aber mehrere Einheiten. |
| **4. Social (Pacts, Matching)** | Vorher: Freundschaft (Anfrage + Annahme) → Pact → Gegenzeichnung. **Mit 0 Freund:innen unmöglich.** Nachher: Duell-Link → teilen → die Gegenseite registriert sich → Annahme macht beide zu Freund:innen und startet den Pact. | Matching braucht lokale Dichte. Bei 3 Accounts wirkt jeder Social-Screen leer. |

### 1.3 Technik, Anti-Cheat, Performance und Security

**Befunde, die in diesem Durchlauf behoben wurden:**

| # | Schwere | Befund | Fix | Verifikation |
|---|---|---|---|---|
| F1 | **Hoch** | `claim_territory` gab `owner_id` und `owner_name` des aktuellen Besitzers an **jeden** Aufrufer zurück. Mit einem 1-Punkt-Claim ließ sich jedes Revier deanonymisieren, obwohl `territories_near` Namen nur an Freund:innen zeigt. | Rückgabe wird maskiert: ID und Name nur für sich selbst und Freund:innen | Backend-Test „B (kein Freund) zu schwach: Besitzer maskiert“ ✔ |
| F2 | **Hoch** | Keine Tempo-Plausibilität. Der Live-Tracker verwirft nur Sprünge über `vmax` (Lauf/Gehen 12 m/s = **43 km/h**). Auto, Bus oder E-Scooter im Stadtverkehr zählten als Lauf. | `trackCheck`: Abschnitte über der Sport-Grenze (10-s-Fenster; Lauf 26, Gehen 14, Rad 60 km/h) zählen nicht. Über 15 % der Strecke oder ein Ø-Tempo über `AVG_CAP` (Lauf 21 km/h ≈ Marathon-Weltrekord) → keine Reviere. | 9 synthetische Spuren (siehe unten) ✔ |
| F3 | Mittel | Kein Rate-Limit auf Claims | Serverseitig 120 Felder pro Stunde und 400 pro 24 h (`territory_claim_log`, 48 h Aufbewahrung) | „Rate-Limit greift (121. Claim/Stunde)“ ✔ |
| F4 | Mittel | Gespeichert wurde die **vom Client gelieferte** Position. Ein manipulierter Client hätte die exakte Wohnadresse statt des Hex-Mittelpunkts ablegen können. | Der Server berechnet den Hex-Mittelpunkt selbst und speichert nur diesen | Test „Gespeichert wird der Hex-Mittelpunkt“ ✔ |
| F5 | Mittel | Home-Zone-Privacy nur über die ersten und letzten 400 m. Eine Runde, die mitten durch die eigene Straße führt, beansprucht das Wohn-Hex. | **Privatzone** in den Einstellungen: 500 m oder 1 km Radius plus eine Hex-Breite Puffer, gespeichert **nur auf dem Gerät** | E2E „Privatzone gesetzt (nur lokal, 500 m)“ ✔ |
| F6 | Niedrig | `profiles.lat/lng` ist für alle nicht blockierten Accounts lesbar. Die App rundet auf 2 Nachkommastellen, der Server erzwang das nicht. | Trigger `profiles_coarse_location` rundet serverseitig | Test ✔ (52,123456 → 52,12) |
| F7 | Niedrig | Passwort-Minimum serverseitig 6 Zeichen, im Client 8 + Ziffer (per API umgehbar) | Auth-Config `password_min_length` = 8 | Management-API-Antwort ✔ |
| F8 | Niedrig | Leaked-Password-Schutz aus | **Nicht möglich:** API antwortet `entitlement_required` (erst ab Pro-Plan) | Checkliste |
| F9 | Info | Fremdschlüssel `reports.reporter_id` ohne Index | `reports_reporter_idx` | Advisor ✔ |
| F10 | Info | Datenschutztext erwähnte Reviere nicht | Neuer Abschnitt „Reviere“ (nur Mittelpunkte, keine Spur, Privatzone, Namen nur für Freund:innen) | Code |

**Anti-Cheat-Test** (`trackCheck`, synthetische Spuren mit 2-s-Takt):

| Szenario | Gewertet? |
|---|---|
| Lauf 12 km/h, 30 min | ✔ ja |
| Lauf mit 20-s-Sprint auf 30 km/h | ✔ ja (3 % über der Grenze) |
| Halbmarathon 19 km/h (Elite) | ✔ ja |
| Lauf + 10 min Bus mit 30 km/h | ✘ nein (56 %) |
| „Lauf“ komplett im Auto mit 45 km/h | ✘ nein |
| E-Scooter als „Lauf“ mit 22 km/h | ✘ nein (Ø über 21 km/h) |
| Gehen + 5 min Auto mit 50 km/h | ✘ nein |
| Gehen 6 km/h | ✔ ja |
| Rad 28 km/h | ✔ ja |

**Offene Restrisiken (ehrlich):**
- **GPS-Spoofing** (Fake-GPS-Apps, Simulator-Routen) ist im Web-Client nicht erkennbar. Der Server sieht keine Spur, weil das eine bewusste Privacy-Entscheidung ist, und kann sie deshalb auch nicht validieren.
- **E-Bike ≤ 25 km/h** ist ohne Leistungs- oder Herzfrequenzdaten nicht von einer starken Radfahrerin zu unterscheiden.
- Zum Maßstab: Strava hat per Machine Learning 2,3 Mio. E-Bike- und 1,6 Mio. Fahrzeug-Aktivitäten aus Ranglisten entfernt ([BikeRadar](https://www.bikeradar.com/news/strava-deletes-2-3m-electric-bike-activities), [Cycling Weekly](https://www.cyclingweekly.com/news/strava-wipes-4-45-million-activities-in-hunt-against-cheats)). Cheating ist bei Ranglisten-Mechaniken also ein Massenphänomen und kein Randfall.
- Nächster Schritt: Native HealthKit-Workouts mit Herzfrequenz als „verifiziert“ höher gewichten (ICE #9).

**Performance:**
- Bundle 874 KB (inline, ohne Code-Splitting). supabase-js kommt vom CDN, Leaflet mit Kartenkacheln.
- `territories_near` liefert höchstens 600 Hexe, die Karte lädt höchstens alle 20 s neu.
- `[DATENLÜCKE: Keine Feld-Messung von Web Vitals, Akku oder Render-Zeit bei 600 Hexen.]`

### 1.4 PostHog- und Retention-Forensik

`[DATENLÜCKE: Kein PostHog-Projekt verbunden, 3 Accounts. Top-5-Drop-offs sind deshalb nicht gemessen, sondern aus der Flow-Analyse abgeleitete Hypothesen.]`

**Top-5-Drop-off-Hypothesen:**

| # | Hotspot | Psychologische Ursache | Messung (jetzt instrumentiert) |
|---|---|---|---|
| 1 | E-Mail-Bestätigung außerhalb der App | Kontextwechsel, „später“ wird zu „nie“ | `signup_completed` → `login_completed` |
| 2 | Wizard-Schritt 1 (Foto-Pflicht) und Schritt 3 (Dating-Prompts) | Aufwand und Exposition vor jedem Nutzen; Dating-Framing schreckt reine Sportler:innen ab | `onboarding_step_completed {step}` |
| 3 | Erster Live-Lauf: Standort verweigert oder Lauf < 0,9 km | Kein Belohnungsmoment, vorher still | `permission_result`, `gps_session_finished {km, hexes}` |
| 4 | Leere Social-Screens (0 Freund:innen, 3 Accounts) | „Geisterstadt“-Effekt, sozialer Beweis fehlt | `friend_request_sent`, `duel_link_created` |
| 5 | Pact hängt in „pending“ | Die Gegenseite reagiert nicht, das Versprechen verpufft | `pact_created` → `pact_accepted` |

**North-Star-Metrik: Wöchentliche Revier-Läufer:innen (WRL).** Gezählt werden Personen mit mindestens einem `territory_claimed` mit `held ≥ 1` in 7 Tagen. Das bildet Bewegung, Fairness (nur plausible Einheiten) und das Kernspiel in einer Zahl ab.

**Retention-Trigger:**
- **D1:** erstes gehaltenes Revier innerhalb von 24 h nach `signup_completed`.
- **D7:** eine soziale Bindung, also `duel_link_redeemed` oder `pact_accepted`.
- **D30:** ein Verfallszyklus überlebt, also `territory_claimed` in 2 verschiedenen Wochen plus `territory_watch_cta`.

**Event-Taxonomie (umgesetzt in `cadence/analytics.js`):**

| Event | Pflicht-Properties |
|---|---|
| `app_opened` | `logged_in`, `phase` |
| `signup_completed` / `login_completed` | `method` |
| `onboarding_step_completed` | `step` (1–4) |
| `onboarding_completed` | `sports`, `mode`, `photo` |
| `permission_result` | `kind`, `granted` |
| `gps_session_started` | `sport`, `motion` |
| `gps_session_finished` | `sport`, `km` (Bucket), `min` (Bucket), `hexes`, `plausible` |
| `territory_claimed` | `sport`, `tried`, `held`, `taken` |
| `territory_rejected` | `sport`, `share`, `avg_over` |
| `territory_watch_viewed` | `state` (empty/safe/fading/lost), `held`, `fading`, `lost` |
| `territory_watch_cta` | `kind` (run/map), `state` |
| `activity_saved` | `count`, `source`, `sport` |
| `index_viewed` / `tier_unlocked` | `tier`, `score` |
| `pact_created` | `type`, `days`, `via` |
| `pact_accepted` / `pact_declined` | keine |
| `duel_link_created` / `duel_link_opened` / `duel_link_redeemed` | `type`, `days` |
| `friend_request_sent` / `friend_request_accepted` | keine |
| `story_shared` | `kind`, `via` |
| `profile_link_shared` | `via` (share/copy/duel) |
| `photo_uploaded` | `kind` (profile/proof) |
| `analytics_consent` | `granted` |

**Super-Properties:** `native`, `standalone`, `brand`.

**Identität:**
- `distinct_id` ist vor dem Login eine zufällige Geräte-ID und danach die pseudonyme Supabase-UUID; `$identify` verknüpft beide.
- `[DATENLÜCKE: User-Properties (`$set`: Tier, Modus, Stadt-Bucket) noch nicht umgesetzt.]`

**Datenschutz:**
- Opt-in in den Einstellungen; der Schalter erscheint erst, wenn ein Projekt-Key gesetzt ist.
- Whitelist: nur Zahlen, Booleans und Kennungen bis 40 Zeichen. Keine Namen, E-Mails, Koordinaten, Freitexte oder URLs.
- EU-Host `eu.i.posthog.com`.
- E2E-geprüft: 0 personenbezogene Daten in den Batches.

**Empfohlene Funnels in PostHog:**
- **Aktivierung:** `signup_completed` → `onboarding_completed` → `gps_session_started` → `gps_session_finished (plausible = true)` → `territory_claimed (held ≥ 1)`.
- **Viral:** `duel_link_created` → `duel_link_opened` → `signup_completed` → `duel_link_redeemed`.
- **Verteidigung:** `territory_watch_viewed (state ∈ {lost, fading})` → `territory_watch_cta` → `gps_session_started` innerhalb von 48 h.

**Alerts:**
- `territory_rejected` über 10 % der `gps_session_finished` pro Tag (Cheat-Welle oder Tracking-Bug).
- Conversion `duel_link_opened` → `duel_link_redeemed` unter 30 %.
- `gps_session_started` ohne `finished` über 25 % (Abstürze, Akku).

---

## Phase 2: Wettbewerbsmatrix

`[DATENLÜCKE: Keine systematische Auswertung von 1–3-Sterne-Reviews per Store-Scraping.]` Die Spalte „Schwäche“ stützt sich auf Presseberichte, Store-Snippets und Foren.

| App | Kern-USP | Onboarding | Dopamin-/Retention-Loop | Viralität | Preismodell | Größte Schwäche (Beleg) | Wo wir schlagen / verlieren |
|---|---|---|---|---|---|---|---|
| **Strava** | Größtes Sport-Netzwerk, Segmente | Account + Geräte-Sync | Kudos, Segmente/KOM, Challenges | Feed, Clubs, Follows | 11,99 $/Monat, 79,99 $/Jahr (US) ([Strava](https://strava.com/pricing)) | Preiserhöhungen ([BikeRadar](https://www.bikeradar.com/news/strava-hikes-monthly-subscription-cost-by-more-than-25-per-cent), [road.cc](https://road.cc/index.php/news/strava-criticised-after-monthly-price-rises-30-percent-298449/)); Cheating auf Ranglisten in Millionenhöhe (siehe 1.3) | **Verlieren:** Netzwerk, Integrationen, Datenhistorie. **Schlagen:** Revier und Verlust als Spiel; Duell ohne bestehendes Netzwerk |
| **Garmin Connect** | Geräte-Ökosystem, Gesundheitsdaten | Kommt mit der Uhr | Badges, Body Battery | Gering | Kostenlos; Connect+ 6,99 $/Monat bzw. 69,99 $/Jahr seit 03/2025 | Starker Gegenwind gegen Connect+ ([TechRadar](https://www.techradar.com/health-fitness/smartwatches/furious-garmin-users-revolt-over-new-subscription-service-we-need-to-take-a-firm-stand), [Android Authority](https://www.androidauthority.com/everyone-hates-garmins-new-paid-connect-subscription-3544565)) | **Verlieren:** Sensorik. **Schlagen:** Spiel-Ebene, keine Hardware nötig |
| **Nike Run Club** | Kostenlose Guided Runs | Nike-Account | Achievements, Guided Runs | Gering | Kostenlos | Wiederkehrende Sync-Probleme mit Apple Watch und Garmin ([Apple Community](https://discussions.apple.com/thread/254918688), [Garmin-Forum](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/406784/garmin-not-syncing-with-nike-run-club)) | **Verlieren:** Marke, Coaching-Inhalte. **Schlagen:** Rivalität, Status, Revier |
| **INTVL** | Weltweites Territory-Running, Monatswettbewerbe | Account, GPS | Reviere erobern und verlieren | Rivalität, Wettbewerbe | Kostenlos + In-App-Käufe/Abo | „Hört ohne Warnung auf zu tracken“, Kritik am Bezahlmodell; Reviewer raten, Start/Ziel zu Hause zu verbergen ([Google Play](https://play.google.com/store/apps/details?id=com.intvl.app), [fueledbylolz](https://fueledbylolz.com/2026/06/09/intvl-running-app-review/)). App Store ca. 4,5 bei ~12,8 Tsd. Bewertungen ([Kotaku-Listing](https://kotaku.com/download/intvl)) | **Verlieren:** Reichweite, Preise. **Schlagen:** eingebaute Privatzone, transparente Anti-Cheat-Gründe, Duell-Link, Athleten-Index |
| **„Conquer“** | `[DATENLÜCKE: Keine App mit exakt diesem Namen gefunden.]` Nächstliegend: *Territory Conquest*, *Captivate: Run, Claim, Conquer*, *RunWar: Run, Claim, Conquer* ([App Store](https://apps.apple.com/us/app/id6759222814), [App Store](https://apps.apple.com/us/app/id6749895563), [App Store](https://apps.apple.com/app/id6766222248)) | n/v | Loop-Capture, Verfall, Ranglisten | n/v | n/v | n/v | **Beleg, dass Territory allein kein Burggraben ist** |
| **KYRO** (Direktkonkurrent aus dem Naming-Check) | Revier durch geschlossene Laufrunden | Kostenlos, nur iPhone | Gebiet wächst, Clubs, geplante Marken-Missionen | Freundes-Einladungen | Kostenlos | `[DATENLÜCKE]` | ([App Store](https://apps.apple.com/app/id6755943100), [Dexerto](https://www.dexerto.com/gaming/new-running-app-turns-your-neighborhood-into-a-real-life-civ-7-game-3389630/)) Genau dieselbe Kategorie |
| **Wandrer** | Prozent erkundeter Straßen je Stadt | Strava-Verknüpfung | Fortschritts-Prozent | Gering | `[DATENLÜCKE: Preisseite nicht abrufbar]` | `[DATENLÜCKE]` | Idee „Stadt-Prozent“ übernehmen (ICE #5) |
| **Run An Empire** | Territory plus Zivilisations-Progression, Strava-Sync | Kostenlos | Gebiete, Münzen, Zeitalter | Nachbarn als Gegner | Kostenlos + In-App-Käufe | **Cheater, Bugs bei gewerteten Läufen, zu wenige aktive Spieler:innen, Progression endet zu früh** ([App Store](https://apps.apple.com/us/app/run-an-empire/id1073986257)) | Belegt die Lücken 1 (Kaltstart) und 3 (Fair Play) |
| **WHOOP** | Recovery-/Strain-Score als Statussymbol | Hardware + Abo | Täglicher Recovery-Score | Teams | One 199 $, Peak 239 $, Life 359 $ pro Jahr inkl. Gerät ([Engadget](https://engadget.com/2242774/most-expensive-whoop-membership-life-why-pay/), [WHOOP](https://whoop.com/us/en/membership/)) | `[DATENLÜCKE]` | **Schlagen:** Athleten-Index (0–100) gratis, ohne Hardware. **Verlieren:** physiologische Messtiefe |
| **Runna** | Personalisierte Trainingspläne | Plan-Fragebogen | Plan-Fortschritt | Gering | US 19,99 $/Monat bzw. 119,99 $/Jahr; UK ab 10.12.2026 £109,99/Jahr; Strava+Runna 149,99 $/Jahr ([the5krunner](https://the5krunner.com/2026/11/10/quick-read-runna-price-rise), [Runna-Support](https://support.runna.com/en/articles/18298149-changes-to-our-uk-subscription), [Tom's Guide](https://www.tomsguide.com/wellness/fitness/strava-and-runna-launch-joint-subscription-heres-what-you-need-to-know)) | Preis | Kein Coaching-Wettbewerb; Ergänzung statt Ersatz |
| **Matching-Apps** (Run with me, Runn, RunCats u. a.) | Trainingspartner:innen finden | Profil, Pace | Matches | Gering | Meist Freemium | `[DATENLÜCKE: keine Review-Daten]` | **Verlieren:** Fokus. **Risiko:** Unser Dating-Modus verwässert die Marke (Strategiefrage 3) |

**Brutalste Erkenntnis aus Phase 2:** Die Kategorie „Lauf-Reviere“ ist **voll**. Allein im App Store gibt es INTVL, KYRO, RunWar, Captivate, Territory Conquest, LandRush, Territory Run, TerriGo und Run An Empire ([Suchergebnis-Belege](https://apps.apple.com/app/landrush/id6762275276), [Territory Run](https://apps.apple.com/app/id6761985257)). Ein Hex-Revier allein ist kein Burggraben.

---

## Phase 3: Marktlücken

### Lücke 1: Kaltstart-Rivalität ohne Netzwerk ✅ *umgesetzt (Duell-Link)*

- **Beweis:**
  - Run-An-Empire-Rezensionen nennen „zu wenige aktive Spieler:innen“.
  - Unsere eigene DB hat 3 Accounts.
  - Pacts waren mit 0 Freund:innen **unerreichbar**; die Karte war unsichtbar.
- **Warum die Großen das ignorieren:** Strava und INTVL leben von vorhandener Dichte. Ihr Wachstum ist netzwerkgetrieben, nicht einladungsgetrieben.
- **Feature:**
  - Ein Pact per Link an eine beliebige Person: 7 Tage gültig, einmalig einlösbar.
  - Der Code übersteht die Registrierung (gespeichert in `localStorage`).
  - Die Annahme macht beide zu Freund:innen und startet den Pact sofort.
- **Viral- und Umsatz-Hebel:**
  - Jedes Duell ist eine qualifizierte Einladung mit eingebautem Grund zur Registrierung (K-Faktor).
  - Für AVRAN+ denkbar: mehrere parallele Duelle, Duell-Serien.

### Lücke 2: Verlustaversion statt Kudos ✅ *umgesetzt (Revier-Wache)*

- **Beweis:**
  - Die Loops von Strava und NRC sind positiv (Kudos, Badges).
  - Unser Spiel hatte bereits einen 14-Tage-Verfall und Übernahmen, aber **niemand erfuhr, dass er ein Revier verloren hat oder bald verliert**. Es gab keine Verlusthistorie in der DB.
  - Verlustaversion wiegt nach Kahneman/Tversky (1979) stärker als gleich großer Gewinn. Das ist ein externer Forschungsbefund, keine eigene Messung.
- **Warum die Großen das ignorieren:** Negative Emotionen widersprechen ihrem „positiven Community“-Markenkern.
- **Feature:**
  - Tabelle `territory_losses` und RPC `territory_watch`.
  - Home-Karte mit 4 Zuständen: leer, sicher, verblassend (> 11 Tage) und verloren (mit Name nur bei Freund:innen).
  - CTA „Zurückerobern“ bzw. „Karte“.
- **Viral- und Umsatz-Hebel:**
  - Native Push „Bea hat dein Revier am Kanal erobert“ (ICE #3).
  - AVRAN+ „Revier-Schild“: einmal pro Monat 7 Tage Verfallsschutz (ICE #10).

### Lücke 3: Fair Play als sichtbares Produktversprechen

- **Beweis:**
  - Strava musste Millionen Aktivitäten aus Ranglisten entfernen.
  - Run-An-Empire-Rezensionen nennen „Cheater“.
  - INTVL zahlt Preise und schafft damit Anreize zum Betrug.
- **Warum die Großen das ignorieren:** Abgelehnte Aktivitäten frustrieren zahlende Kund:innen. Sie filtern deshalb nur still in Ranglisten.
- **Feature:**
  - Jede Einheit bekommt einen sichtbaren Status „gewertet“ oder „nicht gewertet“ mit Grund. Der Grund ist umgesetzt; ein Badge ist offen.
  - HealthKit-Workouts mit Herzfrequenz gelten als „verifiziert“.
- **Hebel:** Vertrauen ist die Voraussetzung für Sponsoren-Ligen und lokale Preise („Local Rewards“ existieren bereits im Code).

### Lücke 4: Abo-Müdigkeit, also ein faires Free-Modell

- **Beweis:**
  - Garmin-Connect+-Gegenwind.
  - Strava-Preiserhöhung um mehr als 25 % monatlich.
  - Runna-Preiserhöhung; Strava+Runna kosten 149,99 $/Jahr.
  - WHOOP kostet bis 359 $/Jahr.
- **Warum die Großen das ignorieren:** Ihr Umsatzwachstum hängt am Preis pro Nutzer:in.
- **Feature:** Das Kernspiel bleibt kostenlos (Reviere, Index, Duelle). AVRAN+ verkauft nur Komfort und Status: Revier-Schild, Saison-Archiv, Story-Designs, erweiterte Analyse.
- **Hebel:** Niedriger Einstiegspreis als Differenzierung. `[DATENLÜCKE: Zahlungsbereitschaft nicht getestet.]`

### Lücke 5: Das Kleinstadt-Problem (Dichte)

- **Beweis:** Territory-Spiele brauchen Gegner. In einer Kleinstadt gibt es zu Beginn niemanden, der angreift, und damit keinen Verlust und keine Spannung (Run-An-Empire-Rezensionen).
- **Warum die Großen das ignorieren:** Sie optimieren für Metropolen.
- **Feature:**
  - **Stadt-Prozent:** Wie viel Prozent der Hexe deiner Stadt hältst du? Das funktioniert solo (Wandrer-Prinzip).
  - **Club-Reviere:** Die 57 Clubs sind bereits in der DB; die Hexe der Mitglieder zählen für den Club.
  - **Stadt-gegen-Stadt-Liga.**
- **Hebel:** Clubs als Multiplikatoren, lokale Sponsoren.

**Counter-Positioning (Burggraben):**
- Die Kombination aus Revier, Athleten-Index (0–100), verbindlichen Pacts und echtem Training ist einzigartig.
- Strava kann Reviere nicht ohne Selbstkannibalisierung einführen: Sie würden die Segmente entwerten und Verlust-Emotion in eine „positive“ Community bringen.
- INTVL und KYRO fehlt die Status-Ebene (Index) und die verbindliche 1:1-Wette.
- **Aber:** Jedes einzelne dieser Elemente ist kopierbar. Der Burggraben entsteht nur durch Dichte in ausgewählten Städten (Strategiefrage 2).

**Cold-Start-Knacker für eine einzelne Person in einer Kleinstadt:**
1. Revier-Wache mit Verfall: Selbst ohne Gegner verfällt das eigene Revier, und man muss es verteidigen.
2. Duell-Link an eine echte Bekannte statt Suche nach Fremden.
3. Stadt-Prozent als Solo-Fortschritt (offen, ICE #5).

---

## Phase 4: Naming

**Methode:**
- Live-Prüfung über die iTunes Search API (store-weit, DE und US), RDAP (`.com` bei Verisign, `.app` bei der Google Registry) und Websuche nach Marken.
- Ausschlussgründe (KONFLIKT) waren eine aktive App mit gleichem oder verwechselbarem Namen. Auswahl:
  - **KYRO** („KYRO: Run & Claim Territory“, Direktkonkurrent)
  - **SORVA** („Sorva: Running League“, Direktkonkurrent)
  - TAKT, METRON, KAIRN, VELAR, VANDR, TARVO, AVARO, ARKAN, RANKA, VELOX, DROMO, HEXA, STRATA, AXIAL, KARTA, NAVRA, VANTO, SEKTOR, REVIR, AUREL, VANTA, TESSEL, HEXRA, MARKA, AUREX, VELTA, ZENTA, RASK, RAVEX
- `.com`: **alle 10 Finalisten belegt** (RDAP 200).
- `[DATENLÜCKE: .io, Instagram und TikTok nicht prüfbar, weil die Hosts im Netz dieser Session gesperrt sind.]`

**Score-Gewichtung:**
- App-Store-Freiheit 30 %
- `.app`/`get…com` frei 15 %
- Markenlage 15 %
- Aussprache DE/EN 15 %
- Vibe (Prestige, Tempo, Revier) 15 %
- Passung zum bestehenden Metronom-A-Logo 10 %

| Name | Bedeutung / Vibe | Aussprache DE / EN | App-Store-Check | Domain-Check (13.12.2026) | Abo-Name | Score |
|---|---|---|---|---|---|---:|
| **AVRAN** | *avant* + *ran*: „vorneweg gelaufen“; Prestige, Tempo | DE „AW-ran“ / EN „AV-ran“ | **Frei** (DE + US) | .com belegt · **.app frei** · **getavran.com frei** | AVRAN+ | **8,6** |
| ZAVRA | Klangmarke, schnell, scharf | „ZAW-ra“ / „ZAV-ruh“ | **Risiko gering** (nur „Gavra 013“, Reise) | .com belegt · .app frei · getzavra.com belegt | ZAVRA+ | 7,4 |
| DAXON | Klangmarke, technisch, hart | „DAK-son“ / „DAX-on“ | **Frei** (DE + US) | .com belegt · .app frei · getdaxon.com frei | DAXON+ | 7,3 |
| KAVEN | Klangmarke, ruhig, edel | „KA-wen“ / „KAY-ven“ | Frei (US); DE ungeprüft | .com belegt · .app frei · getkaven.com belegt | KAVEN+ | 6,8 |
| ZARN | Kurz, aggressiv | „Tsarn“ / „Zarn“ (uneinheitlich) | Frei; DE ungeprüft | .com belegt · .app frei · getzarn.com frei | ZARN+ | 6,4 |
| NAVRO | Navigation + Tempo | „NAW-ro“ / „NAV-ro“ | Frei; US ungeprüft | .com belegt · .app belegt · getnavro.com frei | NAVRO+ | 6,1 |
| SARVO | Klangmarke, weich | „SAR-wo“ / „SAR-vo“ | Frei | .com, .app und getsarvo.com belegt | SARVO+ | 5,6 |
| AVREX | Klingt wie ein Medikament | „AW-rex“ / „AV-rex“ | Frei; DE ungeprüft | .com, .app und getavrex.com belegt | AVREX+ | 5,4 |
| HEXON | Hexagon-Bezug (Spielmechanik) | „HEK-son“ / „HEX-on“ | Frei | .com, .app und gethexon.com belegt | HEXON+ | 5,3 |
| ARDEA | Lat. „Reiher“, elegant, aber langsam | „AR-de-a“ (3 Silben) | Frei | .com, .app und getardea.com belegt | ARDEA+ | 4,9 |

**Markenlage:**
- **AVRAN:** Eine US-Marke ist eingetragen (Reg. 6 179 891, Pankesum Trading) in den Klassen 20/24/27 (Möbel, Textilien, Bodenbeläge). Das sind andere Waren als Software und Fitness-Dienste (Klassen 9/41/42), das Risiko ist daher gering. `[DATENLÜCKE: DPMA/EUIPO nicht recherchiert.]`
- **ZAVRA:** Zavra OÜ (estnische Agentur), eine angemeldete US-Marke in Klasse 21, dazu klangliche Nähe zur bekannten Marke ZARA.
- **Übrige Namen:** `[DATENLÜCKE: keine Markenrecherche]`.

### Deep-Dive Top 3

| | **AVRAN** | ZAVRA | DAXON |
|---|---|---|---|
| 5-Wort-Tagline | „Lauf vorneweg. Halte dein Revier.“ | „Sei schneller als dein Revier.“ | „Dein Rang. Deine ganze Stadt.“ |
| App-Store-Untertitel (≤ 30) | „Lauf-Reviere, Rang & Rivalen“ (28) | „Reviere erobern. Rang halten.“ (29) | „Lauf-Reviere & Athleten-Rang“ (28) |
| Icon-Konzept | **Unverändertes Metronom-A** (Initiale A). Icon, Favicon und Wortmarken-Slot bleiben, null Asset-Aufwand. | Neues „Z“ aus zwei Hex-Kanten (neues Asset nötig) | „D“ mit Hex-Raster im Bauch (neues Asset nötig) |
| Brand Voice | „Dein Revier am Kanal fällt morgen. Bea war schneller – noch.“ | „Zu langsam für dein eigenes Revier? Heute nicht.“ | „Platz 3 in Wuppertal. Platz 2 ist 1,2 km entfernt.“ |

### Champion: **AVRAN**

Begründung:
1. Der einzige Finalist, der in **beiden** Stores frei ist, **und** bei dem `.app` und `get…com` frei sind.
2. Die Story („avant + ran“) trägt Prestige und Tempo, ohne generisch („Run…“, „Fit…“) zu sein.
3. Das **A** am Anfang erhält das bestehende Metronom-A als Icon, Favicon und Wortmarken-Element. Das senkt Rebrand-Kosten und Risiko deutlich.
4. „AVRAN+“ und „Apex“ teilen den Anlaut: „AVRAN Apex“.

**Wechsel auf #2/#3:** In `cadence/brand.js` `BRAND_KEY = 'zavra'` (oder `'daxon'`) setzen und `node build.mjs` ausführen. Titel, Meta, Manifest, Wortmarke und alle Texte folgen automatisch. Nur das App-Icon braucht dann ein neues Asset.

---

## Phase 5: Scorecard und ICE-Ranking

### 5.1 Executive Scorecard (1,0–10,0; 8+ nur bei Marktreife)

| # | Kategorie | Vorher | Nachher | Gewicht | Harte Begründung |
|---|---|---:|---:|---:|---|
| 1 | Produkt-Vision und USP-Schärfe | 4,5 | 5,5 | 10 % | Claim jetzt eindeutig revierzentriert. Feature-Sprawl (Dating-Modus, Clubs, Matching, Index, Pacts, Reviere) bleibt, und das Genre ist voll (9+ Territory-Apps). |
| 2 | Brand, Visual Identity, Liquid-Glass-UX | 6,5 | 7,0 | 10 % | Starkes Handwerk (Wortmarke, Prestige-Materialien, Physik-Level-up), Name jetzt frei. Kontrast vorher 2,13:1, jetzt 0 axe-Verstöße auf 3 Kernscreens. |
| 3 | Onboarding und Time-to-First-Dopamine | 4,0 | 4,5 | 10 % | Weiterhin E-Mail-Bestätigung, 5 Wizard-Schritte mit Foto-Pflicht und Dating-Prompts vor jedem Wert. Erstes Revier erst nach > 0,9 km. Neu: Erklärung bei kurzen Läufen. |
| 4 | Kern-Gameplay (Hex-Map, Territory-Loop) | 5,0 | 6,0 | 10 % | Eroberung und Verfall existierten, Verlust blieb aber unsichtbar. Jetzt Verlusthistorie und Revier-Wache. 0 Reviere in Produktion. |
| 5 | Status und Progression (Index/Apex) | 6,5 | 6,5 | 10 % | 0–100-Skala, gesperrte Stufen, Unlock-Physik. Ein neuer Account startet aber bei „00“ ohne frühen Mini-Erfolg. |
| 6 | Social, Pacts, Matching | 4,5 | 5,5 | 10 % | Pacts waren ohne Freund:innen unmöglich; jetzt Duell-Link mit Auto-Freundschaft. Matching bleibt bei 3 Accounts leer. |
| 7 | Cold-Start-Resistenz und Viralität | 2,5 | 4,0 | 10 % | 3 Accounts. Der Duell-Link ist der erste echte Einladungsloop. Ohne Push und Dichte bleibt der K-Faktor unbewiesen. |
| 8 | Technik, Anti-Cheat, Security | 5,0 | 6,5 | 10 % | RLS überall, 9 Befunde behoben (u. a. Besitzer-Leck, Tempo-Check, Rate-Limit), 1 blockiert (Leaked-Password-Schutz braucht Pro-Plan). Rest: GPS-Spoofing, 9-k-Zeilen-Single-File, keine Tests im Repo. |
| 9 | Analytics und PostHog-Readiness | 1,0 | 5,0 | 5 % | Vorher nichts. Jetzt typisierter Wrapper, 26 Events, Opt-in, PII-Whitelist, E2E-geprüft. Ohne Projekt-Key fließen keine Daten. |
| 10 | Burggraben und Marktlücken-Fokus | 3,5 | 4,5 | 10 % | Die Kombination aus Verlust und Duell ist differenzierend, aber kopierbar. Der Burggraben entsteht erst durch Dichte. |
| 11 | Monetarisierung (Free/Paid) | 2,0 | 2,0 | 5 % | Ein Plus-Teaser existiert, es gibt keine Zahlung und keinen Preistest. |
| | **Gewichteter Gesamtscore** | **4,4 / 10** | **5,4 / 10** | 100 % | |

Rechenweg:
- Vorher: Σ(1–8, 10) · 0,10 + Σ(9, 11) · 0,05 = 4,20 + 0,15 = 4,35 ≈ 4,4.
- Nachher: 5,00 + 0,35 = 5,35 ≈ 5,4.

### 5.2 Top 10 nach ICE (Impact × Confidence × Ease, je 1–10)

| Rang | Idee | I | C | E | ICE | Status |
|---:|---|---:|---:|---:|---:|---|
| 1 | **Duell-Link** (Pact an Nicht-Freund:innen, übersteht die Registrierung) | 9 | 7 | 8 | 504 | ✅ umgesetzt |
| 2 | **Revier-Wache** (Verlust- und Verfallskarte) | 8 | 7 | 7 | 392 | ✅ umgesetzt |
| 3 | **Belohnung vor Forderung:** Foto-Pflicht und Prompts nur im Dating-Modus bzw. nach dem ersten Revier | 7 | 7 | 8 | 392 | offen. Bewusst nicht umgesetzt, weil das die Sicherheitsentscheidung „Foto-Pflicht“ aus früheren Sprints berührt und deine Freigabe braucht. |
| 4 | **Native Push** „Revier fällt morgen“ / „Bea hat dein Revier erobert“ | 9 | 7 | 5 | 315 | offen (APNs, Capacitor) |
| 5 | **Stadt-Prozent** (Solo-Fortschritt in der Kleinstadt) | 7 | 6 | 7 | 294 | offen |
| 6 | **Story-Card „Revier erobert“** automatisch nach dem Claim | 7 | 6 | 6 | 252 | offen |
| 7 | **Health-/GPX-Routen beanspruchen** (mit demselben `trackCheck`) | 7 | 6 | 6 | 252 | offen; Anti-Cheat bei Importen schwächer |
| 8 | **Club-Reviere** (57 Clubs vorhanden) | 7 | 6 | 5 | 210 | offen |
| 9 | **Fair-Play-Siegel:** HealthKit-Workouts mit Herzfrequenz zählen als „verifiziert“ | 6 | 5 | 6 | 180 | offen |
| 10 | **AVRAN+ Revier-Schild** (1× pro Monat 7 Tage Verfallsschutz) | 6 | 5 | 6 | 180 | offen (erster Preistest) |

---

## Phase 6: Umsetzung, Abschlussreport

### 1. Rebrand-Entscheidung

**AVRAN.** Zum Wechseln: in `cadence/brand.js` `BRAND_KEY` auf `'zavra'` oder `'daxon'` setzen und `node build.mjs` ausführen.

### 2. Changelog

| Dateipfad | Änderung | Grund |
|---|---|---|
| `cadence/brand.js` (neu) | Zentrale Marken-Config (`APP_NAME`, `APP_PLUS_NAME`, `TAGLINE`, `CLAIM`, `STORE_SUBTITLE`, `SUPPORT_EMAIL`, `META_TITLE`, `META_DESCRIPTION`, Wortmarken-Pfade) für AVRAN, ZAVRA und DAXON | Namenswechsel in Sekunden (Sprint 0) |
| `cadence/analytics.js` (neu) | PostHog-Wrapper ohne SDK: Opt-in, PII-Whitelist, Batch, `keepalive`, EU-Host, Event-Konstanten | Sprint 2 |
| `cadence/App.jsx` | Alle sichtbaren CADENCE-Texte → `BRAND`; neue Wortmarke; Tagline und Claim in Intro, Auth und Footer | Sprint 0 |
| `cadence/App.jsx` | `trackCheck` + `SPEED_CAP`/`AVG_CAP`; Privatzone (`privZone`, `PrivacyZoneRow`); Toasts für nicht gewertete und kurze Läufe; Datenschutztext „Reviere“ | Sprint 1 (F2, F5, F10) |
| `cadence/App.jsx` | 26 Analytics-Events plus Opt-in-Schalter (`AnalyticsConsentRow`) | Sprint 2 |
| `cadence/App.jsx` | Grau-Tokens auf AA-Kontrast (209 Stellen); Story-Dateiname | Sprint 3 |
| `cadence/App.jsx` | `TerritoryWatchCard`, `mapIntent`; Duell-Link in `PactSheet`, `DuelInviteSheet`, Deep-Link `?duel=`; `PactsCard` auch ohne Freund:innen sichtbar | Sprint 4 |
| `cadence/build.mjs` | Titel, Meta, OG, Twitter, Manifest und Boot-Text aus `BRAND` | Sprint 0 |
| `cadence/capacitor.config.json` | `appName` „AVRAN“ (`appId` unverändert) | Sprint 0 |
| `cadence/package.json`, `cadence/README.md` | Beschreibung und Titel AVRAN, Hinweis zum Marken-Wechsel | Sprint 0 |
| `cadence/migrations/20261213_01_anticheat_privacy.sql` (neu, **live eingespielt**) | `territory_claim_log`, `territory_losses`, gehärtetes `claim_territory`, Trigger `profiles_coarse_location`, `reports_reporter_idx` | Sprint 1 (F1, F3, F4, F6, F9) |
| `cadence/migrations/20261213_02_revier_wache_duell.sql` (neu, **live eingespielt**) | `territory_watch()`, `duel_invites` + RLS, `create_duel_invite`, `duel_invite_preview`, `redeem_duel_invite` | Sprint 4 |
| `cadence/migrations/20261214_01_pact_tips.sql` (**live eingespielt** 14.12.2026) | `pacts.is_public`, `public_pacts()`, `pact_tips`, `pact_comments` + RLS | Pact-Tipp |
| `cadence/migrations/20261214_02_security_hardening.sql` (**live eingespielt** 14.12.2026, verifiziert) | Spalten-Grants auf `profiles` (week_km/month_*/highest_tier/last_workout_at gesperrt), `last_workout_at`, Trigger `activities_recalc`, `refresh_my_stats()`, `upgrade_like_note()`, Pacts ohne manuelle Aktivitäten, Backfill | Launch-Härtung |
| `cadence/migrations/20261214_03_pre_beta_lockdown.sql` (**live eingespielt** 14.12.2026, verifiziert: `is_human_verified` INSERT/UPDATE für authenticated = false, RPC nur für authenticated) | `is_human_verified` nicht mehr per Upsert schreibbar; Einweg-RPC `confirm_human_selfie()` (nur eigenes Konto, nur mit Foto, `human_verified_at`). Scout-XP bleiben in der Beta bewusst lokal (Spielpunkte ohne Geldwert, nur für Pact-Tipps/Orakel; serverseitiges Ledger erst, wenn XP etwas Knappes freischalten) | Pre-Beta-Lockdown |
| `cadence/supabase.sql` | Abschnitte 14 und 15 angehängt | Reproduzierbares Gesamtschema |
| Supabase Auth-Config (live) | `password_min_length` 6 → 8 | F7 |
| `cadence/index.html`, `cadence/manifest.webmanifest` | Neu gebaut | Build-Artefakt |
| `docs/APEX-AUDIT.md` (neu) | Dieser Bericht | Abschlussreport |

**Verifikation:**

| Prüfung | Ergebnis |
|---|---|
| ESLint (`App.jsx`, `analytics.js`) | 0 Fehler |
| Build | 874 KB |
| Backend-Test (2 echte Accounts, RLS, RPCs, Rate-Limit, Maskierung) | **32/32 PASS** |
| iPhone-E2E (Duell-Link über Login, Revier-Wache, PactSheet-Link, Privatzone, axe-Kontrast auf 3 Screens, PostHog-Batches ohne PII) | **30/30 PASS**, 0 Konsolenfehler |
| Anti-Cheat-Szenarien | 9/9 wie erwartet |

Alle Testdaten (Accounts, Reviere, Pacts, Einladungen, Logs) wurden danach gelöscht; der Restbestand wurde geprüft und ist 0.

### 3. Vorher-/Nachher-Prognose

**4,4 → 5,4 / 10.** Der größte Hebel zu 6,5+ liegt nicht im Code. Er liegt in drei Dingen:
1. Dichte in 1–2 Startstädten.
2. Onboarding „Belohnung vor Forderung“ (ICE #3).
3. Native Push (ICE #4).

### 4. Manuelle Infra- und Legal-Checkliste

| # | Punkt | Status / Aktion |
|---|---|---|
| 1 | **Bundle-ID** `app.cadence.rhythm` (`capacitor.config.json` `appId`, Xcode, App Store Connect) | Vor dem **ersten** Release auf z. B. `app.avran.ios` ändern; nach einem Release unveränderlich (neue App nötig) |
| 2 | **App Store Connect:** Namen „AVRAN“ reservieren, Untertitel „Lauf-Reviere, Rang & Rivalen“ | Namens-Recheck direkt vor der Einreichung, weil der Store sich täglich ändert |
| 3 | **Domains:** `avran.app` und `getavran.com` (am 13.12.2026 frei); `avran.com` ist vergeben | Registrieren, dann `SUPPORT_EMAIL` in `brand.js` setzen |
| 4 | **Markenrecherche:** DPMA und EUIPO (Klassen 9, 41, 42, ggf. 28/35), USPTO | Vor Launch; bekannte US-Marke AVRAN Reg. 6 179 891 in den Klassen 20/24/27 berücksichtigen |
| 5 | **Social Handles** (Instagram, TikTok, X) | `[DATENLÜCKE]`, manuell sichern |
| 6 | **Supabase Auth** `site_url` / `uri_allow_list` zeigen auf `…github.io/operation-stage/cadence/` | Beim Domain-Umzug anpassen, sonst brechen Bestätigungs-Links |
| 7 | **Leaked-Password-Schutz** (HaveIBeenPwned) | Erst ab Supabase Pro; danach aktivieren |
| 8 | **PostHog:** EU-Projekt anlegen, Key in `analytics.js` (`ANALYTICS_CONFIG.key`), AV-Vertrag, Datenschutzerklärung um PostHog ergänzen | Opt-in bleibt Standard |
| 9 | **Push (APNs)** für die Revier-Wache | Zertifikat und Capacitor-Plugin |
| 10 | **GitHub-Pages-Pfad** `/cadence/`, Repo `operation-stage` | Optional umbenennen; Redirects bedenken |
| 11 | **Bewusst nicht umbenannt** (würde Daten oder Sessions brechen): `localStorage`-Präfix `cadence.v2.*`, Realtime-Kanal `cadence-${uid}`, ICS-UID `@cadence.app`, `window.CADENCE_LOCAL_IMAGES`, Komponente `CadenceApp`, Invite-Code `CADENCE-BETA` (`AVRAN-BETA` zusätzlich gültig), Supabase-Projektname | Nur mit Datenmigration ändern |
| 12 | **App-Icon und Favicon** | Unverändert (Metronom-A). Bei ZAVRA oder DAXON neues Asset nötig |
| 13 | **Rechtstexte:** Impressum und verantwortliche Stelle mit echter Adresse | Vor dem öffentlichen Launch juristisch prüfen lassen |

### 5. Die 3 brutalsten strategischen Fragen

1. **Warum AVRAN statt INTVL, KYRO oder der sieben anderen Revier-Apps, und warum zusätzlich zu Strava?** Wenn die Antwort nicht in einem Satz sitzt (Vorschlag: „Die einzige Revier-App, in der dein Rang, deine Reviere und deine Wetten aus echtem, fair gewertetem Training kommen“), entscheidet das Marketingbudget, und das gewinnen die anderen.
2. **Woher kommen die ersten 300 Läufer:innen in einer einzigen Stadt?** Ohne Angreifer gibt es keinen Verlust, ohne Verlust keine Wache und ohne Wache keine Retention. Startet AVRAN Club für Club (57 Clubs liegen in der DB) in einer Stadt, oder verdünnt es sich bundesweit zu Geisterstädten?
3. **Ist AVRAN ein Lauf-Spiel oder eine Matching-/Dating-App?** Foto-Pflicht, Dating-Prompts und der Dating-Modus sind die größte Onboarding-Hürde und verwässern die Marke. Was wird gestrichen oder hinter einen Schalter verschoben, damit der Weg „Download → erstes Revier“ unter 3 Minuten Setup bleibt?
