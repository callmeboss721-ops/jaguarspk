import { createFileRoute } from "@tanstack/react-router";

/**
 * One-time bot setup: registers the command menu, descriptions and the webhook.
 * Open once after deploy:  https://<site>/api/cron/setup?key=<CRON_SECRET>
 */
export const Route = createFileRoute("/api/cron/setup")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const secret = process.env.CRON_SECRET?.trim();
        if (!secret || url.searchParams.get("key") !== secret) return new Response("forbidden", { status: 403 });
        const { tgCall } = await import("@/lib/telegram.server");
        const commands = [
          { command: "pos", description: "⚡ ขายด่วน (พิมพ์ น้ำ1, แดง2, คิง1 ได้เลย)" },
          { command: "today", description: "สรุปยอดวันนี้ (การ์ดอนิเมชัน)" },
          { command: "pocket", description: "กระเป๋าเงิน 3 ส่วน & เติมเงิน/เคลียร์สำรอง" },
          { command: "boil", description: "🫖 คำนวณต้นทุนหม้อต้ม & เติมสต๊อก" },
          { command: "draw", description: "👷 พนักงานเบิกเงิน (ระบุชื่อ)" },
          { command: "exp", description: "ลงรายจ่าย เช่น /exp 350 ค่าขวด" },
          { command: "stock", description: "สต๊อกสินค้า (การ์ด)" },
          { command: "low", description: "สินค้าใกล้หมด" },
          { command: "vault", description: "เซฟเก็บกำไร & ยอดรอตัดโอน (การ์ด 3D)" },
          { command: "sweep", description: "ตัดยอดโอนเก็บกำไร เช่น /sweep 1000" },
          { command: "live", description: "ปักหมุดการ์ดยอด LIVE อัปเดตอัตโนมัติ" },
          { command: "undo", description: "ยกเลิกบิลขายแชทล่าสุด & คืนสต๊อก" },
          { command: "menu", description: "เมนูร้าน + ปุ่มลัดทั้งหมด" },
          { command: "login", description: "เชื่อมต่อด้วย PIN พนักงาน" },
        ];
        const out: Record<string, boolean> = {
          commands: await tgCall("setMyCommands", { commands }),
          description: await tgCall("setMyDescription", { description: "JAGUAR SPK Ops Bot — สต๊อก ยอดขาย ลงรายจ่ายจากสลิป เฉพาะพนักงาน" }),
          shortDescription: await tgCall("setMyShortDescription", { short_description: "ศูนย์ควบคุมร้าน JAGUAR SPK (เฉพาะพนักงาน)" }),
        };
        const hook = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
        out.webhook = await tgCall("setWebhook", {
          url: `${url.origin}/api/telegram`,
          allowed_updates: ["message", "callback_query"],
          ...(hook ? { secret_token: hook } : {}),
        });
        return new Response(JSON.stringify(out), { headers: { "content-type": "application/json" } });
      },
    },
  },
});
