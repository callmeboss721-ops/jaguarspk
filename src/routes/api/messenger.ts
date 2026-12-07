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
        const { getMessengerConfig, verifyFbSignature, handleMessengerWebhook, handleMessengerGroupRelay } = await import("@/lib/messenger.server");
        const cfg = await getMessengerConfig();

        try {
          const payload = JSON.parse(raw) as Record<string, unknown>;
          if (payload?.object === "messenger_group") {
            const suppliedToken =
              request.headers.get("x-jaguar-verify-token") ||
              new URL(request.url).searchParams.get("verify_token") ||
              String(payload.verify_token ?? "");
            if (suppliedToken !== cfg.verifyToken) {
              return new Response(JSON.stringify({ ok: false, error: "invalid verify_token" }), {
                status: 403,
                headers: { "content-type": "application/json" },
              });
            }
            const res = await handleMessengerGroupRelay(payload as Parameters<typeof handleMessengerGroupRelay>[0]);
            return new Response(JSON.stringify(res), {
              status: 200,
              headers: { "content-type": "application/json" },
            });
          }

          const sig = request.headers.get("x-hub-signature-256");
          if (!verifyFbSignature(raw, sig, cfg.appSecret)) {
            return new Response("invalid signature", { status: 403 });
          }
          await handleMessengerWebhook(payload as Parameters<typeof handleMessengerWebhook>[0]);
        } catch (e) {
          console.error("messenger webhook error", e);
        }
        return new Response("EVENT_RECEIVED", { status: 200 });
      },
    },
  },
});
