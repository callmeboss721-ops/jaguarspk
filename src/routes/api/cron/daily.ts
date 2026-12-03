import { createFileRoute } from "@tanstack/react-router";

/** Daily Telegram summary. Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`. */
export const Route = createFileRoute("/api/cron/daily")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.CRON_SECRET?.trim();
        if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
          return new Response("forbidden", { status: 403 });
        }
        const { sendDailySummary } = await import("@/lib/telegram.server");
        await sendDailySummary();
        return new Response("ok");
      },
    },
  },
});
