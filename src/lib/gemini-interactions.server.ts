/**
 * Server-only Gemini Interactions API helper (`@google/genai` >= 3.5.0).
 *
 * Uses the GA `client.interactions.create(...)` interface with `gemini-4-hydrogen`
 * (and `gemini-3.5-flash-lite` fallback). Automatically upgrades any legacy/deprecated
 * `gemini-2.5-*`, `gemini-2.0-*`, or `gemini-1.5-*` model identifiers to `gemini-4-hydrogen`.
 */
import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
export const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function normalizeGeminiModel(raw?: string | null): string {
  const m = (raw ?? "").trim();
  if (!m) return DEFAULT_GEMINI_MODEL;
  if (/^gemini-(?:1\.5|2\.0|2\.5)/i.test(m)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return m;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Gemini interaction timed out")), timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function callGeminiText(params: {
  apiKey: string;
  models?: string[];
  systemInstruction?: string;
  prompt: string;
  timeoutMs?: number;
}): Promise<string | null> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return null;

  const client = new GoogleGenAI({ apiKey });
  const requested = (params.models ?? [DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL])
    .map((m) => normalizeGeminiModel(m))
    .filter(Boolean);
  const uniqueModels = [...new Set([...requested, FALLBACK_GEMINI_MODEL])];
  const deadline = Date.now() + (params.timeoutMs ?? 4500);

  for (const model of uniqueModels) {
    const remaining = deadline - Date.now();
    if (remaining < 500) break;
    try {
      const interaction = await withTimeout(
        client.interactions.create({
          model,
          ...(params.systemInstruction ? { system_instruction: params.systemInstruction } : {}),
          input: params.prompt,
          store: false,
        }),
        remaining,
      );
      const out = interaction.output_text?.trim() ?? "";
      if (out) return out;
    } catch {
      /* try next fallback model */
    }
  }
  return null;
}

export async function callGeminiVision(params: {
  apiKey: string;
  models?: string[];
  systemInstruction?: string;
  prompt: string;
  base64Data: string;
  mimeType: string;
  timeoutMs?: number;
}): Promise<string | null> {
  const apiKey = params.apiKey.trim();
  if (!apiKey || !params.base64Data) return null;

  const client = new GoogleGenAI({ apiKey });
  const requested = (params.models ?? [DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL])
    .map((m) => normalizeGeminiModel(m))
    .filter(Boolean);
  const uniqueModels = [...new Set([...requested, FALLBACK_GEMINI_MODEL])];
  const deadline = Date.now() + (params.timeoutMs ?? 5200);
  const cleanMime = (params.mimeType || "image/jpeg").split(";")[0].trim() || "image/jpeg";

  for (const model of uniqueModels) {
    const remaining = deadline - Date.now();
    if (remaining < 600) break;
    try {
      const interaction = await withTimeout(
        client.interactions.create({
          model,
          ...(params.systemInstruction ? { system_instruction: params.systemInstruction } : {}),
          input: [
            { type: "text", text: params.prompt },
            {
              type: "image",
              data: params.base64Data,
              mime_type: cleanMime as "image/jpeg" | "image/png" | "image/webp" | "image/heic" | "image/heif",
            },
          ],
          store: false,
        }),
        remaining,
      );
      const out = interaction.output_text?.trim() ?? "";
      if (out) return out;
    } catch {
      /* try next fallback model */
    }
  }
  return null;
}
