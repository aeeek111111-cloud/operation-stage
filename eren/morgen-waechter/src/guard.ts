import type { ActionKind, ActionSigner } from "./actions.js";
import { firstTimedEvent, type CalendarSource, type DayEvent } from "./calendar.js";
import type { HolidayRange } from "./config.js";
import { buildExcuse } from "./excuse.js";
import { isPublicHolidayNW } from "./feiertage.js";
import type { Mailer } from "./mailer.js";
import { shortcutUrl, type Pusher } from "./ntfy.js";
import type { ExcuseDraft, Store } from "./store.js";
import { addDays, localParts, minusMinutes, spokenTime, weekdayOf } from "./time.js";

export interface GuardSettings {
  timeZone: string;
  schoolDays: number[];
  holidays: HolidayRange[];
  publicHolidays: "NW" | "none";
  excuseMode: "auto" | "approve";
  alarmLeadMinutes: number;
  publicBaseUrl: string;
  studentName: string;
  className?: string;
  schoolEmail: string;
}

export interface GuardDeps {
  settings: GuardSettings;
  store: Store;
  pusher: Pusher;
  mailer: Mailer;
  signer: ActionSigner;
  calendar?: CalendarSource;
  log?: (msg: string, extra?: Record<string, unknown>) => void;
}

export type SkipReason = "autopilot_off" | "paused" | "holiday" | "no_school_day";

export type StepResult =
  | { done: true; detail?: string }
  | { done: false; reason: SkipReason | "checked_in" | "already_done" | "nothing_to_do" | "not_found" | "wrong_status" | "not_today" };

const HOUR = 3_600_000;

export class MorningGuard {
  /** Verhindert Doppelversand, wenn zweimal schnell hintereinander freigegeben wird. */
  private readonly sending = new Set<string>();

  constructor(private readonly d: GuardDeps) {}

  private log(msg: string, extra?: Record<string, unknown>) {
    this.d.log?.(msg, extra);
  }

  private today(now: Date) {
    return localParts(now, this.d.settings.timeZone).date;
  }

  /** Warum der Wächter an diesem Tag schweigt – oder null, wenn er aktiv ist. */
  skipReason(date: string): SkipReason | null {
    const s = this.d.store.get();
    if (!s.autopilot) return "autopilot_off";
    if (s.pausedUntil && date <= s.pausedUntil) return "paused";
    if (this.d.settings.holidays.some((h) => date >= h.from && date <= h.to)) return "holiday";
    if (this.d.settings.publicHolidays === "NW" && isPublicHolidayNW(date)) return "holiday";
    if (!this.d.settings.schoolDays.includes(weekdayOf(date))) return "no_school_day";
    return null;
  }

  private link(kind: ActionKind, date: string, ttlMs: number, now: Date): string {
    return `${this.d.settings.publicBaseUrl}/a/${this.d.signer.sign(kind, date, ttlMs, now.getTime())}`;
  }

  // ---------------------------------------------------------------- Check-in

  /** iPhone meldet "wach" (Wecker gestoppt, Ladekabel ab, WLAN verlassen, oder Push-Button). */
  async checkin(now: Date, source: string): Promise<{ date: string; discardedDraft: boolean }> {
    const date = this.today(now);
    const discardedDraft = await this.d.store.updateDay(date, (day) => {
      day.checkinAt ??= now.toISOString();
      day.checkinSource ??= source;
      if (day.excuse?.status === "draft") {
        day.excuse.status = "discarded";
        day.excuse.decidedAt = now.toISOString();
        return true;
      }
      return false;
    });
    this.log("checkin", { date, source, discardedDraft });
    return { date, discardedDraft };
  }

  // ---------------------------------------------------------------- 07:40 Warnung

