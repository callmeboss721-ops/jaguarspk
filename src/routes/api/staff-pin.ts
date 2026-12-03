import { createFileRoute } from "@tanstack/react-router";
import {
  StaffError,
  clearStaffAuthCookie,
  loginStaff,
  staffMode,
  verifyStaffToken,
} from "@/lib/staff.server";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/**
 * Dedicated Staff / Owner PIN Server Route (`/api/staff-pin`):
 *  - GET: returns configured mode + active session from the signed HttpOnly cookie (if any)
 *  - POST `{ pin }`: constant-time check against OWNER_PIN / STAFF_PIN, rate-limited,
 *    sets signed HttpOnly SameSite=Lax cookie storing `{ role, expiresAt }`
 *  - DELETE: clears the HttpOnly cookie on lock/logout
 */
export const Route = createFileRoute("/api/staff-pin")({
  server: {
    handlers: {
      GET: async () => {
        const mode = staffMode();
        const session = verifyStaffToken();
        return json({
          ...mode,
          authenticated: Boolean(session),
          role: session?.role ?? null,
          expiresAt: session?.expiresAt ?? null,
          token: session?.token ?? null,
        });
      },
      POST: async ({ request }) => {
        let body: { pin?: unknown };
        try {
          body = (await request.json()) as { pin?: unknown };
        } catch {
          return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
        }
        const pin = String(body?.pin ?? "").trim();
        if (!/^\d{4,12}$/.test(pin)) {
          return json({ error: "รหัส PIN ไม่ถูกต้อง" }, 401);
        }
        try {
          const res = await loginStaff(pin);
          return json({ ok: true, role: res.role, expiresAt: res.expiresAt, token: res.token });
        } catch (e) {
          if (e instanceof StaffError) {
            const status = e.code === "locked" ? 429 : e.code === "not_configured" ? 503 : 401;
            return json({ error: e.message }, status);
          }
          return json({ error: "รหัส PIN ไม่ถูกต้อง" }, 401);
        }
      },
      DELETE: async () => {
        clearStaffAuthCookie();
        return json({ ok: true });
      },
    },
  },
});
