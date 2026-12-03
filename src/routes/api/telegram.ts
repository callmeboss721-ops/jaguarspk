import { createFileRoute } from "@tanstack/react-router";

/** Telegram webhook. Register with setWebhook + secret_token = TELEGRAM_WEBHOOK_SECRET. */
export const Route = createFileRoute("/api/telegram")({
  server: {
    handlers: {
      GET: async () => new Response(JSON.stringify({ ok: true, bot: "jaguar-spk" }), { headers: { "content-type": "application/json" } }),
      POST: async ({ request }) => {
        const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
        if (secret && request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
          return new Response("forbidden", { status: 403 });
        }
        const { handleTelegramMessage, handleCallback, sendTelegram, MAIN_KB } = await import("@/lib/telegram.server");
        try {
          const update = (await request.json()) as {
            message?: { chat?: { id: number; type?: string }; from?: { first_name?: string }; text?: string };
            callback_query?: { id: string; data?: string; from?: { first_name?: string }; message?: { chat?: { id: number; type?: string } } };
          };
          const cq = update.callback_query;
          if (cq?.data && cq.message?.chat?.id && cq.message.chat.type === "private") {
            const tok = process.env.TELEGRAM_BOT_TOKEN?.trim();
            if (tok) {
              void fetch(`https://api.telegram.org/bot${tok}/answerCallbackQuery`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ callback_query_id: cq.id }),
              }).catch(() => {});
            }
            const res = await handleCallback(String(cq.message.chat.id), cq.from?.first_name ?? "staff", cq.data);
            if (res) await sendTelegram(cq.message.chat.id, res.text, res.kb);
          }
          const m = update.message;
          if (m?.chat?.id && m.text && m.chat.type === "private") {
            const reply = await handleTelegramMessage(String(m.chat.id), m.from?.first_name ?? "staff", m.text);
            await sendTelegram(m.chat.id, reply, MAIN_KB);
          }
        } catch (e) {
          console.error("telegram webhook", e);
        }
        return new Response("ok");
      },
    },
  },
});