  async warn(now: Date): Promise<StepResult> {
    const date = this.today(now);
    const skip = this.skipReason(date);
    if (skip) return { done: false, reason: skip };
    const day = this.d.store.day(date);
    if (day.checkinAt) return { done: false, reason: "checked_in" };
    if (day.warnedAt) return { done: false, reason: "already_done" };

    const first = await this.safeFirstEvent(date);
    const lines = ["Noch kein Lebenszeichen von dir heute."];
    if (first) lines.push(`Erster Termin: ${first.title} um ${first.startLocal}.`);
    lines.push("Wenn du wach bist, tipp unten. Sonst lege ich in zehn Minuten einen Entschuldigungs-Entwurf an – gesendet wird erst, wenn du ihn freigibst.");

    await this.d.pusher.publish({
      title: "Eren 2.0 • Aufwachen?",
      message: lines.join("\n"),
      priority: 5,
      tags: ["alarm_clock"],
      actions: [{ action: "view", label: "Ich bin wach – Abbrechen", url: this.link("checkin", date, 6 * HOUR, now), clear: true }],
    });
    await this.d.store.updateDay(date, (d) => {
      d.warnedAt = now.toISOString();
    });
    this.log("warn sent", { date });
    return { done: true };
  }

  // ---------------------------------------------------------------- 07:50 Entwurf

  /**
   * Legt den Entschuldigungs-Entwurf an. Im Modus "auto" wird er bei fehlendem Check-in sofort gesendet,
   * im Modus "approve" (und beim Krank-Button) nur per Push zur Freigabe angeboten.
   */
  async prepareExcuse(now: Date, reason: ExcuseDraft["reason"] = "no_checkin"): Promise<StepResult> {
    const date = this.today(now);
    if (reason === "no_checkin") {
      const skip = this.skipReason(date);
      if (skip) return { done: false, reason: skip };
    }
    const day = this.d.store.day(date);
    if (reason === "no_checkin" && day.checkinAt) return { done: false, reason: "checked_in" };
    if (day.excuse && day.excuse.status !== "discarded") return { done: false, reason: "already_done" };

    const { subject, body } = buildExcuse({
      studentName: this.d.settings.studentName,
      className: this.d.settings.className,
      date,
    });
    const draft: ExcuseDraft = {
      date,
      to: this.d.settings.schoolEmail,
      subject,
      body,
      status: "draft",
      reason,
      createdAt: now.toISOString(),
    };
    await this.d.store.updateDay(date, (d) => {
      d.excuse = draft;
    });

    if (reason === "no_checkin" && this.d.settings.excuseMode === "auto") {
      try {
        const sent = await this.approveExcuse(date, now);
        if (sent.done) return { done: true, detail: "sent" };
      } catch (e) {
        this.log("auto send failed, falling back to approval push", { error: String(e) });
      }
    }

    const intro =
      reason === "sick_button"
        ? "Krankmeldung vorbereitet."
        : this.d.settings.excuseMode === "auto"
          ? "Automatischer Versand ist fehlgeschlagen. Der Entwurf liegt bereit."
          : "Immer noch kein Check-in. Ich habe die Entschuldigung vorbereitet, aber NICHT gesendet.";
    await this.d.pusher.publish({
      title: "Eren 2.0 • Entschuldigung freigeben?",
      message: `${intro}\nAn: ${draft.to}\nBetreff: ${draft.subject}\n\nTipp auf „Prüfen & senden“, um den Text zu sehen und zu bestätigen.`,
      priority: 4,
      tags: ["envelope"],
      actions: [
        { action: "view", label: "Prüfen & senden", url: this.link("approve_excuse", date, 12 * HOUR, now) },
        { action: "view", label: "Verwerfen", url: this.link("discard_excuse", date, 12 * HOUR, now), clear: true },
        { action: "view", label: "Ich bin wach", url: this.link("checkin", date, 12 * HOUR, now), clear: true },
      ],
    });
    this.log("excuse draft created", { date, reason });
    return { done: true };
  }

