import cron, { type ScheduledTask } from "node-cron";
import type { MorningGuard } from "./guard.js";

export interface CronSettings {
  timeZone: string;
  schoolDays: number[];
  warnTime: string;
  excuseTime: string;
  briefingTime: string;
}

function expr(hhmm: string, days: string): string {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return `${m} ${h} * * ${days}`;
}

export function startCron(guard: MorningGuard, s: CronSettings, log: (msg: string, extra?: Record<string, unknown>) => void): ScheduledTask[] {
  // node-cron: 0/7 = Sonntag; unser Format 7 = Sonntag -> 0
  const days = s.schoolDays.map((d) => (d === 7 ? 0 : d)).join(",");
  const wrap = (name: string, fn: () => Promise<unknown>) => async () => {
    try {
      log(`cron ${name}`, { result: await fn() });
    } catch (e) {
      log(`cron ${name} failed`, { error: String(e) });
    }
  };
  const opts = { timezone: s.timeZone };
  return [
    cron.schedule(expr(s.warnTime, days), wrap("warn", () => guard.warn(new Date())), opts),
    cron.schedule(expr(s.excuseTime, days), wrap("excuse", () => guard.prepareExcuse(new Date())), opts),
    // Briefing täglich – es schaut selbst, ob morgen Termine anstehen
    cron.schedule(expr(s.briefingTime, "*"), wrap("briefing", () => guard.eveningBriefing(new Date())), opts),
  ];
}
