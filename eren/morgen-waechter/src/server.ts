import { timingSafeEqual } from "node:crypto";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z } from "zod";
import type { ActionPayload, ActionSigner } from "./actions.js";
import type { MorningGuard } from "./guard.js";
import type { Store } from "./store.js";
import { localParts } from "./time.js";

export interface ServerDeps {
  guard: MorningGuard;
  store: Store;
  signer: ActionSigner;
  apiToken: string;
  timeZone: string;
  now?: () => Date;
  logger?: boolean;
}

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const CheckinBody = z.object({ source: z.string().max(60).default("shortcut") }).default({ source: "shortcut" });
const SettingsBody = z
  .object({ autopilot: z.boolean().optional(), pausedUntil: isoDate.nullable().optional() })
  .refine((b) => b.autopilot !== undefined || b.pausedUntil !== undefined, "Nichts zu ändern");
const SuggestBody = z.object({
  alarm: hhmm,
  title: z.string().min(1).max(60).default("Idee"),
  message: z.string().min(1).max(500),
  calendar: z.object({ date: isoDate, time: hhmm, title: z.string().min(1).max(120) }).optional(),
});

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

function page(title: string, inner: string): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;background:#070709;color:#e8e8ea;font:16px/1.5 -apple-system,system-ui,sans-serif;padding:24px}
.card{max-width:520px;margin:0 auto;background:#141418;border:1px solid #26262c;border-radius:16px;padding:20px}
h1{font-size:20px;margin:0 0 12px}pre{white-space:pre-wrap;background:#0d0d10;border-radius:10px;padding:12px;font:14px/1.45 ui-monospace,monospace}
button{width:100%;padding:14px;border:0;border-radius:12px;font-size:17px;font-weight:600;margin-top:10px}
.go{background:#e8e8ea;color:#070709}.muted{color:#9a9aa3;font-size:14px}</style></head>
<body><div class="card">${inner}</div></body></html>`;
}

export function buildServer(deps: ServerDeps): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false, routerOptions: { maxParamLength: 512 } });
  const now = deps.now ?? (() => new Date());

  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string" }, (_req, body, done) => {
    done(null, Object.fromEntries(new URLSearchParams(String(body))));
  });

  // ---------------------------------------------------------------- Auth für /api
  app.addHook("onRequest", async (req: FastifyRequest, reply: FastifyReply) => {
    if (!req.url.startsWith("/api/")) return;
    const h = req.headers.authorization ?? "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    if (!token || !safeEqual(token, deps.apiToken)) {
      await reply.code(401).send({ error: "unauthorized" });
    }
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof z.ZodError) return reply.code(400).send({ error: "invalid_body", issues: err.issues });
    app.log.error(err);
    return reply.code(500).send({ error: "internal", message: err instanceof Error ? err.message : String(err) });
  });

  app.get("/health", async () => ({ ok: true }));

  // ---------------------------------------------------------------- API
  app.get("/api/status", async () => {
    const today = localParts(now(), deps.timeZone).date;
    const s = deps.store.get();
    return {
      today,
      autopilot: s.autopilot,
      pausedUntil: s.pausedUntil ?? null,
      skipReason: deps.guard.skipReason(today),
      day: deps.store.day(today),
    };
  });

  app.post("/api/checkin", async (req) => {
    const body = CheckinBody.parse(req.body ?? {});
    return deps.guard.checkin(now(), body.source);
  });

  app.post("/api/settings", async (req) => {
    const body = SettingsBody.parse(req.body);
    await deps.store.update((s) => {
      if (body.autopilot !== undefined) s.autopilot = body.autopilot;
      if (body.pausedUntil !== undefined) s.pausedUntil = body.pausedUntil ?? undefined;
    });
    const s = deps.store.get();
    return { autopilot: s.autopilot, pausedUntil: s.pausedUntil ?? null };
  });

  /** "Heute anwesend" = wie ein Check-in. */
  app.post("/api/today/present", async () => deps.guard.checkin(now(), "cockpit_present"));

  /** "Sofort krankmelden" = Entwurf jetzt anlegen; gesendet wird trotzdem erst nach Freigabe. */
  app.post("/api/today/sick", async () => deps.guard.prepareExcuse(now(), "sick_button"));

  app.get("/api/excuse/:date", async (req, reply) => {
    const date = isoDate.parse((req.params as { date: string }).date);
    const ex = deps.store.day(date).excuse;
    return ex ?? reply.code(404).send({ error: "not_found" });
  });

  app.post("/api/excuse/:date/approve", async (req, reply) => {
    const date = isoDate.parse((req.params as { date: string }).date);
    const r = await deps.guard.approveExcuse(date, now());
    return r.done ? r : reply.code(409).send(r);
  });

  app.post("/api/excuse/:date/discard", async (req, reply) => {
    const date = isoDate.parse((req.params as { date: string }).date);
    const r = await deps.guard.discardExcuse(date, now());
    return r.done ? r : reply.code(409).send(r);
  });

  app.post("/api/alarm/suggest", async (req) => {
    await deps.guard.suggestAlarm(SuggestBody.parse(req.body));
    return { ok: true };
  });

  /** Manuelle Auslöser zum Testen. */
  app.post("/api/run/:step", async (req, reply) => {
    const step = (req.params as { step: string }).step;
    if (step === "warn") return deps.guard.warn(now());
    if (step === "excuse") return deps.guard.prepareExcuse(now());
    if (step === "briefing") return deps.guard.eveningBriefing(now());
    return reply.code(404).send({ error: "unknown_step" });
  });

  // ---------------------------------------------------------------- Push-Button-Links (signiert, ohne API-Token)
  const verify = (token: string): ActionPayload | null => {
    const p = deps.signer.verify(token, now().getTime());
    if (!p) return null;
    if (deps.store.get().usedActionNonces[p.nonce]) return null;
    return p;
  };

  const html = (reply: FastifyReply, code: number, title: string, inner: string) =>
    reply.code(code).header("content-type", "text/html; charset=utf-8").header("cache-control", "no-store").send(page(title, inner));

  app.get("/a/:token", async (req, reply) => {
    const p = verify((req.params as { token: string }).token);
    if (!p) return html(reply, 410, "Abgelaufen", "<h1>Link ungültig oder abgelaufen</h1>");

    if (p.kind === "checkin") {
      const r = await deps.guard.checkin(now(), "push_button");
      return html(reply, 200, "Wach", `<h1>Alles klar, du bist wach.</h1><p class="muted">${r.discardedDraft ? "Der Entwurf wurde verworfen. " : ""}Es geht keine Mail raus.</p>`);
    }
    if (p.kind === "discard_excuse") {
      await deps.guard.discardExcuse(p.date, now());
      return html(reply, 200, "Verworfen", "<h1>Entwurf verworfen.</h1><p class=\"muted\">Es geht keine Mail raus.</p>");
    }
    // approve_excuse: erst zeigen, Senden nur per POST-Button
    const ex = deps.store.day(p.date).excuse;
    if (!ex || ex.status !== "draft") {
      return html(reply, 409, "Nicht verfügbar", `<h1>Kein offener Entwurf</h1><p class="muted">Status: ${esc(ex?.status ?? "keiner")}</p>`);
    }
    const token = esc((req.params as { token: string }).token);
    return html(
      reply,
      200,
      "Entschuldigung prüfen",
      `<h1>Entschuldigung prüfen</h1><p class="muted">An: ${esc(ex.to)}<br>Betreff: ${esc(ex.subject)}</p><pre>${esc(ex.body)}</pre>
<form method="post" action="/a/${token}"><button class="go" type="submit">Jetzt senden</button></form>
<p class="muted">Erst dieser Button versendet die Mail.</p>`,
    );
  });

  app.post("/a/:token", async (req, reply) => {
    const raw = (req.params as { token: string }).token;
    const p = verify(raw);
    if (!p || p.kind !== "approve_excuse") return html(reply, 410, "Abgelaufen", "<h1>Link ungültig oder abgelaufen</h1>");
    let r;
    try {
      r = await deps.guard.approveExcuse(p.date, now());
    } catch (e) {
      app.log.error(e);
      return html(reply, 502, "Fehler", `<h1>Senden fehlgeschlagen</h1><p class="muted">${esc(e instanceof Error ? e.message : String(e))}</p><p class="muted">Der Entwurf bleibt offen, du kannst es erneut versuchen.</p>`);
    }
    await deps.store.update((s) => {
      s.usedActionNonces[p.nonce] = p.exp;
    });
    if (!r.done) return html(reply, 409, "Nicht gesendet", `<h1>Nicht gesendet</h1><p class="muted">Grund: ${esc(r.reason)}</p>`);
    return html(reply, 200, "Gesendet", "<h1>Gesendet.</h1><p class=\"muted\">Die Entschuldigung ist raus.</p>");
  });

  return app;
}
