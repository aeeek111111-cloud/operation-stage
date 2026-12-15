import { ActionSigner } from "./actions.js";
import { IcsCalendar } from "./calendar.js";
import { loadConfig } from "./config.js";
import { startCron } from "./cron.js";
import { MorningGuard } from "./guard.js";
import { DisabledMailer, GmailMailer } from "./mailer.js";
import { NtfyClient } from "./ntfy.js";
import { buildServer } from "./server.js";
import { Store } from "./store.js";

const log = (msg: string, extra?: Record<string, unknown>) =>
  console.log(JSON.stringify({ t: new Date().toISOString(), msg, ...extra }));

async function main() {
  const cfg = loadConfig();
  const store = new Store(cfg.STATE_FILE);
  await store.load();

  const signer = new ActionSigner(cfg.ACTION_SECRET);
  const guard = new MorningGuard({
    settings: {
      timeZone: cfg.TIMEZONE,
      schoolDays: cfg.SCHOOL_DAYS,
      holidays: cfg.HOLIDAYS,
      publicHolidays: cfg.PUBLIC_HOLIDAYS,
      excuseMode: cfg.EXCUSE_MODE,
      alarmLeadMinutes: cfg.ALARM_LEAD_MINUTES,
      publicBaseUrl: cfg.PUBLIC_BASE_URL,
      studentName: cfg.STUDENT_NAME,
      className: cfg.CLASS_NAME,
      schoolEmail: cfg.SCHOOL_EMAIL,
    },
    store,
    pusher: new NtfyClient(cfg.NTFY_URL, cfg.NTFY_TOPIC, cfg.NTFY_TOKEN),
    mailer: cfg.GMAIL_APP_PASSWORD ? new GmailMailer(cfg.GMAIL_USER, cfg.GMAIL_APP_PASSWORD) : new DisabledMailer(),
    signer,
    calendar: cfg.CALENDAR_ICS_URL ? IcsCalendar.fromUrl(cfg.CALENDAR_ICS_URL, cfg.TIMEZONE) : undefined,
    log,
  });

  const app = buildServer({ guard, store, signer, apiToken: cfg.API_SECRET_TOKEN, timeZone: cfg.TIMEZONE });
  startCron(
    guard,
    {
      timeZone: cfg.TIMEZONE,
      schoolDays: cfg.SCHOOL_DAYS,
      warnTime: cfg.WARN_TIME,
      excuseTime: cfg.EXCUSE_TIME,
      briefingTime: cfg.EVENING_BRIEFING_TIME,
    },
    log,
  );
  await app.listen({ port: cfg.PORT, host: "0.0.0.0" });
  log("Morgen-Wächter läuft", { port: cfg.PORT, excuseMode: cfg.EXCUSE_MODE, warn: cfg.WARN_TIME, excuse: cfg.EXCUSE_TIME, briefing: cfg.EVENING_BRIEFING_TIME });
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
