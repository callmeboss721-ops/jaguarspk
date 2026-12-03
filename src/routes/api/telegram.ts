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
        const { handleUpdate } = await import("@/lib/telegram-flow.server");
        try {
          await handleUpdate(await request.json());
        } catch (e) {
          console.error("telegram webhook", e);
        }
        return new Response("ok");
      },
    },
  },
});
