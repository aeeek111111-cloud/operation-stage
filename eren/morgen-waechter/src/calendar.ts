import ical, { type CalendarResponse, type ParameterValue, type VEvent } from "node-ical";
import { localParts } from "./time.js";

export interface DayEvent {
  title: string;
  start: Date;
  /** HH:MM in der konfigurierten Zeitzone */
  startLocal: string;
  isFullDay: boolean;
}

export interface CalendarSource {
  eventsOn(date: string): Promise<DayEvent[]>;
}

function text(v: ParameterValue | undefined): string {
  if (v === undefined) return "(ohne Titel)";
  return typeof v === "string" ? v : String(v.val);
}

/** Liest Termine aus der geheimen iCal-Adresse eines (Google-)Kalenders. Nur lesend. */
export class IcsCalendar implements CalendarSource {
  constructor(
    private readonly loader: () => Promise<CalendarResponse>,
    private readonly timeZone: string,
  ) {}

  static fromUrl(url: string, timeZone: string, fetchImpl: typeof fetch = fetch): IcsCalendar {
    return new IcsCalendar(async () => {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`Kalender-Abruf fehlgeschlagen: HTTP ${res.status}`);
      return ical.sync.parseICS(await res.text());
    }, timeZone);
  }

  static fromText(ics: string, timeZone: string): IcsCalendar {
    return new IcsCalendar(async () => ical.sync.parseICS(ics), timeZone);
  }

  async eventsOn(date: string): Promise<DayEvent[]> {
    const data = await this.loader();
    // großzügiges UTC-Fenster, danach exakt nach lokalem Datum filtern
    const from = new Date(`${date}T00:00:00Z`);
    from.setUTCHours(from.getUTCHours() - 14);
    const to = new Date(`${date}T23:59:59Z`);
    to.setUTCHours(to.getUTCHours() + 14);

    const out: DayEvent[] = [];
    for (const comp of Object.values(data)) {
      if (!comp || comp.type !== "VEVENT") continue;
      const ev = comp as VEvent;
      if (ev.status === "CANCELLED") continue;
      if (ev.transparency === "TRANSPARENT") continue; // "frei" markierte Termine ignorieren
      for (const inst of ical.expandRecurringEvent(ev, { from, to })) {
        const local = localParts(inst.start, this.timeZone);
        const instDate = inst.isFullDay ? inst.start.toISOString().slice(0, 10) : local.date;
        if (instDate !== date) continue;
        out.push({
          title: text(inst.summary),
          start: new Date(inst.start.getTime()),
          startLocal: inst.isFullDay ? "00:00" : local.time,
          isFullDay: inst.isFullDay,
        });
      }
    }
    return out.sort((a, b) => a.start.getTime() - b.start.getTime());
  }
}

/** Erster Termin mit Uhrzeit (ganztägige Termine zählen nicht für den Wecker). */
export function firstTimedEvent(events: DayEvent[]): DayEvent | undefined {
  return events.find((e) => !e.isFullDay);
}
