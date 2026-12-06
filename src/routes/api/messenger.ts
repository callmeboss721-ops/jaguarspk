import { createFileRoute } from "@tanstack/react-router";

/**
 * Facebook Messenger Webhook endpoint:
 *  - GET  /api/messenger?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
 *  - POST /api/messenger  (receives Page messaging events & quick replies)
 */
export const Route = createFileRoute("/api/messenger")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const mode = url.searchParams.get("hub.mode");
        const token = url.searchParams.get("hub.verify_token");
        const challenge = url.searchParams.get("hub.challenge");

        const { getMessengerConfig } = await import("@/lib/messenger.server");
        const cfg = await getMessengerConfig();

        if (mode === "subscribe" && token && token === cfg.verifyToken) {
          return new Response(challenge ?? "", { status: 200, headers: { "content-type": "text/plain" } });
        }
        if (!mode) {
          return new Response(
            JSON.stringify({ ok: true, bot: "jaguar-spk-messenger", configured: Boolean(cfg.pageAccessToken) }),
            { headers: { "content-type": "application/json" } },
          );
        }
        return new Response("forbidden", { status: 403 });
      },
      POST: async ({ request }) => {
        const raw = await request.text();
        const { getMessengerConfig, verifyFbSignature, handleMessengerWebhook } = await import("@/lib/messenger.server");
        const cfg = await getMessengerConfig();

        const sig = request.headers.get("x-hub-signature-256");
        if (!verifyFbSignature(raw, sig, cfg.appSecret)) {
          return new Response("invalid signature", { status: 403 });
        }

        try {
          const payload = JSON.parse(raw);
          await handleMessengerWebhook(payload);
        } catch (e) {
          console.error("messenger webhook error", e);
        }
        return new Response("EVENT_RECEIVED", { status: 200 });
      },
    },
  },
});
