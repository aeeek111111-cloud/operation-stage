import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { ActionSigner } from "../src/actions.js";
import { IcsCalendar } from "../src/calendar.js";
import { MorningGuard } from "../src/guard.js";
import type { Mailer, OutgoingMail } from "../src/mailer.js";
import type { NtfyMessage, Pusher } from "../src/ntfy.js";
import { buildServer } from "../src/server.js";
import { Store } from "../src/store.js";

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//test//EN
BEGIN:VTIMEZONE
TZID:Europe/Berlin
BEGIN:STANDARD
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
END:DAYLIGHT
END:VTIMEZONE
BEGIN:VEVENT
UID:mathe@test
DTSTART;TZID=Europe/Berlin:20270104T080000
DTEND;TZID=Europe/Berlin:20270104T093000
RRULE:FREQ=WEEKLY;BYDAY=WE
SUMMARY:Mathe
END:VEVENT
BEGIN:VEVENT
UID:bio@test
DTSTART;TZID=Europe/Berlin:20270113T100000
DTEND;TZID=Europe/Berlin:20270113T110000
SUMMARY:Bio
END:VEVENT
BEGIN:VEVENT
UID:ganz@test
DTSTART;VALUE=DATE:20270113
DTEND;VALUE=DATE:20270114
SUMMARY:Wandertag
END:VEVENT
END:VCALENDAR`;

class FakePusher implements Pusher {
  sent: NtfyMessage[] = [];
  async publish(m: NtfyMessage) {
    this.sent.push(m);
  }
}
class FakeMailer implements Mailer {
  sent: OutgoingMail[] = [];
  async send(m: OutgoingMail) {
    this.sent.push(m);
    return { messageId: `<id-${this.sent.length}@test>` };
  }
}

// Dienstag 12.01.2027, Winterzeit (UTC+1)
const at = (hhmm: string, date = "2027-01-12") => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), h - 1, m));
};

let store: Store;
let pusher: FakePusher;
let mailer: FakeMailer;
let guard: MorningGuard;
const signer = new ActionSigner("x".repeat(32));

beforeEach(async () => {
  store = new Store(join(await mkdtemp(join(tmpdir(), "mw-")), "state.json"));
  await store.load();
  pusher = new FakePusher();
  mailer = new FakeMailer();
  guard = new MorningGuard({
    settings: {
      timeZone: "Europe/Berlin",
      schoolDays: [1, 2, 3, 4, 5],
      holidays: [{ from: "2026-12-23", to: "2027-01-06" }],
      publicHolidays: "NW",
      excuseMode: "approve",
      alarmLeadMinutes: 60,
      publicBaseUrl: "https://eren.test",
      studentName: "Max Muster",
      className: "10b",
      schoolEmail: "sekretariat@schule.test",
    },
    store,
    pusher,
    mailer,
    signer,
    calendar: IcsCalendar.fromText(ICS, "Europe/Berlin"),
  });
});

describe("Morgen-Wächter", () => {
  it("warnt um 07:40 ohne Check-in, mit Wach-Button", async () => {
    expect(await guard.warn(at("07:40"))).toEqual({ done: true });
    expect(pusher.sent).toHaveLength(1);
    expect(pusher.sent[0]?.priority).toBe(5);
    expect(pusher.sent[0]?.actions?.[0]?.label).toBe("Ich bin wach – Abbrechen");
    // kein zweites Mal
    expect((await guard.warn(at("07:41"))).done).toBe(false);
  });

  it("schweigt nach Check-in, am Wochenende, in den Ferien und bei Pause", async () => {
    await guard.checkin(at("07:10"), "wecker");
    expect(await guard.warn(at("07:40"))).toEqual({ done: false, reason: "checked_in" });
    expect(await guard.prepareExcuse(at("07:50"))).toEqual({ done: false, reason: "checked_in" });
    expect(await guard.warn(at("07:40", "2027-01-16"))).toEqual({ done: false, reason: "no_school_day" });
    expect(await guard.warn(at("07:40", "2027-01-05"))).toEqual({ done: false, reason: "holiday" });
    await store.update((s) => {
      s.pausedUntil = "2027-01-20";
    });
    expect(await guard.warn(at("07:40", "2027-01-19"))).toEqual({ done: false, reason: "paused" });
    expect(pusher.sent).toHaveLength(0);
  });

  it("07:50 legt nur einen Entwurf an und sendet NICHTS", async () => {
    await guard.warn(at("07:40"));
    expect(await guard.prepareExcuse(at("07:50"))).toEqual({ done: true });
    expect(mailer.sent).toHaveLength(0);
    const ex = store.day("2027-01-12").excuse;
    expect(ex?.status).toBe("draft");
    expect(ex?.subject).toBe("Krankmeldung Max Muster – 12.01.2027");
    expect(ex?.body).toContain("Max Muster (Klasse 10b)");
    expect(pusher.sent[1]?.actions?.map((a) => a.label)).toEqual(["Prüfen & senden", "Verwerfen", "Ich bin wach"]);
  });

  it("sendet erst nach Freigabe – genau einmal", async () => {
    await guard.prepareExcuse(at("07:50"));
    expect((await guard.approveExcuse("2027-01-12", at("08:05"))).done).toBe(true);
    expect(mailer.sent).toEqual([expect.objectContaining({ to: "sekretariat@schule.test" })]);
    expect(await guard.approveExcuse("2027-01-12", at("08:06"))).toEqual({ done: false, reason: "wrong_status" });
    expect(mailer.sent).toHaveLength(1);
  });

  it("verwirft den Entwurf bei spätem Check-in", async () => {
    await guard.prepareExcuse(at("07:50"));
    expect((await guard.checkin(at("07:55"), "push_button")).discardedDraft).toBe(true);
    expect(await guard.approveExcuse("2027-01-12", at("07:56"))).toEqual({ done: false, reason: "wrong_status" });
    expect(mailer.sent).toHaveLength(0);
  });

  it("doppelte Freigabe gleichzeitig sendet nur einmal", async () => {
    await guard.prepareExcuse(at("07:50"));
    await Promise.all([guard.approveExcuse("2027-01-12", at("08:00")), guard.approveExcuse("2027-01-12", at("08:00"))]);
    expect(mailer.sent).toHaveLength(1);
  });

  it("fehlgeschlagener Versand lässt den Entwurf offen", async () => {
    await guard.prepareExcuse(at("07:50"));
    mailer.send = async () => {
      throw new Error("SMTP down");
    };
    await expect(guard.approveExcuse("2027-01-12", at("08:00"))).rejects.toThrow("SMTP down");
    expect(store.day("2027-01-12").excuse?.status).toBe("draft");
  });

  it("gibt keine alten Entwürfe frei", async () => {
    await guard.prepareExcuse(at("07:50"));
    expect(await guard.approveExcuse("2027-01-12", at("07:50", "2027-01-13"))).toEqual({ done: false, reason: "not_today" });
  });

  it("Abend-Briefing schlägt Wecker 60 Min. vor erstem Termin vor (Serientermin)", async () => {
    // Di 21:00 -> Mi: Mathe 08:00 (wöchentlich)
    expect(await guard.eveningBriefing(at("21:00"))).toEqual({ done: true, detail: "07:00" });
    const m = pusher.sent[0];
    expect(m?.message).toContain("Mathe um acht Uhr");
    expect(m?.actions?.[0]?.url).toBe("shortcuts://run-shortcut?name=ErenWecker&input=text&text=07%3A00");
  });

  it("Briefing ignoriert ganztägige Termine für den Wecker", async () => {
    // Di 12.01. 21:00 -> Mi 13.01.: Wandertag (ganztägig), Mathe 08:00, Bio 10:00
    const r = await guard.eveningBriefing(at("21:00", "2027-01-12"));
    expect(r.done).toBe(true);
    expect(pusher.sent[0]?.message).toContain("ganztägig Wandertag");
    expect(pusher.sent[0]?.message).toContain("10:00 Bio");
  });

  it("Briefing schweigt ohne Termine", async () => {
    expect(await guard.eveningBriefing(at("21:00", "2027-01-15"))).toEqual({ done: false, reason: "nothing_to_do" });
  });
});

describe("HTTP", () => {
  const token = "t".repeat(32);
  const mk = (now: Date) => buildServer({ guard, store, signer, apiToken: token, timeZone: "Europe/Berlin", now: () => now });

  it("lehnt /api ohne Token ab", async () => {
    const app = mk(at("07:00"));
    expect((await app.inject({ method: "POST", url: "/api/checkin" })).statusCode).toBe(401);
    const ok = await app.inject({ method: "POST", url: "/api/checkin", headers: { authorization: `Bearer ${token}` }, payload: { source: "wlan" } });
    expect(ok.statusCode).toBe(200);
    expect(store.day("2027-01-12").checkinSource).toBe("wlan");
  });

  it("Freigabe-Link: GET zeigt nur an, POST sendet einmal", async () => {
    await guard.prepareExcuse(at("07:50"));
    const url = new URL(pusher.sent[0]!.actions![0]!.url).pathname;
    const app = mk(at("08:00"));
    const view = await app.inject({ method: "GET", url });
    expect(view.statusCode).toBe(200);
    expect(view.body).toContain("Jetzt senden");
    expect(mailer.sent).toHaveLength(0);
    expect((await app.inject({ method: "POST", url })).statusCode).toBe(200);
    expect(mailer.sent).toHaveLength(1);
    expect((await app.inject({ method: "POST", url })).statusCode).toBe(410);
    expect(mailer.sent).toHaveLength(1);
  });

  it("gefälschte Links werden abgelehnt", async () => {
    const app = mk(at("08:00"));
    const fake = new ActionSigner("y".repeat(32)).sign("approve_excuse", "2027-01-12", 3_600_000, at("08:00").getTime());
    expect((await app.inject({ method: "POST", url: `/a/${fake}` })).statusCode).toBe(410);
  });

  it("Wach-Button per Link verwirft Entwurf", async () => {
    await guard.prepareExcuse(at("07:50"));
    const url = new URL(pusher.sent[0]!.actions![2]!.url).pathname;
    const res = await mk(at("07:52")).inject({ method: "GET", url });
    expect(res.body).toContain("Der Entwurf wurde verworfen");
    expect(store.day("2027-01-12").excuse?.status).toBe("discarded");
  });
});

describe("Auto-Modus & Feiertage", () => {
  const autoGuard = () =>
    new MorningGuard({
      settings: {
        timeZone: "Europe/Berlin",
        schoolDays: [1, 2, 3, 4, 5],
        holidays: [],
        publicHolidays: "NW",
        excuseMode: "auto",
        alarmLeadMinutes: 60,
        publicBaseUrl: "https://eren.test",
        studentName: "Max Muster",
        schoolEmail: "sekretariat@schule.test",
      },
      store,
      pusher,
      mailer,
      signer,
    });

  it("sendet im Auto-Modus um 07:50 selbst und bestätigt per Push", async () => {
    expect(await autoGuard().prepareExcuse(at("07:50"))).toEqual({ done: true, detail: "sent" });
    expect(mailer.sent).toHaveLength(1);
    expect(store.day("2027-01-12").excuse?.status).toBe("sent");
    expect(pusher.sent.at(-1)?.title).toBe("Eren 2.0 • Gesendet");
  });

  it("fällt bei SMTP-Fehler auf Freigabe-Push zurück", async () => {
    mailer.send = async () => {
      throw new Error("SMTP down");
    };
    expect(await autoGuard().prepareExcuse(at("07:50"))).toEqual({ done: true });
    expect(store.day("2027-01-12").excuse?.status).toBe("draft");
    expect(pusher.sent.at(-1)?.title).toBe("Eren 2.0 • Entschuldigung freigeben?");
  });

  it("Krank-Button bleibt auch im Auto-Modus ein Entwurf", async () => {
    await autoGuard().prepareExcuse(at("07:00"), "sick_button");
    expect(mailer.sent).toHaveLength(0);
  });

  it("kennt die NRW-Feiertage (Fronleichnam, Himmelfahrt 2027)", async () => {
    const g = autoGuard();
    expect(g.skipReason("2027-05-27")).toBe("holiday");
    expect(g.skipReason("2027-05-06")).toBe("holiday");
    expect(g.skipReason("2027-05-17")).toBe("holiday");
    expect(g.skipReason("2027-05-26")).toBeNull();
  });
});
