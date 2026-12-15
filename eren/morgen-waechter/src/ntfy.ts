export interface NtfyAction {
  action: "view" | "http";
  label: string;
  url: string;
  clear?: boolean;
  method?: "GET" | "POST" | "PUT";
  headers?: Record<string, string>;
  body?: string;
}

export interface NtfyMessage {
  title: string;
  message: string;
  /** 1 = min ... 5 = max/urgent */
  priority?: 1 | 2 | 3 | 4 | 5;
  tags?: string[];
  click?: string;
  actions?: NtfyAction[];
}

export interface Pusher {
  publish(msg: NtfyMessage): Promise<void>;
}

export class NtfyClient implements Pusher {
  constructor(
    private readonly baseUrl: string,
    private readonly topic: string,
    private readonly token?: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async publish(msg: NtfyMessage): Promise<void> {
    if ((msg.actions?.length ?? 0) > 3) throw new Error("ntfy erlaubt höchstens 3 Buttons pro Nachricht");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const res = await this.fetchImpl(this.baseUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ topic: this.topic, ...msg }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`ntfy antwortete mit ${res.status}: ${text.slice(0, 200)}`);
    }
  }
}

/** Link, der einen Apple-Kurzbefehl mit Texteingabe startet. */
export function shortcutUrl(name: string, input: string): string {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(input)}`;
}
