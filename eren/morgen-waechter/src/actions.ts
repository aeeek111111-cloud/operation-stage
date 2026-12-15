import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Signierte Einmal-Links für Push-Buttons. So landet nie der API-Token in einer Push-Nachricht,
 * und ein Link kann nur genau die eine Aktion für genau einen Tag auslösen.
 */
export type ActionKind = "checkin" | "approve_excuse" | "discard_excuse";

export interface ActionPayload {
  kind: ActionKind;
  date: string;
  exp: number; // ms epoch
  nonce: string;
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export class ActionSigner {
  constructor(private readonly secret: string) {}

  sign(kind: ActionKind, date: string, ttlMs: number, now = Date.now()): string {
    const payload: ActionPayload = { kind, date, exp: now + ttlMs, nonce: randomBytes(9).toString("base64url") };
    const body = b64(JSON.stringify(payload));
    return `${body}.${this.mac(body)}`;
  }

  verify(token: string, now = Date.now()): ActionPayload | null {
    const [body, mac] = token.split(".");
    if (!body || !mac) return null;
    const expected = Buffer.from(this.mac(body));
    const given = Buffer.from(mac);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ActionPayload;
      if (typeof p.exp !== "number" || p.exp < now) return null;
      if (!["checkin", "approve_excuse", "discard_excuse"].includes(p.kind)) return null;
      return p;
    } catch {
      return null;
    }
  }

  private mac(body: string): string {
    return createHmac("sha256", this.secret).update(body).digest("base64url");
  }
}