  /** Versendet den heutigen Entwurf (Freigabe-Button, API oder Auto-Modus). */
  async approveExcuse(date: string, now: Date): Promise<StepResult> {
    if (date !== this.today(now)) return { done: false, reason: "not_today" };
    const day = this.d.store.day(date);
    if (!day.excuse) return { done: false, reason: "not_found" };
    if (day.excuse.status !== "draft" || this.sending.has(date)) return { done: false, reason: "wrong_status" };

    this.sending.add(date);
    let messageId: string;
    try {
      ({ messageId } = await this.d.mailer.send({ to: day.excuse.to, subject: day.excuse.subject, body: day.excuse.body }));
    } finally {
      this.sending.delete(date);
    }
    await this.d.store.updateDay(date, (d) => {
      if (!d.excuse) return;
      d.excuse.status = "sent";
      d.excuse.decidedAt = now.toISOString();
      d.excuse.messageId = messageId;
    });
    await this.d.pusher
      .publish({ title: "Eren 2.0 • Gesendet", message: `Entschuldigung an ${day.excuse.to} ist raus. Gute Besserung.`, priority: 3, tags: ["white_check_mark"] })
      .catch((e: unknown) => this.log("confirm push failed", { error: String(e) }));
    this.log("excuse sent", { date, messageId });
    return { done: true, detail: messageId };
  }

  async discardExcuse(date: string, now: Date): Promise<StepResult> {
    const changed = await this.d.store.updateDay(date, (d) => {
      if (d.excuse?.status !== "draft") return false;
      d.excuse.status = "discarded";
      d.excuse.decidedAt = now.toISOString();
      return true;
    });
    return changed ? { done: true } : { done: false, reason: "wrong_status" };
  }

  // ---------------------------------------------------------------- Wecker & Kalender

  /** 21:00: schaut auf morgen und schlägt einen Wecker vor. */
  async eveningBriefing(now: Date): Promise<StepResult> {
    if (!this.d.calendar) return { done: false, reason: "nothing_to_do" };
    const tomorrow = addDays(this.today(now), 1);
    const events = await this.d.calendar.eventsOn(tomorrow);
    const first = firstTimedEvent(events);
    if (!first) return { done: false, reason: "nothing_to_do" };

    const alarm = minusMinutes(first.startLocal, this.d.settings.alarmLeadMinutes);
    const list = events
      .slice(0, 5)
      .map((e) => `${e.isFullDay ? "ganztägig" : e.startLocal} ${e.title}`)
      .join("\n");
    await this.d.pusher.publish({
      title: "Eren 2.0 • Morgen",
      message: `Morgen geht's mit ${first.title} um ${spokenTime(first.startLocal)} los. Wecker auf ${alarm}?\n\n${list}`,
      priority: 3,
      tags: ["calendar"],
      actions: [{ action: "view", label: `Wecker ${alarm} stellen`, url: shortcutUrl("ErenWecker", alarm), clear: true }],
    });
    this.log("evening briefing sent", { tomorrow, alarm });
    return { done: true, detail: alarm };
  }

  /** Allgemeiner Vorschlag (z. B. später aus WhatsApp erkannt): Wecker + Kalender-Eintrag per Kurzbefehl. */
  async suggestAlarm(input: { alarm: string; title: string; message: string; calendar?: { date: string; time: string; title: string } }): Promise<void> {
    const actions = [{ action: "view" as const, label: `Wecker ${input.alarm} stellen`, url: shortcutUrl("ErenWecker", input.alarm), clear: true }];
    if (input.calendar) {
      actions.push({
        action: "view",
        label: "Kalender eintragen",
        url: shortcutUrl("ErenKalender", JSON.stringify(input.calendar)),
        clear: true,
      });
    }
    await this.d.pusher.publish({ title: `Eren 2.0 • ${input.title}`, message: input.message, priority: 4, tags: ["bulb"], actions });
  }

  private async safeFirstEvent(date: string): Promise<DayEvent | undefined> {
    if (!this.d.calendar) return undefined;
    try {
      return firstTimedEvent(await this.d.calendar.eventsOn(date));
    } catch (e) {
      this.log("calendar failed", { error: String(e) });
      return undefined;
    }
  }
}
