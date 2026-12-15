import type { z } from "zod";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface Provider {
  name: string;
  model: string;
  /** OpenAI-kompatibler chat/completions-Endpunkt */
  url: string;
  apiKey: string;
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

/** Baut die Provider-Liste aus Umgebungsvariablen. Fehlende Keys werden übersprungen. */
export function providersFromEnv(env: NodeJS.ProcessEnv = process.env): Provider[] {
  const all: Record<string, Provider | null> = {
    groq: env.GROQ_API_KEY
      ? {
          name: "groq",
          model: env.GROQ_MODEL || "llama-3.3-70b-versatile",
          url: "https://api.groq.com/openai/v1/chat/completions",
          apiKey: env.GROQ_API_KEY,
        }
      : null,
    gemini: env.GEMINI_API_KEY
      ? {
          name: "gemini",
          model: env.GEMINI_MODEL || "gemini-3.5-flash",
          url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
          apiKey: env.GEMINI_API_KEY,
        }
      : null,
  };
  const order = (env.LLM_PROVIDER_ORDER || "groq,gemini")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return order.map((n) => all[n]).filter((p): p is Provider => p != null);
}

async function chat(provider: Provider, messages: ChatMessage[], fetchFn: FetchLike): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(provider.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
    });
  } catch (err) {
    throw new ProviderError(`Netzwerkfehler: ${(err as Error).message}`, provider.name);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new ProviderError(`HTTP ${res.status}: ${body.slice(0, 300)}`, provider.name, res.status);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new ProviderError("Leere Antwort", provider.name, res.status);
  return content;
}

/** Entfernt evtl. ```json-Zäune und parst */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("Kein JSON-Objekt in der Antwort");
  return JSON.parse(trimmed.slice(start, end + 1));
}

export interface RouterOptions {
  providers: Provider[];
  fetchFn?: FetchLike;
  /** Korrektur-Versuche pro Provider, wenn JSON/Zod scheitert */
  repairAttempts?: number;
  log?: (msg: string) => void;
}

export interface RouterResult<T> {
  data: T;
  provider: string;
  model: string;
  attempts: number;
}

/**
 * Fragt Provider der Reihe nach. Ungültiges JSON oder Zod-Fehler -> Korrektur-Runde mit
 * den Fehlern. 429/5xx/Netzwerk oder erschöpfte Korrekturen -> nächster Provider.
 */
export async function generateValidated<S extends z.ZodType>(
  schema: S,
  messages: ChatMessage[],
  opts: RouterOptions,
): Promise<RouterResult<z.infer<S>>> {
  const fetchFn = opts.fetchFn ?? ((u, i) => fetch(u, i));
  const repairs = opts.repairAttempts ?? 1;
  const log = opts.log ?? (() => {});
  if (opts.providers.length === 0) {
    throw new Error("Kein LLM-Provider konfiguriert. GROQ_API_KEY oder GEMINI_API_KEY setzen.");
  }

  const failures: string[] = [];
  let attempts = 0;
  for (const provider of opts.providers) {
    const convo = [...messages];
    for (let i = 0; i <= repairs; i++) {
      attempts++;
      let raw: string;
      try {
        raw = await chat(provider, convo, fetchFn);
      } catch (err) {
        const msg = `${provider.name}: ${(err as Error).message}`;
        failures.push(msg);
        log(`✗ ${msg} -> nächster Provider`);
        break;
      }
      let parsed: unknown;
      let problem: string;
      try {
        parsed = extractJson(raw);
        const result = schema.safeParse(parsed);
        if (result.success) {
          log(`✓ ${provider.name} (${provider.model}), Versuch ${i + 1}`);
          return { data: result.data, provider: provider.name, model: provider.model, attempts };
        }
        problem = result.error.issues
          .slice(0, 15)
          .map((iss) => `- ${iss.path.join(".") || "(root)"}: ${iss.message}`)
          .join("\n");
      } catch (err) {
        problem = `- Kein gültiges JSON: ${(err as Error).message}`;
      }
      failures.push(`${provider.name} Versuch ${i + 1}: Schema-Fehler`);
      log(`… ${provider.name} Versuch ${i + 1} ungültig:\n${problem}`);
      convo.push(
        { role: "assistant", content: raw },
        {
          role: "user",
          content: `Deine Antwort verletzt das Schema:\n${problem}\nGib das vollständige, korrigierte JSON-Objekt zurück, nur JSON.`,
        },
      );
    }
  }
  throw new Error(`Alle Provider gescheitert:\n${failures.join("\n")}`);
}
